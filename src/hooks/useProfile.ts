import { useCallback } from 'react'
import { EMPTY_PROFILE } from '@/data/options'
import { SAMPLE_RECORDS } from '@/data/sampleProfile'
import { STORAGE_KEYS } from '@/lib/storage'
import { createRecordId } from '@/lib/profile'
import type {
  CompetitionPlan,
  CompetitionProject,
  PlanItem,
  ProfileRecord,
  StudentProfile,
} from '@/types'
import { usePersistentState } from './usePersistentState'
import { useStoredValue } from './useStoredValue'

export type RecordDraft = Omit<ProfileRecord, 'id' | 'createdAt' | 'updatedAt'>

export interface ImportResult {
  added: number
  skipped: number
}

/**
 * 模块 2.4：个人竞赛档案数据层。
 *
 * - 参赛记录持久化到 localStorage；
 * - 只读读取规划页 / 项目页的数据，用于统计与「一键归档导入」；
 * - 导入按 sourceKey 去重，重复导入不会产生重复记录。
 */
export function useProfile() {
  const [records, setRecords] = usePersistentState<ProfileRecord[]>(
    STORAGE_KEYS.profileRecords,
    [],
  )
  const plans = useStoredValue<Record<string, CompetitionPlan>>(
    STORAGE_KEYS.plans,
    {},
  )
  const planItems = useStoredValue<PlanItem[]>(STORAGE_KEYS.plan, [])
  const projects = useStoredValue<CompetitionProject[]>(STORAGE_KEYS.projects, [])
  const profile = useStoredValue<StudentProfile>(
    STORAGE_KEYS.profile,
    EMPTY_PROFILE,
  )

  const addRecord = useCallback(
    (draft: RecordDraft) => {
      const now = new Date().toISOString()
      setRecords((prev) => [
        { ...draft, id: createRecordId(), createdAt: now, updatedAt: now },
        ...prev,
      ])
    },
    [setRecords],
  )

  const updateRecord = useCallback(
    (id: string, patch: Partial<ProfileRecord>) => {
      setRecords((prev) =>
        prev.map((record) =>
          record.id === id
            ? { ...record, ...patch, updatedAt: new Date().toISOString() }
            : record,
        ),
      )
    },
    [setRecords],
  )

  const deleteRecord = useCallback(
    (id: string) => {
      setRecords((prev) => prev.filter((record) => record.id !== id))
    },
    [setRecords],
  )

  const clearRecords = useCallback(() => setRecords([]), [setRecords])

  /** 批量导入（按 sourceKey 去重，已存在的记录跳过） */
  const importRecords = useCallback(
    (incoming: ProfileRecord[]): ImportResult => {
      const keys = new Set(
        records.map((record) => record.sourceKey).filter(Boolean) as string[],
      )
      const next = [...records]
      let added = 0
      let skipped = 0

      for (const record of incoming) {
        if (record.sourceKey && keys.has(record.sourceKey)) {
          skipped += 1
          continue
        }
        if (record.sourceKey) keys.add(record.sourceKey)
        next.unshift(record)
        added += 1
      }

      if (added > 0) setRecords(next)
      return { added, skipped }
    },
    [records, setRecords],
  )

  /** 一键加载脱敏虚构示例档案（不覆盖已有记录） */
  const loadSampleRecords = useCallback(
    (): ImportResult => importRecords(SAMPLE_RECORDS),
    [importRecords],
  )

  return {
    records,
    plans,
    planItems,
    projects,
    profile,
    addRecord,
    updateRecord,
    deleteRecord,
    clearRecords,
    importRecords,
    loadSampleRecords,
  }
}
