import { useCallback, useState } from 'react'
import { SAMPLE_PROJECTS } from '@/data/sampleProjects'
import { getTodayISO } from '@/lib/date'
import { buildRecordFromProject } from '@/lib/profile'
import { readStorage, STORAGE_KEYS, writeStorage } from '@/lib/storage'
import type {
  CompetitionPlan,
  CompetitionProject,
  PlanItem,
  ProfileRecord,
  ProjectDoc,
  ProjectMember,
  ProjectMilestone,
  ProjectPhase,
  ProjectTask,
} from '@/types'
import { usePersistentState } from './usePersistentState'
import { useStoredValue } from './useStoredValue'

export interface ProjectDraft {
  name: string
  competitionId: string | null
  competitionName: string
  summary: string
  phase: ProjectPhase
}

export interface SyncTasksResult {
  added: number
  skipped: number
  /** 是否找到对应的备赛规划 */
  found: boolean
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`
}

function readSourceKeys(): string[] {
  return readStorage<ProfileRecord[]>(STORAGE_KEYS.profileRecords, [])
    .map((record) => record.sourceKey)
    .filter((key): key is string => Boolean(key))
}

/**
 * 模块 2.4：竞赛项目管理数据层。
 *
 * - 项目、成员、任务、文档、里程碑全部持久化到 localStorage；
 * - 「从 AI 竞赛规划同步任务」按 linkedPlanTaskId 去重；
 * - 「一键归档到个人竞赛档案」按 sourceKey 去重，直接写入档案存储，
 *   档案页挂载时会读取到最新记录。
 */
export function useProjects() {
  const [projects, setProjects] = usePersistentState<CompetitionProject[]>(
    STORAGE_KEYS.projects,
    [],
  )
  const [activeId, setActiveId] = usePersistentState<string | null>(
    STORAGE_KEYS.activeProject,
    null,
  )
  const plans = useStoredValue<Record<string, CompetitionPlan>>(
    STORAGE_KEYS.plans,
    {},
  )
  const planItems = useStoredValue<PlanItem[]>(STORAGE_KEYS.plan, [])
  const [archivedKeys, setArchivedKeys] = useState<string[]>(readSourceKeys)

  const activeProject =
    projects.find((project) => project.id === activeId) ?? projects[0] ?? null

  const patchProject = useCallback(
    (
      id: string,
      updater: (project: CompetitionProject) => CompetitionProject,
    ) => {
      setProjects((prev) =>
        prev.map((project) =>
          project.id === id
            ? { ...updater(project), updatedAt: new Date().toISOString() }
            : project,
        ),
      )
    },
    [setProjects],
  )

  /* ---------------- 项目 ---------------- */

  const createProject = useCallback(
    (draft: ProjectDraft) => {
      const id = createId('proj')
      const now = new Date().toISOString()
      setProjects((prev) => [
        {
          id,
          ...draft,
          members: [],
          tasks: [],
          docs: [],
          milestones: [],
          isSample: false,
          createdAt: now,
          updatedAt: now,
        },
        ...prev,
      ])
      setActiveId(id)
      return id
    },
    [setProjects, setActiveId],
  )

  const updateProject = useCallback(
    (id: string, patch: Partial<ProjectDraft>) => {
      patchProject(id, (project) => ({ ...project, ...patch }))
    },
    [patchProject],
  )

  const deleteProject = useCallback(
    (id: string) => {
      setProjects((prev) => prev.filter((project) => project.id !== id))
      setActiveId((prev) => (prev === id ? null : prev))
    },
    [setProjects, setActiveId],
  )

  const selectProject = useCallback(
    (id: string) => setActiveId(id),
    [setActiveId],
  )

  /* ---------------- 成员与分工 ---------------- */

  const addMember = useCallback(
    (projectId: string, member: Omit<ProjectMember, 'id'>) => {
      patchProject(projectId, (project) => ({
        ...project,
        members: [...project.members, { ...member, id: createId('mem') }],
      }))
    },
    [patchProject],
  )

  const updateMember = useCallback(
    (projectId: string, memberId: string, patch: Partial<ProjectMember>) => {
      patchProject(projectId, (project) => ({
        ...project,
        members: project.members.map((member) =>
          member.id === memberId ? { ...member, ...patch } : member,
        ),
      }))
    },
    [patchProject],
  )

  const removeMember = useCallback(
    (projectId: string, memberId: string) => {
      patchProject(projectId, (project) => ({
        ...project,
        members: project.members.filter((member) => member.id !== memberId),
        tasks: project.tasks.map((task) =>
          task.assigneeId === memberId ? { ...task, assigneeId: null } : task,
        ),
      }))
    },
    [patchProject],
  )

  /* ---------------- 任务看板 ---------------- */

  const addTask = useCallback(
    (projectId: string, task: Omit<ProjectTask, 'id'>) => {
      patchProject(projectId, (project) => ({
        ...project,
        tasks: [...project.tasks, { ...task, id: createId('ptask') }],
      }))
    },
    [patchProject],
  )

  const updateTask = useCallback(
    (projectId: string, taskId: string, patch: Partial<ProjectTask>) => {
      patchProject(projectId, (project) => ({
        ...project,
        tasks: project.tasks.map((task) =>
          task.id === taskId ? { ...task, ...patch } : task,
        ),
      }))
    },
    [patchProject],
  )

  const deleteTask = useCallback(
    (projectId: string, taskId: string) => {
      patchProject(projectId, (project) => ({
        ...project,
        tasks: project.tasks.filter((task) => task.id !== taskId),
      }))
    },
    [patchProject],
  )

  /** 从 AI 竞赛规划同步任务（按 linkedPlanTaskId 去重，重复同步不会新增） */
  const syncTasksFromPlan = useCallback(
    (projectId: string, competitionId: string): SyncTasksResult => {
      const project = projects.find((item) => item.id === projectId)
      const plan = plans[competitionId]
      if (!project || !plan) return { added: 0, skipped: 0, found: false }

      const existing = new Set(
        project.tasks
          .map((task) => task.linkedPlanTaskId)
          .filter((id): id is string => Boolean(id)),
      )
      const incoming: ProjectTask[] = plan.tasks
        .filter((task) => !existing.has(task.id))
        .map((task) => ({
          id: createId('ptask'),
          title: task.title,
          detail: task.detail,
          status: task.status,
          assigneeId: null,
          source: 'plan' as const,
          linkedPlanTaskId: task.id,
          dueDate: task.dueDate,
        }))

      if (incoming.length > 0) {
        patchProject(projectId, (current) => ({
          ...current,
          tasks: [...current.tasks, ...incoming],
        }))
      }

      return {
        added: incoming.length,
        skipped: plan.tasks.length - incoming.length,
        found: true,
      }
    },
    [projects, plans, patchProject],
  )

  /* ---------------- 文档与材料清单 ---------------- */

  const addDoc = useCallback(
    (projectId: string, doc: Omit<ProjectDoc, 'id'>) => {
      patchProject(projectId, (project) => ({
        ...project,
        docs: [...project.docs, { ...doc, id: createId('doc') }],
      }))
    },
    [patchProject],
  )

  const updateDoc = useCallback(
    (projectId: string, docId: string, patch: Partial<ProjectDoc>) => {
      patchProject(projectId, (project) => ({
        ...project,
        docs: project.docs.map((doc) =>
          doc.id === docId ? { ...doc, ...patch } : doc,
        ),
      }))
    },
    [patchProject],
  )

  const removeDoc = useCallback(
    (projectId: string, docId: string) => {
      patchProject(projectId, (project) => ({
        ...project,
        docs: project.docs.filter((doc) => doc.id !== docId),
      }))
    },
    [patchProject],
  )

  /* ---------------- 阶段成果与归档 ---------------- */

  const addMilestone = useCallback(
    (projectId: string, milestone: Omit<ProjectMilestone, 'id'>) => {
      patchProject(projectId, (project) => ({
        ...project,
        milestones: [...project.milestones, { ...milestone, id: createId('ms') }],
      }))
    },
    [patchProject],
  )

  const updateMilestone = useCallback(
    (
      projectId: string,
      milestoneId: string,
      patch: Partial<ProjectMilestone>,
    ) => {
      patchProject(projectId, (project) => ({
        ...project,
        milestones: project.milestones.map((milestone) =>
          milestone.id === milestoneId ? { ...milestone, ...patch } : milestone,
        ),
      }))
    },
    [patchProject],
  )

  const removeMilestone = useCallback(
    (projectId: string, milestoneId: string) => {
      patchProject(projectId, (project) => ({
        ...project,
        milestones: project.milestones.filter(
          (milestone) => milestone.id !== milestoneId,
        ),
      }))
    },
    [patchProject],
  )

  /** 一键归档到个人竞赛档案（按 sourceKey 防重复归档） */
  const archiveToProfile = useCallback(
    (projectId: string): { added: number; skipped: number } => {
      const project = projects.find((item) => item.id === projectId)
      if (!project) return { added: 0, skipped: 0 }

      const current = readStorage<ProfileRecord[]>(
        STORAGE_KEYS.profileRecords,
        [],
      )
      const sourceKey = `project:${project.id}`

      if (current.some((record) => record.sourceKey === sourceKey)) {
        setArchivedKeys(readSourceKeys())
        return { added: 0, skipped: 1 }
      }

      const next = [buildRecordFromProject(project, getTodayISO()), ...current]
      writeStorage(STORAGE_KEYS.profileRecords, next)
      setArchivedKeys(readSourceKeys())
      return { added: 1, skipped: 0 }
    },
    [projects],
  )

  /* ---------------- 脱敏虚构示例 ---------------- */

  const loadSampleProjects = useCallback((): number => {
    const ids = new Set(projects.map((project) => project.id))
    const pending = SAMPLE_PROJECTS.filter((project) => !ids.has(project.id))
    if (pending.length > 0) {
      setProjects([...pending, ...projects])
      setActiveId(pending[0].id)
    }
    return pending.length
  }, [projects, setProjects, setActiveId])

  const isArchived = useCallback(
    (projectId: string) => archivedKeys.includes(`project:${projectId}`),
    [archivedKeys],
  )

  return {
    projects,
    activeProject,
    activeId: activeProject?.id ?? null,
    plans,
    planItems,
    selectProject,
    createProject,
    updateProject,
    deleteProject,
    addMember,
    updateMember,
    removeMember,
    addTask,
    updateTask,
    deleteTask,
    syncTasksFromPlan,
    addDoc,
    updateDoc,
    removeDoc,
    addMilestone,
    updateMilestone,
    removeMilestone,
    archiveToProfile,
    loadSampleProjects,
    isArchived,
  }
}
