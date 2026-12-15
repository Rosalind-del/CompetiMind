import { getCompetitionById } from '@/data/competitions'
import type {
  CompetitionPlan,
  CompetitionProject,
  ProfileRecord,
  RecordSource,
  RecordStatus,
  StudentProfile,
} from '@/types'

/**
 * 个人竞赛档案的规则与工具（模块 2.4）。
 *
 * 真实性约束：
 * - 参赛时间、阶段成果、结果备注均由用户自行填写，平台不录入、不推测官方时间与获奖结果；
 * - 统计与图表只汇总本机已有数据，不引入任何外部数据源。
 */

export const RECORD_STATUS_LABELS: Record<RecordStatus, string> = {
  preparing: '备赛中',
  submitted: '已提交',
  finished: '已结项',
}

export const RECORD_STATUS_OPTIONS: RecordStatus[] = [
  'preparing',
  'submitted',
  'finished',
]

export const RECORD_STATUS_STYLES: Record<RecordStatus, string> = {
  preparing: 'bg-amber-50 text-amber-700',
  submitted: 'bg-brand-50 text-brand-700',
  finished: 'bg-emerald-50 text-emerald-700',
}

export const RECORD_SOURCE_LABELS: Record<RecordSource, string> = {
  manual: '手动录入',
  plan: '备赛计划归档',
  project: '项目归档',
  sample: '脱敏虚构示例',
}

/** 自定义赛事（未关联目录）统一使用的分类 */
export const OTHER_CATEGORY = '其他/自定义' as const

/** 常见角色建议（仅作输入联想） */
export const ROLE_SUGGESTIONS = [
  '队长',
  '队员',
  '项目负责人',
  '独立完成',
  '技术负责人',
  '文档与答辩负责人',
]

