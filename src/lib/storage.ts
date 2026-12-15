/**
 * localStorage 持久化工具。
 * 第三阶段已接入后端 SQLite：localStorage 继续作为本地缓存与离线兜底，
 * 每次写入都会通知同步层（src/lib/api.ts）把对应模块防抖同步到后端。
 */

export const STORAGE_KEYS = {
  profile: 'competimind:profile:v1',
  plan: 'competimind:plan:v1',
  /** 模块 2.2：各竞赛的分阶段备赛规划 */
  plans: 'competimind:plans:v1',
  /** 模块 2.2：竞赛日历节点 */
  calendar: 'competimind:calendar:v1',
  /** 模块 2.3：已解析的竞赛通知（解析历史） */
  assistantNotices: 'competimind:assistant:notices:v1',
  /** 模块 2.3：作品合规检查记录 */
  assistantChecks: 'competimind:assistant:checks:v1',
  /** 模块 2.3：备赛顾问对话记录 */
  assistantChat: 'competimind:assistant:chat:v1',
  /** 模块 2.4：个人竞赛档案（参赛记录） */
  profileRecords: 'competimind:profile:records:v1',
  /** 模块 2.4：竞赛项目列表 */
  projects: 'competimind:projects:v1',
  /** 模块 2.4：当前选中的项目 id */
  activeProject: 'competimind:projects:active:v1',
} as const

/** 写入监听：由同步层注册，用于把变更同步到后端 SQLite */
export type StorageWriteListener = (key: string) => void

let writeListener: StorageWriteListener | null = null

export function setStorageWriteListener(listener: StorageWriteListener | null): void {
  writeListener = listener
}

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    // 隐私模式或数据损坏时回退到默认值
    return fallback
  }
}

export function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 存储配额不足或被禁用时静默失败，不影响当前会话使用
  }
  writeListener?.(key)
}
