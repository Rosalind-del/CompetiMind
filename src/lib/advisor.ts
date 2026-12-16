import { getCompetitionById } from '@/data/competitions'
import { diffDays, formatMonthDay } from '@/lib/date'
import { computePlanProgress } from '@/lib/planning'
import type {
  AdvisorSection,
  CompetitionPlan,
  ParsedNotice,
  StudentProfile,
} from '@/types'

/**
 * 备赛顾问规则引擎（模块 2.3 · 智能体 3）。
 *
 * 本阶段基于「学生画像 + 我的备赛计划 + 已解析通知 + 平台规则库」生成结构化分点建议，
 * 每条建议都标注参考依据；第四阶段由 AgentProvider 切换为真实大模型，页面无需改动。
 */

export interface AdvisorContext {
  profile: StudentProfile
  plans: CompetitionPlan[]
  notices: ParsedNotice[]
  today: string
}

export interface AdvisorAnswer {
  sections: AdvisorSection[]
  basis: string[]
}

export interface QuickQuestion {
  id: string
  label: string
  question: string
  hint: string
}

/** 「AI 竞赛选题推荐」专属快捷提问（v1.1 新增） */
export const TOPIC_QUESTION_ID = 'topics'

/** 快捷提问卡片（4–6 个） */
export const QUICK_QUESTIONS: QuickQuestion[] = [
  {
    id: 'focus',
    label: '拆解当前备赛重点',
    question: '请拆解我当前的备赛重点。',
    hint: '按计划进度与临近节点排序',
  },
  {
    id: 'week',
    label: '制定首周行动清单',
    question: '请为我制定首周行动清单。',
    hint: '结合每周可投入时间',
  },
  {
    id: 'defense',
    label: '答辩演示结构建议',
    question: '答辩演示应该怎么组织结构？',
    hint: '通用结构 + 评审关注点',
  },
  {
    id: 'compare',
    label: '对比已选竞赛难度与投入',
    question: '请对比我已选竞赛的难度与投入。',
    hint: '基于分类与重点赛事字段',
  },
  {
    id: 'materials',
    label: '提交材料自查提醒',
    question: '提交材料应该怎么自查？',
    hint: '基于已解析的通知',
  },
]

/** 「AI 竞赛选题推荐」专属提问（规则引擎与大模型均支持） */
export const TOPIC_QUESTION: QuickQuestion = {
  id: TOPIC_QUESTION_ID,
  label: 'AI 竞赛选题推荐',
  question:
    '请基于我的画像与备赛竞赛，推荐 3 个可落地的创新选题，并给出每个选题的可行性要点。',
  hint: '输出 3 个选题 + 可行性要点，可直接去项目管理新建项目',
}

/** 判断某个提问是否为「选题推荐」类提问（用于在回答底部附新建项目跳转） */
export function isTopicQuestion(question: string): boolean {
  return /选题|题目方向|主题方向|创意|头脑风暴|做什么项目/.test(question)
}

const PROFILE_BASIS = '依据：学生画像（本地保存）'
const PLAN_BASIS = '依据：我的备赛计划与分阶段规划（本地保存）'
const NOTICE_BASIS = '依据：已解析的竞赛通知（智能体 1 输出）'
const RULE_BASIS = '依据：平台规则库与重点赛事整理字段（仅供参考，非官方赛制要求）'

function profileLine(profile: StudentProfile): string {
  const major = profile.majorName ? `${profile.majorName}（${profile.major}）` : profile.major
  const skills = profile.skills.length > 0 ? profile.skills.slice(0, 4).join('、') : '未填写'
  return `画像：${major} · ${profile.grade} · 每周可投入 ${profile.weeklyHours} 小时 · 技能 ${skills}`
}

interface PlanView {
  plan: CompetitionPlan
  name: string
  category: string
  total: number
  done: number
  rate: number
  pending: CompetitionPlan['tasks']
}

function buildPlanViews(plans: CompetitionPlan[]): PlanView[] {
  return plans.map((plan) => {
    const competition = getCompetitionById(plan.competitionId)
    const progress = computePlanProgress(plan.tasks)
    return {
      plan,
      name: competition?.name ?? '未命名竞赛',
      category: competition?.category ?? '综合类',
      total: progress.total,
      done: progress.done,
      rate: progress.rate,
      pending: plan.tasks.filter((task) => task.status !== 'done'),
    }
  })
}

