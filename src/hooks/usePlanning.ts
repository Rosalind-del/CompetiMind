import { useCallback } from 'react'
import { getCompetitionById } from '@/data/competitions'
import { EMPTY_PROFILE } from '@/data/options'
import { SAMPLE_PLAN_PARAMS } from '@/data/samplePlan'
import { nodeTypeForTask } from '@/lib/calendar'
import { addDays, getTodayISO } from '@/lib/date'
import { createTaskId, generateStagePlan, ruleBasedPlanGenerator } from '@/lib/planning'
import { STORAGE_KEYS } from '@/lib/storage'
import type {
  CalendarNode,
  CompetitionPlan,
  PlanTask,
  StudentProfile,
} from '@/types'
import { usePersistentState } from './usePersistentState'
import { usePlan } from './usePlan'

export interface SyncResult {
  added: number
  updated: number
}

/**
 * 模块 2.2 的数据层：备赛规划 + 日历节点。
 *
 * - 两者都持久化到 localStorage；
 * - 规划任务与日历节点通过 linkedTaskId 关联，状态与日期双向同步；
 * - 「一键同步节点到竞赛日历」按 linkedTaskId 去重，重复同步只会更新不会新增。
 */
export function usePlanning() {
  const plan = usePlan()
  const [profile] = usePersistentState<StudentProfile>(
    STORAGE_KEYS.profile,
    EMPTY_PROFILE,
  )
  const [plans, setPlans] = usePersistentState<Record<string, CompetitionPlan>>(
    STORAGE_KEYS.plans,
    {},
  )
  const [nodes, setNodes] = usePersistentState<CalendarNode[]>(
    STORAGE_KEYS.calendar,
    [],
  )

  /** 把规划任务同步为日历节点（按 linkedTaskId 去重） */
  const syncNodes = useCallback(
    (
      sourcePlans: CompetitionPlan[],
      currentNodes: CalendarNode[],
    ): { nodes: CalendarNode[]; result: SyncResult } => {
      const next = [...currentNodes]
      let added = 0
      let updated = 0

      for (const item of sourcePlans) {
        const competition = getCompetitionById(item.competitionId)
        const competitionName = competition?.name ?? '未命名竞赛'
        const source = item.isSample ? 'sample' : 'plan'

        for (const task of item.tasks) {
          const type = nodeTypeForTask(task)
          const index = next.findIndex((n) => n.linkedTaskId === task.id)

          if (index >= 0) {
            next[index] = {
              ...next[index],
              competitionId: item.competitionId,
              competitionName,
              title: task.title,
              date: task.dueDate,
              type,
              done: task.status === 'done',
            }
            updated += 1
          } else {
            next.push({
              id: `node-${Date.now().toString(36)}-${Math.random()
                .toString(36)
                .slice(2, 8)}`,
              competitionId: item.competitionId,
              competitionName,
              title: task.title,
              date: task.dueDate,
              type,
              source,
              done: task.status === 'done',
              linkedTaskId: task.id,
            })
            added += 1
          }
        }
      }

      return { nodes: next, result: { added, updated } }
    },
    [],
  )

  /** 保存（新建或覆盖）某个竞赛的规划；覆盖时清理已失效的同步节点 */
  const savePlan = useCallback(
    (next: CompetitionPlan) => {
      const taskIds = new Set(next.tasks.map((task) => task.id))
      setPlans((prev) => ({ ...prev, [next.competitionId]: next }))
      setNodes((prev) =>
        prev.filter(
          (node) =>
            !(
              node.competitionId === next.competitionId &&
              node.linkedTaskId &&
              !taskIds.has(node.linkedTaskId)
            ),
        ),
      )
    },
    [setPlans, setNodes],
  )

  const removePlan = useCallback(
    (competitionId: string) => {
      setPlans((prev) => {
        const next = { ...prev }
        delete next[competitionId]
        return next
      })
      // 同时清理该规划同步出去的节点
      setNodes((prev) =>
        prev.filter(
          (n) => !(n.competitionId === competitionId && n.linkedTaskId),
        ),
      )
    },
    [setPlans, setNodes],
  )

  /** 更新任务（状态/日期/标题），并同步关联的日历节点 */
  const updateTask = useCallback(
    (competitionId: string, taskId: string, patch: Partial<PlanTask>) => {
      setPlans((prev) => {
        const current = prev[competitionId]
        if (!current) return prev
        return {
          ...prev,
          [competitionId]: {
            ...current,
            tasks: current.tasks.map((t) =>
              t.id === taskId ? { ...t, ...patch } : t,
            ),
            updatedAt: new Date().toISOString(),
          },
        }
      })

      setNodes((prev) =>
        prev.map((node) => {
          if (node.linkedTaskId !== taskId) return node
          return {
            ...node,
            title: patch.title ?? node.title,
            date: patch.dueDate ?? node.date,
            done:
              patch.status === undefined ? node.done : patch.status === 'done',
          }
        }),
      )
    },
    [setPlans, setNodes],
  )

  const addTask = useCallback(
    (competitionId: string, task: Omit<PlanTask, 'id'>) => {
      const id = createTaskId()
      setPlans((prev) => {
        const current = prev[competitionId]
        if (!current) return prev
        return {
          ...prev,
          [competitionId]: {
            ...current,
            tasks: [...current.tasks, { ...task, id }],
            updatedAt: new Date().toISOString(),
          },
        }
      })
      return id
    },
    [setPlans],
  )

  const deleteTask = useCallback(
    (competitionId: string, taskId: string) => {
      setPlans((prev) => {
        const current = prev[competitionId]
        if (!current) return prev
        return {
          ...prev,
          [competitionId]: {
            ...current,
            tasks: current.tasks.filter((t) => t.id !== taskId),
            updatedAt: new Date().toISOString(),
          },
        }
      })
      setNodes((prev) => prev.filter((n) => n.linkedTaskId !== taskId))
    },
    [setPlans, setNodes],
  )

  /** 一键同步节点到竞赛日历（防重复同步） */
  const syncToCalendar = useCallback(
    (competitionId?: string): SyncResult => {
      const targets = competitionId
        ? [plans[competitionId]].filter((p): p is CompetitionPlan => Boolean(p))
        : Object.values(plans)
      const { nodes: nextNodes, result } = syncNodes(targets, nodes)
      setNodes(nextNodes)
      return result
    },
    [plans, nodes, setNodes, syncNodes],
  )

  /* ---------------- 日历节点（用户自定义） ---------------- */

  const addNode = useCallback(
    (node: Omit<CalendarNode, 'id'>) => {
      setNodes((prev) => [
        ...prev,
        {
          ...node,
          id: `node-${Date.now().toString(36)}-${Math.random()
            .toString(36)
            .slice(2, 8)}`,
        },
      ])
    },
    [setNodes],
  )

  const updateNode = useCallback(
    (nodeId: string, patch: Partial<CalendarNode>) => {
      setNodes((prev) =>
        prev.map((node) => (node.id === nodeId ? { ...node, ...patch } : node)),
      )
    },
    [setNodes],
  )

  const deleteNode = useCallback(
    (nodeId: string) => {
      setNodes((prev) => prev.filter((node) => node.id !== nodeId))
    },
    [setNodes],
  )

  /** 勾选日历节点完成状态；若关联规划任务，则双向同步任务状态 */
  const toggleNodeDone = useCallback(
    (nodeId: string) => {
      const target = nodes.find((n) => n.id === nodeId)
      if (!target) return
      const nextDone = !target.done

      setNodes((prev) =>
        prev.map((node) =>
          node.id === nodeId ? { ...node, done: nextDone } : node,
        ),
      )

      if (target.linkedTaskId && target.competitionId) {
        setPlans((prev) => {
          const current = prev[target.competitionId as string]
          if (!current) return prev
          return {
            ...prev,
            [target.competitionId as string]: {
              ...current,
              tasks: current.tasks.map((task) =>
                task.id === target.linkedTaskId
                  ? { ...task, status: nextDone ? 'done' : 'todo' }
                  : task,
              ),
              updatedAt: new Date().toISOString(),
            },
          }
        })
      }
    },
    [nodes, setNodes, setPlans],
  )

  /* ---------------- 脱敏虚构示例 ---------------- */

  /** 一键加载脱敏虚构示例备赛计划：加入备赛计划 + 生成规划 + 同步日历节点 */
  const loadSamplePlans = useCallback(async (): Promise<string[]> => {
    const today = getTodayISO()
    const nextPlans: Record<string, CompetitionPlan> = { ...plans }
    const created: string[] = []

    for (const param of SAMPLE_PLAN_PARAMS) {
      const competition = getCompetitionById(param.competitionId)
      if (!competition) continue
      // 不覆盖用户已生成的规划
      if (nextPlans[competition.id]) continue

      const targetDate = addDays(today, param.days)
      // 脱敏示例固定使用规则引擎，保证示例数据确定、可复现（不触发大模型调用）
      const tasks = await generateStagePlan(
        {
          competition,
          profile,
          targetDate,
          weeklyHours: param.weeklyHours,
          level: param.level,
          today,
        },
        ruleBasedPlanGenerator,
      )

      nextPlans[competition.id] = {
        competitionId: competition.id,
        targetDate,
        weeklyHours: param.weeklyHours,
        level: param.level,
        tasks: tasks.map((task) => ({ ...task, source: 'sample' as const })),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isSample: true,
        generator: 'rule',
      }
      created.push(competition.id)

      if (!plan.ids.has(competition.id)) plan.toggle(competition.id)
    }

    setPlans(nextPlans)
    const { nodes: nextNodes } = syncNodes(Object.values(nextPlans), nodes)
    setNodes(nextNodes)

    return created
  }, [plans, nodes, profile, plan, setPlans, setNodes, syncNodes])

  return {
    profile,
    plan,
    plans,
    nodes,
    savePlan,
    removePlan,
    updateTask,
    addTask,
    deleteTask,
    syncToCalendar,
    addNode,
    updateNode,
    deleteNode,
    toggleNodeDone,
    loadSamplePlans,
  }
}
