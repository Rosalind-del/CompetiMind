/**
 * 第三阶段：前端 API 客户端 + 持久化同步层。
 *
 * 设计目标：
 * 1. 进入应用时探测 /api/health：
 *    - 后端在线：与 SQLite 双向同步（数据库为空而本地有数据时，自动把本地数据迁移写入 SQLite）；
 *    - 后端未启动：无感降级为纯浏览器 localStorage 模式，界面不报错、不崩溃。
 * 2. 后续所有增删改仍先写 localStorage（保证离线可用与即时响应），
 *    再通过防抖把对应模块（section）整体同步到后端 SQLite。
 * 3. 提供 PDF / Word 文档解析接口调用（POST /api/documents/extract）。
 */

import { useSyncExternalStore } from 'react'
import { EMPTY_PROFILE } from '@/data/options'
import {
  readStorage,
  setStorageWriteListener,
  STORAGE_KEYS,
  writeStorage,
} from '@/lib/storage'

const API_BASE = '/api'
const HEALTH_TIMEOUT_MS = 2500
const REQUEST_TIMEOUT_MS = 15000
const SYNC_DEBOUNCE_MS = 700

/* ------------------------------------------------------------------ */
/* 运行状态（供顶栏 / 侧边栏徽标订阅）                                 */
/* ------------------------------------------------------------------ */

export type BackendStatus = 'checking' | 'online' | 'offline'

export interface HealthInfo {
  status: string
  service: string
  version: string
  sqliteReady: boolean
  database: string
  tables: string[]
  pdfSupported: boolean
  docxSupported: boolean
  textSupported: boolean
  maxUploadMB: number
  llmConfigured: boolean
  serverTime: string
}

let status: BackendStatus = 'checking'
let health: HealthInfo | null = null
const listeners = new Set<() => void>()

function emit(): void {
  listeners.forEach((listener) => listener())
}

function setStatus(next: BackendStatus, info?: HealthInfo | null): void {
  const changed = next !== status || (info !== undefined && info !== health)
  status = next
  if (info !== undefined) health = info
  if (changed) emit()
}

export function subscribeBackend(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getBackendStatus(): BackendStatus {
  return status
}

export function getBackendHealth(): HealthInfo | null {
  return health
}

/** 订阅后端连接状态（'checking' | 'online' | 'offline'） */
export function useBackendStatus(): BackendStatus {
  return useSyncExternalStore(subscribeBackend, getBackendStatus, getBackendStatus)
}

/* ------------------------------------------------------------------ */
/* 基础请求                                                            */
/* ------------------------------------------------------------------ */

async function request(path: string, init?: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(`${API_BASE}${path}`, { ...init, signal: controller.signal })
  } finally {
    window.clearTimeout(timer)
  }
}

async function readErrorDetail(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown }
    if (typeof body?.detail === 'string') return body.detail
  } catch {
    // 非 JSON 响应时走兜底文案
  }
  return `请求失败（HTTP ${response.status}）`
}

/* ------------------------------------------------------------------ */
/* 健康检查                                                            */
/* ------------------------------------------------------------------ */

/** 探测后端是否在线；离线时返回 null，不抛错。 */
export async function probeHealth(): Promise<HealthInfo | null> {
  try {
    const response = await request('/health', undefined, HEALTH_TIMEOUT_MS)
    if (!response.ok) {
      setStatus('offline', null)
      return null
    }
    const info = (await response.json()) as HealthInfo
    setStatus('online', info)
    return info
  } catch {
    setStatus('offline', null)
    return null
  }
}

/* ------------------------------------------------------------------ */
/* 工作台数据 section                                                  */
/* ------------------------------------------------------------------ */

export const WORKSPACE_SECTIONS = [
  'profile',
  'plan',
  'planning',
  'calendar',
  'assistant',
  'archives',
  'projects',
] as const

export type WorkspaceSection = (typeof WORKSPACE_SECTIONS)[number]

interface SectionSnapshot {
  data: unknown
  initialized: boolean
  itemCount: number
  updatedAt: string | null
}

interface WorkspaceResponse {
  sections: Partial<Record<WorkspaceSection, SectionSnapshot>>
  serverTime: string
}

