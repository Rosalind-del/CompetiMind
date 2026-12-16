/**
 * 第三/四阶段：前端 API 客户端 + 持久化同步层。
 *
 * 设计目标：
 * 1. 进入应用时探测 /api/health：
 *    - 后端在线：与 SQLite 双向同步（数据库为空而本地有数据时，自动把本地数据迁移写入 SQLite）；
 *    - 后端未启动：无感降级为纯浏览器 localStorage 模式，界面不报错、不崩溃。
 * 2. 后续所有增删改仍先写 localStorage（保证离线可用与即时响应），
 *    再通过防抖把对应模块（section）整体同步到后端 SQLite。
 * 3. 提供 PDF / Word 文档解析接口调用（POST /api/documents/extract）。
 * 4. 第四阶段：提供 4 个多智能体大模型接口调用（POST /api/ai/*），
 *    并缓存 /api/health 中的 llmConfigured / llmModel 状态，供双引擎自动降级判断。
 * 5. 多用户隔离：免登录即可体验，但每个浏览器会生成并持久化一个随机匿名工作区 ID
 *    （localStorage `competimind:v1:workspaceId`），所有 /api/workspace* 请求都通过
 *    HTTP 头 `X-Workspace-Id` 携带，后端据此分区存储，不同用户互不串数据。
 */

import { useSyncExternalStore } from 'react'
import { EMPTY_PROFILE } from '@/data/options'
import {
  readStorage,
  setStorageWriteListener,
  STORAGE_KEYS,
  writeStorage,
} from '@/lib/storage'
import type {
  AdvisorSection,
  ComplianceStatus,
  ComplianceSummary,
  NoticeEvidence,
  NoticeFieldKey,
  PlanStageKey,
} from '@/types'

const API_BASE = '/api'
const HEALTH_TIMEOUT_MS = 2500
const REQUEST_TIMEOUT_MS = 15000
/** 大模型接口超时需大于后端 LLM_TIMEOUT_SECONDS（默认 45s），避免前端先于后端放弃 */
const AI_TIMEOUT_MS = 60000
const SYNC_DEBOUNCE_MS = 700

/* ------------------------------------------------------------------ */
/* 匿名多工作区隔离（免登录 + 互不串数据）                             */
/* ------------------------------------------------------------------ */

/** 匿名工作区 ID 的 localStorage 键 */
export const WORKSPACE_ID_STORAGE_KEY = 'competimind:v1:workspaceId'
/** 标识匿名工作区的请求头名称（与后端严格一致） */
export const WORKSPACE_ID_HEADER = 'X-Workspace-Id'
/** 与后端一致的格式校验：仅字母、数字、下划线、短横线，长度 4~64 */
const WORKSPACE_ID_PATTERN = /^[a-zA-Z0-9_-]{4,64}$/
/** 随机段字符集（仅小写字母 + 数字，避免大小写敏感或 URL 歧义） */
const WORKSPACE_ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'
/** 随机段长度：约 26^20 ≈ 2^94 的熵，足够作为匿名身份且不可枚举 */
const WORKSPACE_ID_RANDOM_LENGTH = 20

/**
 * 生成一个安全的随机匿名工作区 ID，形如 `ws_xxxxxxxxxxxxxxxxxxxx`。
 * 优先使用 crypto.getRandomValues（密码学安全随机数）；
 * 极老旧环境下退回 Math.random，仅用于兼容，不影响隔离语义。
 */
function generateWorkspaceId(): string {
  const bytes = new Uint8Array(WORKSPACE_ID_RANDOM_LENGTH)
  const cryptoObj = window.crypto
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    cryptoObj.getRandomValues(bytes)
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256)
    }
  }
  let random = ''
  for (let index = 0; index < bytes.length; index += 1) {
    random += WORKSPACE_ID_ALPHABET[bytes[index] % WORKSPACE_ID_ALPHABET.length]
  }
  return `ws_${random}`
}

let cachedWorkspaceId: string | null = null

