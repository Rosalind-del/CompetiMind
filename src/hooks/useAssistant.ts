import { useCallback } from 'react'
import { STORAGE_KEYS } from '@/lib/storage'
import type { AdvisorMessage, ComplianceReport, ParsedNotice } from '@/types'
import { usePersistentState } from './usePersistentState'

const MAX_NOTICES = 8
const MAX_CHECKS = 8
const MAX_MESSAGES = 40

/**
 * 模块 2.3 的数据层：解析历史、合规检查记录、顾问对话记录。
 * 全部持久化到 localStorage，支持清空；第三阶段迁移到后端。
 */
export function useAssistant() {
  const [notices, setNotices] = usePersistentState<ParsedNotice[]>(
    STORAGE_KEYS.assistantNotices,
    [],
  )
  const [checks, setChecks] = usePersistentState<ComplianceReport[]>(
    STORAGE_KEYS.assistantChecks,
    [],
  )
  const [messages, setMessages] = usePersistentState<AdvisorMessage[]>(
    STORAGE_KEYS.assistantChat,
    [],
  )

  /** 保存解析结果（同一比赛名称的旧记录会被替换，避免重复堆积） */
  const saveNotice = useCallback(
    (notice: ParsedNotice) => {
      setNotices((prev) =>
        [notice, ...prev.filter((item) => item.title !== notice.title)].slice(
          0,
          MAX_NOTICES,
        ),
      )
    },
    [setNotices],
  )

  const removeNotice = useCallback(
    (id: string) => {
      setNotices((prev) => prev.filter((item) => item.id !== id))
    },
    [setNotices],
  )

  const clearNotices = useCallback(() => setNotices([]), [setNotices])

  const saveCheck = useCallback(
    (report: ComplianceReport) => {
      setChecks((prev) => [report, ...prev].slice(0, MAX_CHECKS))
    },
    [setChecks],
  )

  const removeCheck = useCallback(
    (id: string) => {
      setChecks((prev) => prev.filter((item) => item.id !== id))
    },
    [setChecks],
  )

  const clearChecks = useCallback(() => setChecks([]), [setChecks])

  const appendMessages = useCallback(
    (items: AdvisorMessage[]) => {
      setMessages((prev) => [...prev, ...items].slice(-MAX_MESSAGES))
    },
    [setMessages],
  )

  const clearMessages = useCallback(() => setMessages([]), [setMessages])

  return {
    notices,
    checks,
    messages,
    saveNotice,
    removeNotice,
    clearNotices,
    saveCheck,
    removeCheck,
    clearChecks,
    appendMessages,
    clearMessages,
  }
}