function asArray<T>(value: unknown, fallback: T[]): T[] {
  return Array.isArray(value) ? (value as T[]) : fallback
}

function asRecord<T extends object>(value: unknown, fallback: T): T {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as T)
    : fallback
}

interface SectionDefinition {
  /** 该 section 涉及的 localStorage 键（用于写入时定位） */
  keys: string[]
  /** 从 localStorage 组装成后端需要的结构 */
  assemble: () => unknown
  /** 把后端数据写回 localStorage */
  apply: (data: unknown) => void
  /** 判断本地数据是否「有内容」（用于首次迁移） */
  hasData: (data: unknown) => boolean
}

const SECTION_DEFINITIONS: Record<WorkspaceSection, SectionDefinition> = {
  profile: {
    keys: [STORAGE_KEYS.profile],
    assemble: () => readStorage(STORAGE_KEYS.profile, EMPTY_PROFILE),
    apply: (data) => writeStorage(STORAGE_KEYS.profile, asRecord(data, EMPTY_PROFILE)),
    hasData: (data) => JSON.stringify(data) !== JSON.stringify(EMPTY_PROFILE),
  },
  plan: {
    keys: [STORAGE_KEYS.plan],
    assemble: () => readStorage(STORAGE_KEYS.plan, []),
    apply: (data) => writeStorage(STORAGE_KEYS.plan, asArray(data, [])),
    hasData: (data) => asArray(data, []).length > 0,
  },
  planning: {
    keys: [STORAGE_KEYS.plans],
    assemble: () => readStorage(STORAGE_KEYS.plans, {}),
    apply: (data) => writeStorage(STORAGE_KEYS.plans, asRecord(data, {})),
    hasData: (data) => Object.keys(asRecord(data, {})).length > 0,
  },
  calendar: {
    keys: [STORAGE_KEYS.calendar],
    assemble: () => readStorage(STORAGE_KEYS.calendar, []),
    apply: (data) => writeStorage(STORAGE_KEYS.calendar, asArray(data, [])),
    hasData: (data) => asArray(data, []).length > 0,
  },
  assistant: {
    keys: [
      STORAGE_KEYS.assistantNotices,
      STORAGE_KEYS.assistantChecks,
      STORAGE_KEYS.assistantChat,
    ],
    assemble: () => ({
      notices: readStorage(STORAGE_KEYS.assistantNotices, []),
      checks: readStorage(STORAGE_KEYS.assistantChecks, []),
      messages: readStorage(STORAGE_KEYS.assistantChat, []),
    }),
    apply: (data) => {
      const payload = asRecord(data, {} as Record<string, unknown>)
      writeStorage(STORAGE_KEYS.assistantNotices, asArray(payload.notices, []))
      writeStorage(STORAGE_KEYS.assistantChecks, asArray(payload.checks, []))
      writeStorage(STORAGE_KEYS.assistantChat, asArray(payload.messages, []))
    },
    hasData: (data) => {
      const payload = asRecord(data, {} as Record<string, unknown>)
      return (
        asArray(payload.notices, []).length > 0 ||
        asArray(payload.checks, []).length > 0 ||
        asArray(payload.messages, []).length > 0
      )
    },
  },
  archives: {
    keys: [STORAGE_KEYS.profileRecords],
    assemble: () => readStorage(STORAGE_KEYS.profileRecords, []),
    apply: (data) => writeStorage(STORAGE_KEYS.profileRecords, asArray(data, [])),
    hasData: (data) => asArray(data, []).length > 0,
  },
  projects: {
    keys: [STORAGE_KEYS.projects, STORAGE_KEYS.activeProject],
    assemble: () => ({
      projects: readStorage(STORAGE_KEYS.projects, []),
      activeProject: readStorage<string | null>(STORAGE_KEYS.activeProject, null),
    }),
    apply: (data) => {
      const payload = asRecord(data, {} as Record<string, unknown>)
      writeStorage(STORAGE_KEYS.projects, asArray(payload.projects, []))
      writeStorage(
        STORAGE_KEYS.activeProject,
        typeof payload.activeProject === 'string' ? payload.activeProject : null,
      )
    },
    hasData: (data) => asArray(asRecord(data, {} as Record<string, unknown>).projects, []).length > 0,
  },
}

