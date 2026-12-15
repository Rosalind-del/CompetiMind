import { useMemo } from 'react'
import { STORAGE_KEYS } from '@/lib/storage'
import type { PlanItem } from '@/types'
import { usePersistentState } from './usePersistentState'

/**
 * 我的备赛计划（本地持久化）。
 * 模块 2.2 的规划与日历会基于这里的条目继续展开。
 */
export function usePlan() {
  const [items, setItems] = usePersistentState<PlanItem[]>(STORAGE_KEYS.plan, [])

  const ids = useMemo(
    () => new Set(items.map((item) => item.competitionId)),
    [items],
  )

  const toggle = (competitionId: string) => {
    setItems((prev) =>
      prev.some((item) => item.competitionId === competitionId)
        ? prev.filter((item) => item.competitionId !== competitionId)
        : [...prev, { competitionId, addedAt: new Date().toISOString() }],
    )
  }

  const remove = (competitionId: string) => {
    setItems((prev) => prev.filter((item) => item.competitionId !== competitionId))
  }

  const clear = () => setItems([])

  return { items, ids, toggle, remove, clear, count: items.length }
}