/** 拆解当前备赛重点 */
function answerFocus(context: AdvisorContext): AdvisorAnswer {
  const views = buildPlanViews(context.plans)
  const basis = [PROFILE_BASIS, PLAN_BASIS, RULE_BASIS]

  if (views.length === 0) {
    return {
      sections: [
        {
          title: '还没有可拆解的备赛计划',
          points: [
            '先在「智能竞赛推荐」挑选 1–2 项匹配度高的赛事加入备赛计划。',
            '再到「AI 竞赛规划」生成四阶段任务清单，顾问的建议会基于它展开。',
            '若只想快速体验，可加载脱敏虚构示例备赛计划。',
          ],
        },
      ],
      basis,
    }
  }

  const sections: AdvisorSection[] = [
    {
      title: '整体进度',
      points: views.map(
        (view) =>
          `${view.name}：已完成 ${view.done}/${view.total} 项（${view.rate}%），待推进 ${view.pending.length} 项。`,
      ),
    },
  ]

  // 临近节点：未来 14 天内未完成的任务
  const upcoming = views.flatMap((view) =>
    view.pending
      .map((task) => ({ task, name: view.name, diff: diffDays(context.today, task.dueDate) }))
      .filter((item) => item.diff >= 0 && item.diff <= 14),
  )
  upcoming.sort((a, b) => a.diff - b.diff)

  sections.push({
    title: '未来 14 天优先推进',
    points:
      upcoming.length > 0
        ? upcoming.slice(0, 5).map(
            (item) =>
              `${item.name} · ${item.task.title}（建议截止 ${formatMonthDay(item.task.dueDate)}，${item.diff === 0 ? '今天' : `还有 ${item.diff} 天`}）`,
          )
        : ['未来 14 天内没有到期的建议任务，可按阶段顺序推进当前未完成项。'],
  })

  // 薄弱环节：按阶段统计未完成数
  const stageNames: Record<string, string> = {
    prep: '前期准备与选题',
    core: '核心方案与实现',
    polish: '成果打磨与文档',
    defense: '答辩演练与提交检查',
  }
  const pendingByStage = new Map<string, number>()
  for (const view of views) {
    for (const task of view.pending) {
      pendingByStage.set(task.stage, (pendingByStage.get(task.stage) ?? 0) + 1)
    }
  }
  const weakest = [...pendingByStage.entries()].sort((a, b) => b[1] - a[1])[0]
  sections.push({
    title: '当前薄弱环节',
    points: weakest
      ? [
          `未完成任务最集中在「${stageNames[weakest[0]] ?? weakest[0]}」阶段，共 ${weakest[1]} 项，建议先集中清理。`,
          '每个阶段清理到 50% 以上再推进下一阶段，避免后期文档与答辩挤压。',
        ]
      : ['所有阶段任务均已完成，建议进入提交前的逐项核对。'],
  })

  sections.push({
    title: '时间投入提示',
    points: [
      profileLine(context.profile),
      `规划中设定的每周投入为 ${views.map((view) => `${view.name} ${view.plan.weeklyHours} 小时`).join('、')}；如与画像时间冲突，建议收缩范围或延后目标日期。`,
    ],
  })

  return { sections, basis }
}

/** 首周行动清单 */
function answerWeek(context: AdvisorContext): AdvisorAnswer {
  const views = buildPlanViews(context.plans)
  const basis = [PROFILE_BASIS, PLAN_BASIS]

  if (views.length === 0) {
    return {
      sections: [
        {
          title: '先建立计划，再谈首周清单',
          points: [
            '在「智能竞赛推荐」加入至少一项竞赛。',
            '在「AI 竞赛规划」生成四阶段任务清单。',
            '生成后回到这里，我会按你的每周可投入时间排出首周动作。',
          ],
        },
      ],
      basis,
    }
  }

  const hours = context.profile.weeklyHours
  const firstWeek = views
    .flatMap((view) =>
      view.pending.map((task) => ({ task, name: view.name })),
    )
    .sort((a, b) => (a.task.dueDate < b.task.dueDate ? -1 : 1))
    .slice(0, Math.max(3, Math.min(6, Math.round(hours / 2))))

  const sections: AdvisorSection[] = [
    {
      title: `首周建议动作（按每周 ${hours} 小时估算）`,
      points: firstWeek.map(
        (item, index) =>
          `${index + 1}. ${item.task.title}（${item.name}）— ${item.task.detail}`,
      ),
    },
    {
      title: '执行建议',
      points: [
        `把 ${hours} 小时拆成 2–3 个固定时段，避免碎片化。`,
        '每完成一项就在规划页勾选状态，日历节点会同步更新。',
        '首周结束做一次 15 分钟复盘：哪些动作被卡住，是否需要调整目标日期。',
      ],
    },
  ]

  return { sections, basis }
}

