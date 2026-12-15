import { useEffect, useState } from 'react'
import { readStorage, writeStorage } from '@/lib/storage'

/**
 * 与 localStorage 同步的状态。
 * 初始值惰性读取，之后每次变更写入本地。
 */
export function usePersistentState<T>(key: string, initialValue: T) {
  const [state, setState] = useState<T>(() => readStorage(key, initialValue))

  useEffect(() => {
    writeStorage(key, state)
  }, [key, state])

  return [state, setState] as const
}
