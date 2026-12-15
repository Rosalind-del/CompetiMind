/**
 * 全局类型定义。
 * 约定：所有面向展示的数据结构都集中在此，便于后续接入后端 API 时对齐字段。
 */

/** 竞赛分类（取自竞赛目录整理口径） */
export type CompetitionCategory =
  | '综合类'
  | '计算机类'
  | '电子信息类'
  | '机器人类'
  | '理学类'
  | '其他工学类'
  | '经管类'
  | '艺术类'
  | '语言类'
  | '医学类'
  | '农学类'
  | '职业技能类'

/** 官网链接核验状态 */
export type LinkStatus = 'verified' | 'pending'

/** 适用学科/专业方向标签（平台依据赛事名称与目录分类整理，非官方字段） */
export type Discipline =
  | '计算机与软件'
  | '人工智能与数据科学'
  | '电子信息与通信'
  | '机械与制造'
  | '土木与建筑'
  | '材料与化工'
  | '能源与动力'
  | '物理与化学'
  | '数学与统计'
  | '生物与医学'
  | '农学与生命科学'
  | '地球与环境'
  | '经济与金融'
  | '管理与商科'
  | '艺术与设计'
  | '外国语言文学'
  | '法学与人文'
  | '综合/不限'

/** 年级 */
export type Grade = '大一' | '大二' | '大三' | '大四' | '研究生'

/** 重点赛事分组 */
export type FeaturedGroup =
  | '数学建模'
  | '人工智能与计算机'
  | '大数据与数据分析'
  | '创新创业'
  | '综合学科'

/**
 * 重点赛事的深度补强字段。
 * 说明：以下内容为平台整理的通用备赛建议与常见参赛形态，
 * 不等同于主办方官方赛制要求，实际以当年官方章程为准。
 */
export interface FeaturedInfo {
  group: FeaturedGroup
  /** 适合年级 */
  suitableGrades: Grade[]
  /** 核心技能标签 */
  skills: string[]
  /** 常见组队形态 */
  teamShape: string
  /** 备赛准备要点 */
  prepPoints: string[]
  /** 建议每周投入小时数 [最少, 较多] */
  weeklyHours: [number, number]
}

/**
 * 竞赛条目。
 * 真实性约束：
 * - 名称、分类、目录序号来自权威目录；
 * - 学科标签为平台归纳，页面需标注"仅供参考"；
 * - 官网链接按实测结果标记 linkStatus，未核验的不展示为可用链接；
 * - 不含报名/比赛时间、难度、获奖数据等时效性或主观字段。
 */
export interface Competition {
  /** 稳定主键：cm-<目录序号> */
  id: string
  /** 在 84 项竞赛目录中的序号 */
  catalogIndex: number
  /** 竞赛名称（目录标准名称） */
  name: string
  /** 竞赛分类 */
  category: CompetitionCategory
  /** 适用学科/专业方向标签（平台整理） */
  disciplines: Discipline[]
  /** 赛事官网；目录来源未提供时为 null */
  officialSite: string | null
  /** 链接核验状态 */
  linkStatus: LinkStatus
  /** 链接状态补充说明 */
  linkNote?: string
  /** 重点赛事深度字段（仅 15 项） */
  featured?: FeaturedInfo
}

/** 学生画像（用于推荐匹配） */
export interface StudentProfile {
  /** 专业名称（自由填写，仅用于展示） */
  majorName: string
  /** 专业方向（结构化选项，用于匹配） */
  major: Discipline
  /** 年级 */
  grade: Grade
  /** 技能标签 */
  skills: string[]
  /** 兴趣标签 */
  interests: string[]
  /** 每周可投入小时数 */
  weeklyHours: number
}

/** 单个维度的匹配得分与解释 */
export interface MatchReason {
  key: 'major' | 'interest' | 'skill' | 'grade' | 'time'
  label: string
  score: number
  max: number
  /** 是否命中 */
  matched: boolean
  /** 可解释说明 */
  detail: string
}

/** 推荐结果 */
export interface Recommendation {
  competition: Competition
  /** 匹配度 0–100 */
  score: number
  /** 匹配依据：重点赛事为深度匹配，其余为基础匹配 */
  level: 'deep' | 'basic'
  reasons: MatchReason[]
}

/** 我的备赛计划条目（模块 2.2 继续扩展） */
export interface PlanItem {
  competitionId: string
  addedAt: string
}

/* ---------------- 模块 2.2：AI 竞赛规划 ---------------- */

/** 规划任务状态 */
export type PlanTaskStatus = 'todo' | 'doing' | 'done'

/** 备赛阶段（四阶段） */
export type PlanStageKey = 'prep' | 'core' | 'polish' | 'defense'

/** 用户自评的当前基础 */
export type FoundationLevel = 'zero' | 'basic' | 'experienced'

/** 任务来源：规则引擎生成 / 大模型生成 / 用户手动新增 / 脱敏示例 / AI 备赛助手导入 */
export type PlanTaskSource = 'rule' | 'llm' | 'user' | 'sample' | 'assistant'