export function createRecordId(): string {
  return `rec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** 按参赛时间倒序（时间相同按创建时间倒序） */
export function sortRecords(records: ProfileRecord[]): ProfileRecord[] {
  return [...records].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1
    return a.createdAt < b.createdAt ? 1 : -1
  })
}

export interface ProfileStats {
  /** 累计参赛记录数 */
  total: number
  /** 已结项 / 已完成数 */
  finished: number
  submitted: number
  preparing: number
  /** 来自规划页的累计已完成任务数 */
  planDoneTasks: number
  /** 规划任务总数 */
  planTotalTasks: number
  /** 沉淀能力标签数（参赛记录 + 学生画像去重） */
  tagCount: number
}

export function computeProfileStats(
  records: ProfileRecord[],
  plans: Record<string, CompetitionPlan>,
  profile: StudentProfile,
): ProfileStats {
  const allTasks = Object.values(plans).flatMap((plan) => plan.tasks)
  const tags = new Set<string>()
  for (const record of records) {
    for (const tag of record.abilityTags) tags.add(tag)
  }
  for (const skill of profile.skills) tags.add(skill)

  return {
    total: records.length,
    finished: records.filter((r) => r.status === 'finished').length,
    submitted: records.filter((r) => r.status === 'submitted').length,
    preparing: records.filter((r) => r.status === 'preparing').length,
    planDoneTasks: allTasks.filter((task) => task.status === 'done').length,
    planTotalTasks: allTasks.length,
    tagCount: tags.size,
  }
}

export interface DistributionItem {
  label: string
  count: number
  /** 0–100 */
  percent: number
}

/** 参赛类别分布（按记录数从多到少） */
export function computeCategoryDistribution(
  records: ProfileRecord[],
): DistributionItem[] {
  const counts = new Map<string, number>()
  for (const record of records) {
    counts.set(record.category, (counts.get(record.category) ?? 0) + 1)
  }
  const total = records.length
  return [...counts.entries()]
    .map(([label, count]) => ({
      label,
      count,
      percent: total === 0 ? 0 : Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count)
}

export interface AbilityItem extends DistributionItem {
  /** 该标签是否来自学生画像 */
  fromProfile: boolean
  /** 命中该标签的参赛记录数 */
  recordCount: number
}

/** 个人能力成长标签分布：从参赛记录与学生画像自动汇总 */
export function computeAbilityDistribution(
  records: ProfileRecord[],
  profile: StudentProfile,
): AbilityItem[] {
  const recordCounts = new Map<string, number>()
  for (const record of records) {
    for (const tag of record.abilityTags) {
      recordCounts.set(tag, (recordCounts.get(tag) ?? 0) + 1)
    }
  }
  const profileSkills = new Set(profile.skills)
  const labels = new Set<string>([...recordCounts.keys(), ...profileSkills])
  const total = labels.size

  return [...labels]
    .map((label) => {
      const recordCount = recordCounts.get(label) ?? 0
      const fromProfile = profileSkills.has(label)
      const count = recordCount + (fromProfile ? 1 : 0)
      return {
        label,
        count,
        recordCount,
        fromProfile,
        percent: total === 0 ? 0 : Math.round((count / total) * 100),
      }
    })
    .sort((a, b) => b.count - a.count || (a.label < b.label ? -1 : 1))
}

/** 由「我的备赛计划」生成一条待归档记录（内容可在档案中继续补充） */
export function buildRecordFromPlan(
  competitionId: string,
  plan: CompetitionPlan | undefined,
  today: string,
): ProfileRecord {
  const competition = getCompetitionById(competitionId)
  const tasks = plan?.tasks ?? []
  const done = tasks.filter((task) => task.status === 'done').length
  const allDone = tasks.length > 0 && done === tasks.length
  const now = new Date().toISOString()

  return {
    id: createRecordId(),
    competitionId,
    competitionName: competition?.name ?? '未命名竞赛',
    category: competition?.category ?? OTHER_CATEGORY,
    projectName: '',
    role: '',
    status: allDone ? 'finished' : 'preparing',
    date: today,
    responsibility: '',
    abilityTags: [],
    stageResult:
      tasks.length === 0
        ? '尚未生成备赛规划，暂无阶段成果记录。'
        : `备赛规划完成度 ${done}/${tasks.length}（来自 AI 竞赛规划）。`,
    reflection: '',
    source: 'plan',
    sourceKey: `plan:${competitionId}`,
    isSample: false,
    createdAt: now,
    updatedAt: now,
  }
}

/** 由竞赛项目生成一条待归档记录（自动汇总成员分工、里程碑成果与复盘要点） */
export function buildRecordFromProject(
  project: CompetitionProject,
  today: string,
): ProfileRecord {
  const competition = project.competitionId
    ? getCompetitionById(project.competitionId)
    : undefined
  const now = new Date().toISOString()
  const results = project.milestones
    .map((m) => (m.result.trim() === '' ? m.title : `${m.title}：${m.result}`))
    .filter((text) => text.trim() !== '')
  const reflections = project.milestones
    .map((m) => m.reflection.trim())
    .filter((text) => text !== '')
  const duties = project.members
    .map((m) => `${m.alias}（${m.role}）：${m.duties}`)
    .filter((text) => text.trim() !== '')

  return {
    id: createRecordId(),
    competitionId: project.competitionId,
    competitionName:
      project.competitionName || competition?.name || '未关联竞赛',
    category: competition?.category ?? OTHER_CATEGORY,
    projectName: project.name,
    role: '项目成员',
    status: project.phase === 'archived' ? 'finished' : 'preparing',
    date: today,
    responsibility:
      duties.length > 0
        ? `团队分工：${duties.join('；')}`
        : project.summary || '',
    abilityTags: [],
    stageResult:
      results.length > 0 ? results.join('；') : '项目暂无里程碑成果记录。',
    reflection: reflections.length > 0 ? reflections.join('；') : '',
    source: 'project',
    sourceKey: `project:${project.id}`,
    isSample: false,
    createdAt: now,
    updatedAt: now,
  }
}

/** 生成个人成长档案 Markdown（纯前端） */
export function buildProfileMarkdown(
  records: ProfileRecord[],
  stats: ProfileStats,
  today: string,
): string {
  const lines: string[] = []
  lines.push('# 个人竞赛成长档案')
  lines.push('')
  lines.push(
    '> 由竞智通 CompetiMind 个人竞赛档案导出。参赛时间、阶段成果与结果备注均为本人填写，平台不录入、不推测主办方官方时间与获奖结果。',
  )
  if (records.some((record) => record.isSample)) {
    lines.push('>')
    lines.push(
      '> 本档案包含脱敏虚构示例数据（严禁使用真实师生信息），示例条目已单独标注。',
    )
  }
  lines.push('')
  lines.push(`- 导出日期：${today}`)
  lines.push(`- 累计参赛记录：${stats.total} 条`)
  lines.push(`- 已结项/已完成：${stats.finished} 条`)
  lines.push(`- 规划已完成任务：${stats.planDoneTasks} 项`)
  lines.push(`- 沉淀能力标签：${stats.tagCount} 个`)
  lines.push('')

  if (records.length === 0) {
    lines.push('暂无参赛记录。')
    lines.push('')
    return lines.join('\n')
  }

  lines.push('## 参赛记录')
  lines.push('')

  sortRecords(records).forEach((record, index) => {
    lines.push(
      `### ${index + 1}. ${record.competitionName}${
        record.projectName ? ` · ${record.projectName}` : ''
      }`,
    )
    lines.push('')
    if (record.isSample) {
      lines.push('> 脱敏虚构示例数据，严禁使用真实师生信息。')
      lines.push('')
    }
    lines.push(`- 参赛类别：${record.category}`)
    lines.push(`- 担任角色：${record.role || '未填写'}`)
    lines.push(`- 状态：${RECORD_STATUS_LABELS[record.status]}`)
    lines.push(`- 参赛时间：${record.date || '未填写'}（本人填写，非官方时间）`)
    lines.push(`- 个人负责内容：${record.responsibility || '未填写'}`)
    lines.push(
      `- 能力标签：${
        record.abilityTags.length > 0 ? record.abilityTags.join('、') : '未填写'
      }`,
    )
    lines.push(`- 阶段成果：${record.stageResult || '未填写'}`)
    lines.push(`- 复盘总结：${record.reflection || '未填写'}`)
    if (record.resultNote) {
      lines.push(`- 结果备注：${record.resultNote}`)
    }
    lines.push(`- 记录来源：${RECORD_SOURCE_LABELS[record.source]}`)
    lines.push('')
  })

  return lines.join('\n')
}

/** 纯前端触发浏览器下载文本文件 */
export function downloadTextFile(
  filename: string,
  content: string,
  mime = 'text/markdown;charset=utf-8',
): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