/**
 * 获取当前浏览器的匿名工作区 ID（首次访问时生成并持久化到 localStorage）。
 *
 * - 已存在且格式合法：直接复用，保证同一用户刷新 / 重开浏览器都读回自己的数据；
 * - 不存在或格式非法（被手动改坏）：重新生成并覆盖；
 * - localStorage 不可用（隐私模式等）：退化为会话内内存 ID，本次会话内仍保持隔离，
 *   不会抛错、不会阻塞渲染。
 */
export function getWorkspaceId(): string {
  if (cachedWorkspaceId) return cachedWorkspaceId

  let stored: string | null = null
  try {
    stored = window.localStorage.getItem(WORKSPACE_ID_STORAGE_KEY)
  } catch {
    stored = null
  }

  const workspaceId = stored && WORKSPACE_ID_PATTERN.test(stored) ? stored : generateWorkspaceId()
  if (workspaceId !== stored) {
    try {
      window.localStorage.setItem(WORKSPACE_ID_STORAGE_KEY, workspaceId)
    } catch {
      // 存储被禁用：仅保留内存态 ID，本次会话内有效
    }
  }

  cachedWorkspaceId = workspaceId
  return workspaceId
}

/** 给请求头注入 X-Workspace-Id（保留调用方已有的其它头） */
function withWorkspaceHeaders(init?: RequestInit): RequestInit {
  const headers = new Headers(init?.headers)
  headers.set(WORKSPACE_ID_HEADER, getWorkspaceId())
  return { ...init, headers }
}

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
  /** 后端是否支持基于 X-Workspace-Id 的匿名多工作区隔离 */
  multiWorkspace?: boolean
  /** 标识匿名工作区的请求头名称（默认 X-Workspace-Id） */
  workspaceHeader?: string
  /** 已存在数据的匿名工作区数量 */
  workspaceCount?: number
  pdfSupported: boolean
  docxSupported: boolean
  textSupported: boolean
  maxUploadMB: number
  llmConfigured: boolean
  /** 第四阶段：当前大模型名称（如 deepseek-chat） */
  llmModel?: string
  /** 第四阶段：大模型接口域名（仅域名，如 api.deepseek.com） */
  llmBaseUrlHost?: string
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
/* 第四阶段：大模型状态（缓存自 /api/health）                          */
/* ------------------------------------------------------------------ */

/** 后端在线且已配置非空 LLM_API_KEY 时为 true */
export function isLlmReady(): boolean {
  return status === 'online' && Boolean(health?.llmConfigured)
}

/** 当前大模型名称（未配置或离线时为 null） */
export function getLlmModel(): string | null {
  return isLlmReady() ? (health?.llmModel ?? null) : null
}

/** 订阅大模型是否就绪（用于徽标与结果卡片提示） */
export function useLlmReady(): boolean {
  const backendStatus = useBackendStatus()
  return backendStatus === 'online' && Boolean(health?.llmConfigured)
}

/** 订阅当前大模型名称 */
export function useLlmModel(): string | null {
  const backendStatus = useBackendStatus()
  return backendStatus === 'online' && health?.llmConfigured
    ? (health?.llmModel ?? null)
    : null
}

/* ------------------------------------------------------------------ */
/* 基础请求                                                            */
/* ------------------------------------------------------------------ */

async function request(path: string, init?: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  // 所有 /api/workspace* 请求自动携带匿名工作区 ID，实现多用户数据隔离
  const finalInit = path === '/workspace' || path.startsWith('/workspace/') ? withWorkspaceHeaders(init) : init
  try {
    return await fetch(`${API_BASE}${path}`, { ...finalInit, signal: controller.signal })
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
  /** 后端实际使用的匿名工作区 ID（回显，便于排查） */
  workspaceId?: string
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

/* ------------------------------------------------------------------ */
/* 第四阶段：多智能体大模型接口（/api/ai/*）                           */
/* ------------------------------------------------------------------ */

/** 大模型不可用（未配置密钥 / 离线 / 超时 / 接口异常）时抛出，供上层降级 */
export class AiUnavailableError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'AiUnavailableError'
    this.code = code
  }
}