/**
 * 规划任务。
 * 真实性约束：dueDate 为平台依据用户自定义目标日期推算的建议截止日期，
 * 不是主办方官方报名或比赛时间。
 */
export interface PlanTask {
  id: string
  stage: PlanStageKey
  title: string
  detail: string
  /** 建议截止日期 YYYY-MM-DD（平台规则估算，非官方时间） */
  dueDate: string
  status: PlanTaskStatus
  source: PlanTaskSource
}

/** 阶段元信息 */
export interface PlanStageMeta {
  key: PlanStageKey
  name: string
  summary: string
  /** 该阶段占总周期的比例 */
  weight: number
}

/** 单个竞赛的备赛规划 */
export interface CompetitionPlan {
  competitionId: string
  /** 用户自定义目标完成日期（非官方时间） */
  targetDate: string
  weeklyHours: number
  level: FoundationLevel
  tasks: PlanTask[]
  createdAt: string
  updatedAt: string
  /** 是否为脱敏虚构示例数据 */
  isSample: boolean
  /** 生成方式：rule = 规则引擎；llm = 第四阶段接入的大模型 */
  generator: 'rule' | 'llm'
}

/* ---------------- 模块 2.2：竞赛日历 ---------------- */

/** 日历节点类型 */
export type CalendarNodeType = 'signup' | 'submit' | 'task' | 'mock'

/** 节点来源 */
export type CalendarNodeSource = 'plan' | 'user' | 'sample'

/**
 * 日历节点。
 * 真实性约束：date 由用户自定义或由规划任务建议日期同步而来，
 * 平台不录入、不推测任何官方报名或比赛时间。
 */
export interface CalendarNode {
  id: string
  competitionId: string | null
  competitionName: string
  title: string
  /** YYYY-MM-DD */
  date: string
  type: CalendarNodeType
  source: CalendarNodeSource
  done: boolean
  /** 关联的规划任务 id（用于与规划页双向同步） */
  linkedTaskId?: string
  note?: string
}

/** 平台六大功能模块 */
export interface ModuleInfo {
  id: string
  /** 路由片段，如 /app/recommend */
  path: string
  name: string
  shortName: string
  tagline: string
  description: string
  /** 计划实现的能力点 */
  features: string[]
  /** 面向的用户价值 */
  value: string
  /** 当前开发阶段状态 */
  stage: '第一阶段' | '第二阶段' | '第三阶段' | '第四阶段'
  /** 是否已实现可用功能（否则为规划骨架） */
  ready?: boolean
}

export interface FaqItem {
  question: string
  answer: string
}

/* ---------------- 模块 2.3：AI 备赛助手 ---------------- */

/** 三个协作智能体 */
export type AgentId = 'parser' | 'reviewer' | 'advisor'

/** 智能体执行轨迹中的单步 */
export interface AgentStep {
  key: string
  label: string
  /** 该步做了什么 / 得到了什么 */
  detail: string
}

/** 解析字段键 */
export type NoticeFieldKey =
  | 'name'
  | 'theme'
  | 'audience'
  | 'deadline'
  | 'workForm'
  | 'materials'
  | 'review'
  | 'notes'

/** 原文溯源：摘录片段 + 所在段落序号（从 1 开始） */
export interface NoticeEvidence {
  /** 段落序号（从 1 开始） */
  paragraph: number
  /** 原文摘录 */
  quote: string
}

/** 单个字段的解析结果 */
export interface NoticeField {
  key: NoticeFieldKey
  label: string
  /** 提取到的条目；未提及时为空数组 */
  items: string[]
  /** 原文是否明确提及 */
  found: boolean
  /** 原文溯源（仅 found 时有值） */
  evidence: NoticeEvidence[]
  /** 未提及时的固定提示 */
  missingHint: string
}

/** 竞赛通知解析结果 */
export interface ParsedNotice {
  id: string
  /** 比赛名称（未提及时为「未识别比赛名称」） */
  title: string
  /** 原始文本 */
  sourceText: string
  /** 按行切分的段落（用于原文定位与高亮） */
  paragraphs: string[]
  fields: NoticeField[]
  createdAt: string
  /** 是否为内置脱敏虚构示例 */
  isSample: boolean
  /** 生成方式：rule = 本地规则解析引擎；llm = 第四阶段接入的大模型 */
  generator: 'rule' | 'llm'
  /** 第四阶段：大模型不可用时的降级提示 / 截断提示（页面温和展示） */
  fallbackNote?: string
}

/** 合规检查状态 */
export type ComplianceStatus = 'pass' | 'partial' | 'missing'

/** 单条合规检查项 */
export interface ComplianceItem {
  id: string
  /** 检查维度 */
  dimension: string
  status: ComplianceStatus
  /** 竞赛原文要求（来自通知解析结果） */
  requirement: string
  /** 对应的通知原文依据 */
  basis: NoticeEvidence[]
  /** 作品说明书中命中的片段（用于解释判定） */
  matched: string[]
  /** 修改建议 */
  suggestion: string
}

/** 合规检查汇总 */
export interface ComplianceSummary {
  pass: number
  partial: number
  missing: number
  total: number
  /** 完成度 0–100（符合计 1、部分符合计 0.5） */
  rate: number
}