/** 答辩演示结构建议 */
function answerDefense(context: AdvisorContext): AdvisorAnswer {
  const latest = context.notices[0]
  const review = latest?.fields.find((field) => field.key === 'review')
  const basis = [RULE_BASIS]
  if (latest) basis.unshift(NOTICE_BASIS)

  const sections: AdvisorSection[] = [
    {
      title: '建议的演示结构（8–10 分钟）',
      points: [
        '1. 问题与背景（1 分钟）：一句话说明要解决什么、为什么值得做。',
        '2. 方案与实现（3 分钟）：展示核心方案与关键实现，避免堆砌细节。',
        '3. 结果与证据（2 分钟）：用数据、对比或演示说明效果。',
        '4. 创新点与应用价值（1.5 分钟）：说明与常见做法的差异和落地空间。',
        '5. 团队分工与过程（1 分钟）：谁做了什么，过程材料如何沉淀。',
        '6. 结论与展望（0.5 分钟）：一句话收尾，并预留提问时间。',
      ],
    },
  ]

  if (review?.found) {
    sections.push({
      title: `通知中的评审关注点（来自「${latest?.title}」）`,
      points: review.items.map((item) => `原文要求：${item}`),
    })
    sections.push({
      title: '对应准备',
      points: [
        '把评审关注点逐条映射到演示段落，确保每个关注点都有对应内容。',
        '在讲稿中用「我们如何做到 X」句式显式回应，避免评委自行推断。',
      ],
    })
  } else {
    sections.push({
      title: '评审关注点尚未获取',
      points: [
        '当前没有已解析通知中的评审关注点，建议先在「文档解析」智能体粘贴通知原文。',
        '解析后回到这里，我会把评审关注点逐条映射到演示结构。',
      ],
    })
  }

  sections.push({
    title: '演练提醒',
    points: [
      '至少完成两次模拟答辩，第二次重点练习时间控制与提问应对。',
      '演示材料与作品说明书保持一致，避免口径冲突。',
    ],
  })

  return { sections, basis }
}

/** 对比已选竞赛难度与投入 */
function answerCompare(context: AdvisorContext): AdvisorAnswer {
  const basis = [PLAN_BASIS, RULE_BASIS]
  if (context.plans.length === 0) {
    return {
      sections: [
        {
          title: '还没有可对比的竞赛',
          points: [
            '在「智能竞赛推荐」加入至少两项竞赛后即可对比。',
            '平台不录入难度、获奖率等未核实字段，对比维度为：分类、任务量、每周投入与重点赛事整理字段。',
          ],
        },
      ],
      basis,
    }
  }

  const views = buildPlanViews(context.plans)
  const sections: AdvisorSection[] = [
    {
      title: '已选竞赛概览',
      points: views.map((view) => {
        const competition = getCompetitionById(view.plan.competitionId)
        const featured = competition?.featured
        return featured
          ? `${view.name}（${view.category} · 重点赛事）：任务 ${view.total} 项，已完成 ${view.done} 项；规划每周投入 ${view.plan.weeklyHours} 小时，平台建议区间 ${featured.weeklyHours[0]}–${featured.weeklyHours[1]} 小时；常见组队形态：${featured.teamShape}。`
          : `${view.name}（${view.category}）：任务 ${view.total} 项，已完成 ${view.done} 项；规划每周投入 ${view.plan.weeklyHours} 小时；该赛事未做深度补强，无平台建议投入区间。`
      }),
    },
    {
      title: '投入与节奏对比',
      points: views.map(
        (view) =>
          `${view.name}：完成率 ${view.rate}%，待推进 ${view.pending.length} 项，目标完成日期 ${view.plan.targetDate}（用户自定义，非官方时间）。`,
      ),
    },
    {
      title: '选择建议',
      points: [
        '若两项竞赛的每周投入之和超过画像可投入时间，建议先集中推进完成率更高或目标日期更近的一项。',
        '跨分类同时备赛时，优先保证「核心方案与实现」阶段不重叠，避免两线作战。',
        '以上难度与投入为平台整理的通用参考，实际赛制以官方章程为准。',
      ],
    },
  ]

  return { sections, basis }
}