const KEY_TO_SECTION = new Map<string, WorkspaceSection>()
for (const section of WORKSPACE_SECTIONS) {
  for (const key of SECTION_DEFINITIONS[section].keys) {
    KEY_TO_SECTION.set(key, section)
  }
}

/* ------------------------------------------------------------------ */
/* 同步：防抖写入后端                                                  */
/* ------------------------------------------------------------------ */

/** 正在把后端数据写回本地时，屏蔽回声同步 */
let hydrating = false
const timers = new Map<WorkspaceSection, number>()

async function pushSection(section: WorkspaceSection): Promise<boolean> {
  const definition = SECTION_DEFINITIONS[section]
  try {
    const response = await request(`/workspace/${section}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(definition.assemble()),
    })
    if (!response.ok) return false
    if (status !== 'online') setStatus('online')
    return true
  } catch {
    // 后端不可达：静默降级为本地模式，下次写入时再尝试
    if (status === 'online') setStatus('offline')
    return false
  }
}

function scheduleSync(section: WorkspaceSection): void {
  if (hydrating || status !== 'online') return
  const existing = timers.get(section)
  if (existing !== undefined) window.clearTimeout(existing)
  timers.set(
    section,
    window.setTimeout(() => {
      timers.delete(section)
      void pushSection(section)
    }, SYNC_DEBOUNCE_MS),
  )
}

// 注册写入监听：任何 writeStorage 都会触发对应 section 的防抖同步
setStorageWriteListener((key) => {
  const section = KEY_TO_SECTION.get(key)
  if (section) scheduleSync(section)
})

/* ------------------------------------------------------------------ */
/* 启动引导：探测 + 首次双向同步                                       */
/* ------------------------------------------------------------------ */

async function runBootstrap(): Promise<void> {
  const info = await probeHealth()
  if (!info) return

  let workspace: WorkspaceResponse
  try {
    const response = await request('/workspace')
    if (!response.ok) return
    workspace = (await response.json()) as WorkspaceResponse
  } catch {
    return
  }

  hydrating = true
  try {
    for (const section of WORKSPACE_SECTIONS) {
      const remote = workspace.sections?.[section]
      if (!remote) continue
      const definition = SECTION_DEFINITIONS[section]

      if (remote.initialized) {
        // 数据库已有该模块数据：以 SQLite 为准覆盖本地
        definition.apply(remote.data)
        continue
      }

      // 数据库初次为空：把浏览器里已有的数据迁移写入 SQLite
      const local = definition.assemble()
      if (definition.hasData(local)) {
        await pushSection(section)
      }
    }
  } finally {
    hydrating = false
  }
}

let bootstrapPromise: Promise<void> | null = null

/**
 * 应用启动时调用一次（渲染前完成）。
 * 后端在线则完成首次同步；离线则保持纯 localStorage 模式。
 */
export function bootstrapWorkspace(): Promise<void> {
  if (!bootstrapPromise) bootstrapPromise = runBootstrap()
  return bootstrapPromise
}

/* ------------------------------------------------------------------ */
/* 文档解析                                                            */
/* ------------------------------------------------------------------ */

export interface ExtractResult {
  filename: string
  fileType: 'pdf' | 'docx' | 'txt' | 'md'
  text: string
  charCount: number
  pageCount: number | null
  paragraphCount: number
  pages: { page: number; text: string }[] | null
  warnings: string[]
}

export const BACKEND_REQUIRED_NOTE =
  '后端未启动，无法解析 .pdf / .docx。请先启动后端（http://127.0.0.1:8000），或改传 .txt / .md 文本文件。'

/** 调用后端提取 .pdf / .docx 文本；失败时抛出带友好提示的 Error。 */
export async function extractDocument(file: File): Promise<ExtractResult> {
  if (status === 'offline') {
    throw new Error(BACKEND_REQUIRED_NOTE)
  }

  const form = new FormData()
  form.append('file', file)

  let response: Response
  try {
    response = await request('/documents/extract', { method: 'POST', body: form })
  } catch {
    setStatus('offline', null)
    throw new Error(BACKEND_REQUIRED_NOTE)
  }

  if (!response.ok) {
    throw new Error(await readErrorDetail(response))
  }
  return (await response.json()) as ExtractResult
}
