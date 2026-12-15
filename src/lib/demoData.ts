/**
 * 第五阶段：工作台「一键加载全套脱敏演示数据」与「清空工作台数据」。
 *
 * 安全与真实性约束（页面必须展示）：
 * - 全部为脱敏虚构演示数据，严禁使用真实师生信息；
 * - 复用各模块已有的脱敏示例（虚构学生「林小智」画像、备赛计划参数、示例通知、
 *   示例作品说明书、示例参赛记录、示例竞赛项目），不引入任何真实个人信息；
 * - 所有日期均为用户自定义或规划建议日期，不是任何主办方的官方时间；
 * - 固定使用本地规则引擎生成，保证演示数据可复现，且不触发大模型调用。
 */

import { getCompetitionById } from '@/data/competitions'
import { EMPTY_PROFILE, SAMPLE_PROFILE } from '@/data/options'
import { SAMPLE_PLAN_PARAMS } from '@/data/samplePlan'
import { SAMPLE_NOTICES, SAMPLE_WORKS } from '@/data/sampleNotices'
import { SAMPLE_RECORDS } from '@/data/sampleProfile'
import { SAMPLE_PROJECTS } from '@/data/sampleProjects'
import { ruleBasedAgentProvider } from '@/lib/agent'
import { nodeTypeForTask } from '@/lib/calendar'
import { addDays, getTodayISO } from '@/lib/date'
import { createTaskId, ruleBasedPlanGenerator } from '@/lib/planning'
import { readStorage, STORAGE_KEYS, writeStorage } from '@/lib/storage'
import type {
  AdvisorMessage,
  CalendarNode,
  CompetitionPlan,
  CompetitionProject,
  ComplianceReport,
  ParsedNotice,
  PlanItem,
  PlanTask,
  ProfileRecord,
  StudentProfile,
} from '@/types'

/** 演示数据统一标注（页面必须展示） */
export const DEMO_DATA_NOTE =
  '全部为脱敏虚构演示数据，严禁使用真实师生信息：演示中的学生、团队成员、通知、作品与参赛记录均为虚构，不对应任何真实师生、赛事或获奖结果。'

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** 加载结果摘要（用于友好反馈提示） */
export interface DemoLoadResult {
  competitions: number
  planTasks: number
  calendarNodes: number
  notices: number
  checks: number
  messages: number
  records: number
  projects: number
}

async function buildDemoPlans(
  profile: StudentProfile,
  today: string,
): Promise<Record<string, CompetitionPlan>> {
  const now = new Date().toISOString()
  const plans: Record<string, CompetitionPlan> = {}

  for (const param of SAMPLE_PLAN_PARAMS) {
    const competition = getCompetitionById(param.competitionId)
    if (!competition) continue

    const targetDate = addDays(today, param.days)
    const drafts = await ruleBasedPlanGenerator({
      competition,
      profile,
      targetDate,
      weeklyHours: param.weeklyHours,
      level: param.level,
      today,
    })

    // 演示数据需要展示进度：前期准备阶段前 2 项标记已完成、第 3 项进行中
    let prepIndex = 0
    const tasks: PlanTask[] = drafts.map((draft) => {
      let status: PlanTask['status'] = 'todo'
      if (draft.stage === 'prep') {
        prepIndex += 1
        if (prepIndex <= 2) status = 'done'
        else if (prepIndex === 3) status = 'doing'
      }
      return {
        ...draft,
        id: createTaskId(),
        status,
        source: 'sample' as const,
      }
    })

    plans[competition.id] = {
      competitionId: competition.id,
      targetDate,
      weeklyHours: param.weeklyHours,
      level: param.level,
      tasks,
      createdAt: now,
      updatedAt: now,
      isSample: true,
      generator: 'rule',
    }
  }

  return plans
}