/** 提交材料自查提醒 */
function answerMaterials(context: AdvisorContext): AdvisorAnswer {
  const latest = context.notices[0]
  if (!latest) {
    return {
      sections: [
        {
          title: '还没有已解析的通知',
          points: [
            '先在「文档解析」智能体粘贴竞赛通知原文或上传 .txt / .md 文件。',
            '也可以一键加载脱敏虚构示例通知体验流程。',
            '解析后可在此获得材料清单与自查提醒。',
          ],
        },
      ],
      basis: [RULE_BASIS],
    }
  }

  const materials = latest.fields.find((field) => field.key === 'materials')
  const notes = latest.fields.find((field) => field.key === 'notes')
  const deadline = latest.fields.find((field) => field.key === 'deadline')

  const sections: AdvisorSection[] = [
    {
      title: `通知中的提交材料（来自「${latest.title}」）`,
      points: materials?.found
        ? materials.items.map((item, index) => `${index + 1}. ${item}`)
        : ['该通知未明确提及提交材料清单，请以官方公告为准或人工核实。'],
    },
    {
      title: '自查建议',
      points: [
        '把材料清单逐项建成待办，标注格式、命名与签章要求。',
        '在「作品评估」智能体运行合规检查，可自动比对作品说明书是否覆盖这些材料。',
        '预留至少 2 天的提交缓冲，避免卡在最后一刻。',
      ],
    },
  ]

  if (deadline?.found) {
    sections.push({
      title: '通知中的时间要求（原文摘录）',
      points: deadline.items,
    })
  }
  if (notes?.found) {
    sections.push({
      title: '通知中的特别注意事项（原文摘录）',
      points: notes.items,
    })
  }

  sections.push({
    title: '提醒',
    points: [
      '以上均为通知原文抽取结果，平台不推测官方时间与要求，请以主办方公告为准。',
      '本工具为辅助核查，不代表官方评审结论。',
    ],
  })

  return { sections, basis: [NOTICE_BASIS, RULE_BASIS] }
}

/**
 * v1.1：AI 竞赛选题推荐（规则引擎实现）。
 *
 * 基于「学生画像 + 备赛竞赛 + 已解析通知」输出 3 个可落地的创新选题与可行性要点。
 * 严格约束：不编造主办方赛制细节、官方时间与获奖数据；选题方向为平台整理的通用建议。
 */
