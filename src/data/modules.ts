import {
  Bot,
  CalendarDays,
  Compass,
  FolderKanban,
  Sparkles,
  Trophy,
  type LucideIcon,
} from 'lucide-react'
import type { ModuleInfo } from '@/types'

export interface ModuleMeta extends ModuleInfo {
  icon: LucideIcon
}

/**
 * 六大核心模块定义。
 * 功能点严格对应需求文档，不额外承诺尚未规划的能力。
 */
export const MODULES: ModuleMeta[] = [
  {
    id: 'recommend',
    path: '/app/recommend',
    name: '智能竞赛推荐',
    shortName: '竞赛推荐',
    tagline: '从"海量赛事"到"适合我的赛事"',
    description:
      '汇总权威竞赛目录，按专业、年级、兴趣筛选，并结合学生个人情况推荐匹配的竞赛，同时展示难度、时间与能力要求。',
    features: [
      '竞赛分类与信息展示',
      '按专业、年级、兴趣筛选竞赛',
      '根据学生个人情况推荐适合的竞赛',
      '展示竞赛难度、时间和能力要求',
    ],
    value: '减少信息检索成本，避免盲目参赛。',
    stage: '第二阶段',
    ready: true,
    icon: Compass,
  },
  {
    id: 'planning',
    path: '/app/planning',
    name: 'AI 竞赛规划',
    shortName: '竞赛规划',
    tagline: '把"想参赛"变成"可执行的日程"',
    description:
      '学生填写个人基本情况后，AI 分析其专业、年级、技能与竞赛经历，自动生成个性化参赛规划与阶段性备赛任务。',
    features: [
      '学生填写个人基本情况',
      'AI 分析专业、年级、技能和竞赛经历',
      '自动生成个性化参赛规划',
      '制定阶段性备赛任务',
    ],
    value: '让备赛有节奏，不再临时抱佛脚。',
    stage: '第二阶段',
    ready: true,
    icon: Sparkles,
  },
  {
    id: 'calendar',
    path: '/app/calendar',
    name: '竞赛日历',
    shortName: '竞赛日历',
    tagline: '报名、提交、比赛时间一屏掌握',
    description:
      '以日历视图呈现竞赛的报名、提交与比赛时间节点，并支持重要节点提醒，避免错过关键截止日期。',
    features: [
      '展示竞赛报名、提交和比赛时间',
      '支持日历视图',
      '提醒重要时间节点',
    ],
    value: '把关键节点变成可预期的提醒。',
    stage: '第二阶段',
    ready: true,
    icon: CalendarDays,
  },
  {
    id: 'profile',
    path: '/app/profile',
    name: '个人竞赛档案',
    shortName: '竞赛档案',
    tagline: '让每一次努力都有迹可循',
    description:
      '记录参加过的竞赛、成果与获奖情况，形成个人竞赛经历与能力成长档案，支撑简历、答辩与复盘。',
    features: [
      '记录参加过的竞赛',
      '记录竞赛成果和获奖情况',
      '展示个人竞赛经历',
      '形成个人能力成长档案',
    ],
    value: '把零散经历沉淀为可展示的成长证据。',
    stage: '第二阶段',
    ready: true,
    icon: Trophy,
  },
  {
    id: 'assistant',
    path: '/app/assistant',
    name: 'AI 备赛助手',
    shortName: '备赛助手',
    tagline: '备赛路上的随身顾问',
    description:
      '针对具体竞赛提供准备建议与学习规划，帮助整理备赛任务，并提供项目思路与资料整理辅助。',
    features: [
      '提供竞赛准备建议',
      '根据竞赛类型提供学习规划',
      '帮助整理备赛任务',
      '提供项目思路和资料整理辅助',
    ],
    value: '把经验型备赛变成有方法可依。',
    stage: '第二阶段',
    ready: true,
    icon: Bot,
  },
  {
    id: 'projects',
    path: '/app/projects',
    name: '竞赛项目管理',
    shortName: '项目管理',
    tagline: '团队、任务、文档、进度在一个空间',
    description:
      '为每个竞赛创建项目空间，管理团队成员与任务分工，记录项目进度，归档项目文档与阶段成果。',
    features: [
      '创建竞赛项目',
      '管理团队成员和任务',
      '记录项目进度',
      '管理项目文档和阶段成果',
    ],
    value: '让团队协作与阶段产出清晰可控。',
    stage: '第二阶段',
    ready: true,
    icon: FolderKanban,
  },
]

export function getModuleById(id: string): ModuleMeta | undefined {
  return MODULES.find((m) => m.id === id)
}