/** 作品合规检查报告 */
export interface ComplianceReport {
  id: string
  noticeId: string
  noticeTitle: string
  /** 作品说明书标题 */
  workTitle: string
  workText: string
  items: ComplianceItem[]
  /** 因通知未提及而未纳入检查的维度 */
  skipped: string[]
  summary: ComplianceSummary
  createdAt: string
  isSample: boolean
  generator: 'rule' | 'llm'
  /** 第四阶段：大模型不可用时的降级提示（页面温和展示） */
  fallbackNote?: string
}

/** 顾问回答中的分点建议 */
export interface AdvisorSection {
  title: string
  points: string[]
}

/** 顾问对话消息 */
export interface AdvisorMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  /** 结构化分点建议（仅 assistant） */
  sections?: AdvisorSection[]
  /** 参考依据标注（仅 assistant） */
  basis?: string[]
  createdAt: string
  generator?: 'rule' | 'llm'
  /** 第四阶段：大模型不可用时的降级提示 */
  fallbackNote?: string
}

/* ---------------- 模块 2.4：个人竞赛档案 ---------------- */

/** 参赛记录状态 */
export type RecordStatus = 'preparing' | 'submitted' | 'finished'

/** 参赛记录来源 */
export type RecordSource = 'manual' | 'plan' | 'project' | 'sample'

/** 记录分类：目录分类 + 自定义赛事 */
export type RecordCategory = CompetitionCategory | '其他/自定义'

/**
 * 个人参赛记录（一条 = 一次参赛成长经历）。
 * 真实性约束：date、成果与结果备注均由用户自行填写，
 * 平台不录入、不推测任何主办方官方时间与获奖结果。
 */
export interface ProfileRecord {
  id: string
  /** 关联的目录竞赛 id；自定义赛事为 null */
  competitionId: string | null
  competitionName: string
  category: RecordCategory
  /** 参赛项目名称 */
  projectName: string
  /** 担任角色 */
  role: string
  status: RecordStatus
  /** 参赛时间 YYYY-MM-DD（用户填写，非官方时间） */
  date: string
  /** 个人负责内容 */
  responsibility: string
  /** 能力标签 */
  abilityTags: string[]
  /** 阶段成果 */
  stageResult: string
  /** 复盘总结 */
  reflection: string
  /** 结果备注（选填） */
  resultNote?: string
  source: RecordSource
  /** 防重复归档键，如 plan:cm-5 / project:xxx / sample:1 */
  sourceKey?: string
  /** 是否为脱敏虚构示例数据 */
  isSample: boolean
  createdAt: string
  updatedAt: string
}

/* ---------------- 模块 2.4：竞赛项目管理 ---------------- */

/** 项目当前阶段 */
export type ProjectPhase =
  | 'kickoff'
  | 'design'
  | 'build'
  | 'polish'
  | 'defense'
  | 'archived'

/** 项目任务状态（与看板三列一一对应） */
export type ProjectTaskStatus = 'todo' | 'doing' | 'done'

/** 项目任务来源 */
export type ProjectTaskSource = 'user' | 'plan' | 'sample'

/** 成员（仅记录代称与分工，不收集真实师生信息） */
export interface ProjectMember {
  id: string
  /** 成员代称 */
  alias: string
  /** 角色 */
  role: string
  /** 主要职责 */
  duties: string
  /** 负责模块 */
  module: string
}

/** 项目任务 */
export interface ProjectTask {
  id: string
  title: string
  detail: string
  status: ProjectTaskStatus
  /** 指派成员 id */
  assigneeId: string | null
  source: ProjectTaskSource
  /** 关联的备赛规划任务 id（用于防重复同步） */
  linkedPlanTaskId?: string
  /** 建议截止日期 YYYY-MM-DD（来自规划建议日期或用户填写，非官方时间） */
  dueDate?: string
}

/** 文档类型 */
export type DocKind =
  | 'requirement'
  | 'tech'
  | 'manual'
  | 'demo'
  | 'collab'
  | 'other'

/** 文档状态 */
export type DocStatus = 'todo' | 'writing' | 'final'

/** 文档与材料条目 */
export interface ProjectDoc {
  id: string
  kind: DocKind
  title: string
  status: DocStatus
  /** 链接（选填） */
  link: string
  /** 备注 */
  note: string
}

/** 阶段成果（里程碑） */
export interface ProjectMilestone {
  id: string
  title: string
  /** YYYY-MM-DD（用户填写） */
  date: string
  /** 里程碑成果 */
  result: string
  /** 复盘要点 */
  reflection: string
}

/** 竞赛项目 */
export interface CompetitionProject {
  id: string
  name: string
  /** 关联的目录竞赛 id；未关联为 null */
  competitionId: string | null
  competitionName: string
  summary: string
  phase: ProjectPhase
  members: ProjectMember[]
  tasks: ProjectTask[]
  docs: ProjectDoc[]
  milestones: ProjectMilestone[]
  /** 是否为脱敏虚构示例项目 */
  isSample: boolean
  createdAt: string
  updatedAt: string
}