async function readAiError(response: Response): Promise<AiUnavailableError> {
  try {
    const body = (await response.json()) as {
      error?: { code?: string; message?: string }
      detail?: unknown
    }
    const code = body?.error?.code ?? `http_${response.status}`
    const message =
      body?.error?.message ??
      (typeof body?.detail === 'string' ? body.detail : `大模型接口请求失败（HTTP ${response.status}）`)
    return new AiUnavailableError(code, message)
  } catch {
    return new AiUnavailableError(
      `http_${response.status}`,
      `大模型接口请求失败（HTTP ${response.status}）`,
    )
  }
}

async function postAi<T>(path: string, body: unknown): Promise<T> {
  let response: Response
  try {
    response = await request(
      path,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      AI_TIMEOUT_MS,
    )
  } catch {
    // 网络不可达或前端超时：标记离线并交给上层降级
    if (status === 'online') setStatus('offline')
    throw new AiUnavailableError('offline', '无法连接后端大模型接口，已自动降级为规则引擎。')
  }

  if (!response.ok) throw await readAiError(response)

  const data = (await response.json()) as T & { ok?: boolean }
  if (data && typeof data === 'object' && data.ok === false) {
    throw new AiUnavailableError('llm_error', '大模型接口返回失败结果。')
  }
  return data
}

/* ---- 智能体 1：文档解析 ---- */

export interface AiNoticeField {
  key: NoticeFieldKey
  label: string
  items: string[]
  found: boolean
  evidence: NoticeEvidence[]
  missingHint: string
}

export interface AiParseNoticeResult {
  generator: 'llm'
  model: string
  title: string
  paragraphs: string[]
  fields: AiNoticeField[]
  warnings: string[]
}

/** POST /api/ai/parse-notice */
export async function aiParseNotice(
  text: string,
  isSample = false,
): Promise<AiParseNoticeResult> {
  return await postAi<AiParseNoticeResult>('/ai/parse-notice', { text, isSample })
}

/* ---- 智能体 2：作品评估 ---- */

export interface AiComplianceItem {
  id: string
  dimension: string
  status: ComplianceStatus
  requirement: string
  basis: NoticeEvidence[]
  matched: string[]
  suggestion: string
}

export interface AiComplianceResult {
  generator: 'llm'
  model: string
  items: AiComplianceItem[]
  skipped: string[]
  summary: ComplianceSummary
  warnings: string[]
}

export interface AiComplianceNoticePayload {
  title: string
  paragraphs: string[]
  fields: {
    key: string
    label: string
    items: string[]
    found: boolean
    evidence: NoticeEvidence[]
  }[]
}

/** POST /api/ai/check-compliance */
export async function aiCheckCompliance(
  notice: AiComplianceNoticePayload,
  workText: string,
  workTitle: string,
): Promise<AiComplianceResult> {
  return await postAi<AiComplianceResult>('/ai/check-compliance', {
    notice,
    workText,
    workTitle,
  })
}

/* ---- 智能体 3：备赛顾问 ---- */

export interface AiAdvisorResult {
  generator: 'llm'
  model: string
  sections: AdvisorSection[]
  basis: string[]
  warnings: string[]
}

/** POST /api/ai/advisor */
export async function aiAskAdvisor(
  question: string,
  context: unknown,
): Promise<AiAdvisorResult> {
  return await postAi<AiAdvisorResult>('/ai/advisor', { question, context })
}

/* ---- 智能体 4：项目规划 ---- */

export interface AiPlanTask {
  stage: PlanStageKey
  title: string
  detail: string
  dueDate: string
}

export interface AiPlanResult {
  generator: 'llm'
  model: string
  tasks: AiPlanTask[]
  warnings: string[]
}

export interface AiPlanPayload {
  competition: {
    name: string
    category: string
    disciplines: string[]
    featured?: {
      group: string
      teamShape: string
      prepPoints: string[]
      skills: string[]
      weeklyHours: [number, number]
    }
  }
  profile: {
    majorName: string
    major: string
    grade: string
    skills: string[]
    interests: string[]
    weeklyHours: number
  }
  targetDate: string
  weeklyHours: number
  level: string
  today: string
}

/** POST /api/ai/generate-plan */
export async function aiGeneratePlan(payload: AiPlanPayload): Promise<AiPlanResult> {
  return await postAi<AiPlanResult>('/ai/generate-plan', payload)
}