/** 把规划任务转换为日历节点（与 usePlanning 的同步规则一致，按 linkedTaskId 去重） */
function buildCalendarNodes(
  plans: Record<string, CompetitionPlan>,
  current: CalendarNode[],
): CalendarNode[] {
  const next = [...current]

  for (const item of Object.values(plans)) {
    const competition = getCompetitionById(item.competitionId)
    const competitionName = competition?.name ?? '未命名竞赛'

    for (const task of item.tasks) {
      const type = nodeTypeForTask(task)
      const index = next.findIndex((node) => node.linkedTaskId === task.id)
      const done = task.status === 'done'

      if (index >= 0) {
        next[index] = {
          ...next[index],
          competitionId: item.competitionId,
          competitionName,
          title: task.title,
          date: task.dueDate,
          type,
          done,
        }
      } else {
        next.push({
          id: createId('node'),
          competitionId: item.competitionId,
          competitionName,
          title: task.title,
          date: task.dueDate,
          type,
          source: 'sample',
          done,
          linkedTaskId: task.id,
        })
      }
    }
  }

  return next
}

/**
 * 一键加载全套脱敏演示数据：一次性填充六大模块。
 *
 * - 幂等：已存在的示例记录 / 项目 / 规划不会被重复写入；
 * - 写入统一走 writeStorage，后端在线时自动同步到 SQLite，离线时本地保底。
 */