function answerTopics(context: AdvisorContext): AdvisorAnswer {
  const basis = [PROFILE_BASIS, PLAN_BASIS, RULE_BASIS]
  const latest = context.notices[0]
  if (latest) basis.unshift(NOTICE_BASIS)

  const views = buildPlanViews(context.plans)
  const profile = context.profile
  const skills = profile.skills.length > 0 ? profile.skills : []
  const interests = profile.interests.length > 0 ? profile.interests : []
  const hours = profile.weeklyHours

  const primary = views[0]
  const competitionName = primary?.name ?? '你正在备赛的竞赛'
  const category = primary?.category ?? '综合类'
  const featured = primary
    ? getCompetitionById(primary.plan.competitionId)?.featured
    : undefined

  const theme = latest?.fields.find((field) => field.key === 'theme')
  const workForm = latest?.fields.find((field) => field.key === 'workForm')

  // 三个选题方向：痛点驱动 / 技术驱动 / 场景驱动，分别绑定不同依据
  const skillA = skills[0] ?? '你已掌握的技能'
  const skillB = skills[1] ?? skills[0] ?? '可快速补齐的技术'
  const interestA = interests[0] ?? '你关注的领域'
  const interestB = interests[1] ?? interests[0] ?? '身边真实场景'

  const sections: AdvisorSection[] = [
    {
      title: `选题一 · 面向真实痛点的「${interestA}」改进方案`,
      points: [
        `方向：围绕「${interestA}」里一个可验证的具体痛点做改进，交付形态对齐${competitionName}（${category}）的作品要求。`,
        `为什么适合你：${profileLine(profile)}，痛点调研成本低、故事线清晰，评委容易在 1 分钟内听懂价值。`,
        `可行性要点：① 先做 10–20 个样本的现状调研（问卷 / 访谈 / 公开数据），把痛点量化；② 用 ${skillA} 做出最小可用版本；③ 预留 2 周做效果对比与文档整理。`,
        `风险提示：痛点要「小而真」，避免做成大而全的平台型题目。`,
      ],
    },
    {
      title: `选题二 · 以「${skillB}」为核心的技术型创新`,
      points: [
        `方向：用 ${skillB} 解决${category}场景下的一个具体任务，把技术深度作为主要亮点。`,
        featured
          ? `为什么适合你：该赛事常见组队形态为「${featured.teamShape}」，核心技能标签包含 ${featured.skills.slice(0, 4).join('、')}，与你的技能画像重合度高。`
          : `为什么适合你：技术型选题对实现深度要求高，与你「${profile.grade} · 每周 ${hours} 小时」的投入节奏匹配。`,
        `可行性要点：① 明确技术选型与基线对比方案（至少一个可复现的对照）；② 把「比基线好多少」用数据写进作品说明书；③ 代码与文档同步沉淀，方便答辩演示。`,
        `风险提示：技术越新越容易做不完整，优先保证核心链路可演示。`,
      ],
    },
    {
      title: `选题三 · 结合「${interestB}」的跨学科应用`,
      points: [
        `方向：把「${interestB}」与「${interestA}」交叉，做一个跨学科的应用型作品，突出差异化。`,
        theme?.found
          ? `为什么适合你：已解析通知「${latest?.title}」提到主题方向——${theme.items.slice(0, 2).join('；')}，可在此范围内找交叉点。`
          : '为什么适合你：交叉选题在同类作品中辨识度高，容易讲出「与常见做法的差异」。',
        workForm?.found
          ? `可行性要点：① 作品形式对齐通知要求——${workForm.items[0]}；② 交叉点要落到一个可演示的功能，不要只停留在概念；③ 提前确认团队是否覆盖两边的专业能力。`
          : '可行性要点：① 交叉点要落到一个可演示的功能，不要只停留在概念；② 提前确认团队是否覆盖两边的专业能力；③ 用一张图讲清两边如何衔接。',
        `风险提示：跨学科容易两头不深，建议以一边为主、另一边为辅。`,
      ],
    },
    {
      title: '落地建议',
      points: [
        '三个选题各用 15 分钟做「问题—方案—证据—风险」四句话自检，选自己能在目标日期前做完的一个。',
        '选定后到「竞赛项目管理」新建项目，把选题一句话简介、成员分工与阶段成果挂上去。',
        '以上选题方向为平台整理的通用建议，实际赛制与评审要求以主办方官方章程为准。',
      ],
    },
  ]

  return { sections, basis }
}

/** 自由提问：按关键词路由到最接近的主题，未命中时给出通用建议 */
export function askAdvisor(question: string, context: AdvisorContext): AdvisorAnswer {
  const q = question.trim()

  if (isTopicQuestion(q)) return answerTopics(context)
  if (/答辩|演示|展示|讲稿|PPT/i.test(q)) return answerDefense(context)
  if (/首周|第一周|本周|这周|行动清单|周计划/.test(q)) return answerWeek(context)
  if (/对比|比较|难度|投入|哪项|哪个竞赛/.test(q)) return answerCompare(context)
  if (/材料|提交|清单|自查|报名表/.test(q)) return answerMaterials(context)
  if (/重点|拆解|优先|进度|阶段|现在该/.test(q)) return answerFocus(context)

  // 兜底：给出当前重点 + 下一步动作
  const focus = answerFocus(context)
  const sections: AdvisorSection[] = [
    {
      title: '针对你的问题',
      points: [
        `你的问题：「${q}」。平台规则库暂无专门主题，以下基于你的画像与计划给出通用建议。`,
        '如需更具体的建议，可尝试问：AI 竞赛选题推荐、当前备赛重点、首周行动清单、答辩演示结构、竞赛难度投入对比、提交材料自查。',
      ],
    },
    ...focus.sections.slice(0, 2),
  ]

  return { sections, basis: focus.basis }
}

