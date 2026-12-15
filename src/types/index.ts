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