export async function loadFullDemoData(): Promise<DemoLoadResult> {
  const today = getTodayISO()
  const now = new Date().toISOString()
  const profile = SAMPLE_PROFILE

  /* ---------- 模块 2.1：画像 + 我的备赛计划 ---------- */
  writeStorage<StudentProfile>(STORAGE_KEYS.profile, profile)

  const planItems = readStorage<PlanItem[]>(STORAGE_KEYS.plan, [])
  const existingPlanIds = new Set(planItems.map((item) => item.competitionId))
  const nextPlanItems = [...planItems]
  for (const param of SAMPLE_PLAN_PARAMS) {
    if (existingPlanIds.has(param.competitionId)) continue
    nextPlanItems.push({ competitionId: param.competitionId, addedAt: now })
  }
  writeStorage<PlanItem[]>(STORAGE_KEYS.plan, nextPlanItems)

  /* ---------- 模块 2.2：四阶段规划 + 日历节点 ---------- */
  const currentPlans = readStorage<Record<string, CompetitionPlan>>(
    STORAGE_KEYS.plans,
    {},
  )
  const demoPlans = await buildDemoPlans(profile, today)
  const nextPlans: Record<string, CompetitionPlan> = { ...currentPlans }
  let planTaskCount = 0

  for (const [competitionId, plan] of Object.entries(demoPlans)) {
    // 不覆盖用户自己生成的规划
    if (nextPlans[competitionId]) continue
    nextPlans[competitionId] = plan
    planTaskCount += plan.tasks.length
  }
  writeStorage<Record<string, CompetitionPlan>>(STORAGE_KEYS.plans, nextPlans)

  const nextNodes = buildCalendarNodes(
    nextPlans,
    readStorage<CalendarNode[]>(STORAGE_KEYS.calendar, []),
  )
  writeStorage<CalendarNode[]>(STORAGE_KEYS.calendar, nextNodes)

  /* ---------- 模块 2.3：1 份已解析通知 + 1 份合规检查报告 + 1 轮顾问问答 ---------- */
  const sampleNotice = SAMPLE_NOTICES[0]
  const sampleWork = SAMPLE_WORKS[0]

  const notice = await ruleBasedAgentProvider.parseNotice({
    text: sampleNotice.text,
    isSample: true,
  })

  const currentNotices = readStorage<ParsedNotice[]>(
    STORAGE_KEYS.assistantNotices,
    [],
  )
  const nextNotices = [
    notice,
    ...currentNotices.filter((item) => item.title !== notice.title),
  ].slice(0, 8)
  writeStorage<ParsedNotice[]>(STORAGE_KEYS.assistantNotices, nextNotices)

  const report = await ruleBasedAgentProvider.checkCompliance({
    notice,
    workText: sampleWork.text,
    workTitle: sampleWork.label,
    isSample: true,
  })
  const currentChecks = readStorage<ComplianceReport[]>(
    STORAGE_KEYS.assistantChecks,
    [],
  )
  const nextChecks = [report, ...currentChecks].slice(0, 8)
  writeStorage<ComplianceReport[]>(STORAGE_KEYS.assistantChecks, nextChecks)

  const answer = await ruleBasedAgentProvider.askAdvisor({
    question: '请拆解我当前的备赛重点。',
    context: {
      profile,
      plans: Object.values(nextPlans),
      notices: [notice],
      today,
    },
  })
  const currentMessages = readStorage<AdvisorMessage[]>(
    STORAGE_KEYS.assistantChat,
    [],
  )
  const demoMessages: AdvisorMessage[] = [
    {
      id: createId('msg'),
      role: 'user',
      content: '请拆解我当前的备赛重点。',
      createdAt: now,
    },
    {
      id: createId('msg'),
      role: 'assistant',
      content: '已基于你的画像、备赛计划与已解析通知生成建议：',
      sections: answer.sections,
      basis: answer.basis,
      createdAt: now,
      generator: 'rule',
    },
  ]
  const nextMessages = [...currentMessages, ...demoMessages].slice(-40)
  writeStorage<AdvisorMessage[]>(STORAGE_KEYS.assistantChat, nextMessages)

  /* ---------- 模块 2.4：个人竞赛档案 + 竞赛项目管理 ---------- */
  const currentRecords = readStorage<ProfileRecord[]>(
    STORAGE_KEYS.profileRecords,
    [],
  )
  const recordKeys = new Set(
    currentRecords.map((record) => record.sourceKey).filter(Boolean) as string[],
  )
  const pendingRecords = SAMPLE_RECORDS.filter(
    (record) => !record.sourceKey || !recordKeys.has(record.sourceKey),
  )
  writeStorage<ProfileRecord[]>(STORAGE_KEYS.profileRecords, [
    ...pendingRecords,
    ...currentRecords,
  ])

  const currentProjects = readStorage<CompetitionProject[]>(
    STORAGE_KEYS.projects,
    [],
  )
  const projectIds = new Set(currentProjects.map((project) => project.id))
  const pendingProjects = SAMPLE_PROJECTS.filter(
    (project) => !projectIds.has(project.id),
  )
  const nextProjects = [...pendingProjects, ...currentProjects]
  writeStorage<CompetitionProject[]>(STORAGE_KEYS.projects, nextProjects)
  writeStorage<string | null>(
    STORAGE_KEYS.activeProject,
    pendingProjects[0]?.id ?? readStorage<string | null>(STORAGE_KEYS.activeProject, null),
  )

  return {
    competitions: Object.keys(demoPlans).length,
    planTasks: planTaskCount,
    calendarNodes: nextNodes.length,
    notices: 1,
    checks: 1,
    messages: demoMessages.length,
    records: pendingRecords.length,
    projects: pendingProjects.length,
  }
}

/** 清空工作台数据（恢复干净状态，便于重新录入） */
export function clearWorkspaceData(): void {
  writeStorage<StudentProfile>(STORAGE_KEYS.profile, EMPTY_PROFILE)
  writeStorage<PlanItem[]>(STORAGE_KEYS.plan, [])
  writeStorage<Record<string, CompetitionPlan>>(STORAGE_KEYS.plans, {})
  writeStorage<CalendarNode[]>(STORAGE_KEYS.calendar, [])
  writeStorage<ParsedNotice[]>(STORAGE_KEYS.assistantNotices, [])
  writeStorage<ComplianceReport[]>(STORAGE_KEYS.assistantChecks, [])
  writeStorage<AdvisorMessage[]>(STORAGE_KEYS.assistantChat, [])
  writeStorage<ProfileRecord[]>(STORAGE_KEYS.profileRecords, [])
  writeStorage<CompetitionProject[]>(STORAGE_KEYS.projects, [])
  writeStorage<string | null>(STORAGE_KEYS.activeProject, null)
}
