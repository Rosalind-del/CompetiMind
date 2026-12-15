import { useState } from 'react'
import { readStorage } from '@/lib/storage'

/**
 * 只读读取 localStorage（不写回）。
 *
 * 用于跨模块读取其他页面维护的数据（例如档案页读取规划、项目页读取备赛计划）。
 * 页面切换时组件会重新挂载，因此总能读到最新值；同时避免两个页面各自持有
 * 同一份状态时相互覆盖。
 */
export function useStoredValue<T>(key: string, fallback: T): T {
  const [value] = useState<T>(() => readStorage(key, fallback))
  return value
}
