import { aiGeneratePlan, getBackendStatus, isLlmReady } from '@/lib/api'
import { CATEGORY_DEFAULT_SKILLS } from '@/data/options'
import { addDays, diffDays } from '@/lib/date'
import { degradeNote, errorReason, LLM_NOT_CONFIGURED_NOTE } from '@/lib/llmStatus'
import type {
  Competition,
  CompetitionCategory,
  FoundationLevel,
  PlanStageKey,
  PlanStageMeta,
  PlanTask,
  StudentProfile,
} from '@/types'

/**
 * 备赛规划规则引擎（模块 2.2，第四阶段升级为双引擎）。
 *
 * 设计目标：可解释、零臆造。
 * - 四个阶段固定：前期准备与选题 → 核心方案与实现 → 成果打磨与文档 → 答辩演练与提交检查；
 * - 任务内容由「竞赛分类 + 15 项重点赛事要点 + 学生画像 + 用户输入」规则拼装，每条都写明依据；
 * - 所有日期都从「用户自定义目标完成日期」倒推，是建议截止日期，
 *   平台不录入、不推测任何主办方官方报名或比赛时间；
 * - 第四阶段：后端在线且已配置 LLM_API_KEY 时优先调用 /api/ai/generate-plan，
 *   失败/超时/未配置时自动无缝降级回本规则引擎（generateStagePlan 默认双引擎）。
 */

export const PLAN_STAGES: PlanStageMeta[] = [
  {
    key: 'prep',
    name: '前期准备与选题',
    summary: '读懂规则、组队、选题、补短板',
    weight: 0.2,
  },
  {
    key: 'core',
    name: '核心方案与实现',
    summary: '把方案做出来，跑通主流程',
    weight: 0.4,
  },
  {
    key: 'polish',
    name: '成果打磨与文档',
    summary: '整理成果、撰写并修改文档',
    weight: 0.25,
  },
  {
    key: 'defense',
    name: '答辩演练与提交检查',
    summary: '演练展示、逐项核对提交要求',
    weight: 0.15,
  },
]

export const FOUNDATION_LEVELS: {
  value: FoundationLevel
  label: string
  hint: string
}[] = [
  { value: 'zero', label: '零基础', hint: '第一次接触这类竞赛' },
  { value: 'basic', label: '有基础', hint: '学过相关课程，做过小型练习' },
  { value: 'experienced', label: '有参赛经验', hint: '参加过往届同类赛事' },
]

export const PLAN_DISCLAIMER =
  '规划由大模型或平台规则引擎生成（未配置大模型密钥时自动使用规则引擎），任务内容为平台整理的通用备赛建议，仅供参考；所有日期均从你设置的目标完成日期倒推，不是主办方官方报名或比赛时间。'

/** 阶段时间窗（从今天到目标日期按权重切分） */
export interface StageWindow {
  key: PlanStageKey
  start: string
  end: string
}

export function computeStageWindows(today: string, targetDate: string): StageWindow[] {
  // 目标日期过近时，至少保证每个阶段有 1 天
  const span = Math.max(diffDays(today, targetDate), PLAN_STAGES.length)
  let offset = 0

  return PLAN_STAGES.map((stage, index) => {
    const isLast = index === PLAN_STAGES.length - 1
    const days = Math.max(1, Math.round(span * stage.weight))
    const start = addDays(today, offset)
    const end = isLast
      ? addDays(today, span)
      : addDays(today, Math.min(offset + days, span))
    offset = Math.min(offset + days, span)
    return { key: stage.key, start, end }
  })
}

/** 各分类的「核心实现」任务（平台整理的通用建议） */
const CATEGORY_BUILD: Record<
  CompetitionCategory,
  { title: string; detail: string }
> = {
  综合类: {
    title: '推进主体工作并形成阶段产出',
    detail: '按方案推进调研、实践或创作，同步记录过程材料，便于后续写文档。',
  },
  计算机类: {
    title: '完成核心编码并跑通主流程',
    detail: '先做出最小可用版本，再逐步完善功能、稳定性与性能。',
  },
  电子信息类: {
    title: '完成电路/系统设计与联调',
    detail: '分模块验证硬件与程序，记录调试数据与问题清单。',
  },
  机器人类: {
    title: '完成机械结构与控制程序联调',
    detail: '先保证基本动作稳定，再优化精度、速度与可靠性。',
  },
  理学类: {
    title: '完成建模、推导或实验验证',
    detail: '记录假设、参数与实验数据，确保结论可复现。',
  },
  其他工学类: {
    title: '完成设计计算与样机/模型验证',
    detail: '保留设计图纸、计算过程与测试记录。',
  },
  经管类: {
    title: '完成数据分析与方案论证',
    detail: '整理数据来源、指标口径与结论依据，避免结论无支撑。',
  },
  艺术类: {
    title: '完成作品创作与多轮迭代',
    detail: '按主题要求迭代，保留草图与过程稿，便于说明创作思路。',
  },
  语言类: {
    title: '完成素材积累与作品打磨',
    detail: '围绕主题积累素材，反复演练表达与成稿。',
  },
  医学类: {
    title: '完成技能训练与病例/实验整理',
    detail: '按操作规范反复练习，整理关键步骤与依据。',
  },
  农学类: {
    title: '完成实验或调查方案实施与记录',
    detail: '记录处理方法、观测数据与阶段性结论。',
  },
  职业技能类: {
    title: '完成技能模块训练与综合演练',
    detail: '按任务要求分模块训练，再做综合演练。',
  },
}

/** 各分类常见的成果文档形态（平台整理，通用建议） */
const CATEGORY_DOCUMENT: Record<CompetitionCategory, string> = {
  综合类: '成果报告或总结材料',
  计算机类: '设计说明与测试报告',
  电子信息类: '设计报告与测试记录',
  机器人类: '设计说明与调试记录',
  理学类: '研究报告或论文',
  其他工学类: '设计说明书与计算书',
  经管类: '商业计划书或分析报告',
  艺术类: '作品说明与创作阐述',
  语言类: '讲稿或书面作品',
  医学类: '病例或实验报告',
  农学类: '实验或调查报告',
  职业技能类: '任务报告或操作说明',
}

/** 赛事对技能的要求：重点赛事用深度字段，其余用分类默认值 */
function requiredSkills(competition: Competition): string[] {
  return competition.featured?.skills ?? CATEGORY_DEFAULT_SKILLS[competition.category]
}

export interface PlanGenerationInput {
  competition: Competition
  profile: StudentProfile
  /** 用户自定义目标完成日期（YYYY-MM-DD） */
  targetDate: string
  weeklyHours: number
  level: FoundationLevel
  /** 生成基准日（通常为今天） */
  today: string
}

interface Draft {
  stage: PlanStageKey
  title: string
  detail: string
}

/** 规则拼装任务草稿（不含日期） */
function buildDrafts(input: PlanGenerationInput): Draft[] {
  const { competition, profile, weeklyHours, level, targetDate } = input
  const featured = competition.featured
  const skills = requiredSkills(competition)
  const gaps = skills.filter((skill) => !profile.skills.includes(skill))
  const drafts: Draft[] = []

  // ── 阶段一：前期准备与选题 ──
  drafts.push({
    stage: 'prep',
    title: '研读赛事官方章程与当年公告',
    detail:
      '以主办方官网公告为准，核实参赛资格、赛制与材料要求；平台不提供、也不推测官方时间。',
  })
  drafts.push({
    stage: 'prep',
    title: '确认团队与分工',
    detail: featured
      ? `常见组队形态：${featured.teamShape}。明确负责人与协作方式。`
      : '按赛事常见组队形态确定角色分工，明确负责人与协作方式。',
  })
  drafts.push({
    stage: 'prep',
    title: '确定选题方向并评估可行性',
    detail: `围绕「${competition.name}」所属分类（${competition.category}）列出 2–3 个候选选题，评估数据、时间与能力可行性。`,
  })
  if (featured) {
    for (const point of featured.prepPoints.slice(0, 2)) {
      drafts.push({
        stage: 'prep',
        title: `备赛要点：${point}`,
        detail:
          '来自平台整理的重点赛事备赛要点，仅供参考，实际以官方章程为准。',
      })
    }
  }
  if (level === 'zero') {
    drafts.push({
      stage: 'prep',
      title: '建立基础知识清单并集中补齐',
      detail: '零基础起步：先用 1–2 周梳理必备概念与工具，再进入核心实现阶段。',
    })
  }
  if (level === 'experienced') {
    drafts.push({
      stage: 'prep',
      title: '复盘往届经验并确定提升点',
      detail: '有参赛经验：梳理上次暴露的问题，明确本次要重点改进的环节。',
    })
  }
  if (gaps.length > 0) {
    drafts.push({
      stage: 'prep',
      title: `补齐核心技能：${gaps.slice(0, 3).join('、')}`,
      detail: featured
        ? '依据重点赛事核心技能标签与当前画像的差距生成，仅供参考。'
        : '依据分类默认技能（估算）与当前画像的差距生成，仅供参考。',
    })
  }

  // ── 阶段二：核心方案与实现 ──
  drafts.push({
    stage: 'core',
    title: '制定总体方案与里程碑',
    detail: `把目标拆成可验收的子任务，按每周 ${weeklyHours} 小时排入周计划。`,
  })
  drafts.push({ stage: 'core', ...CATEGORY_BUILD[competition.category] })
  if (featured && weeklyHours < featured.weeklyHours[0]) {
    drafts.push({
      stage: 'core',
      title: '评估时间投入不足的风险',
      detail: `重点赛事建议每周 ${featured.weeklyHours[0]}–${featured.weeklyHours[1]} 小时，当前设定为 ${weeklyHours} 小时；可考虑收缩范围或延后目标日期。`,
    })
  }
  drafts.push({
    stage: 'core',
    title: '中期自查与方案调整',
    detail: '对照赛事评审关注点检查进展，必要时收缩范围、调整选题或补充资源。',
  })

  // ── 阶段三：成果打磨与文档 ──
  drafts.push({
    stage: 'polish',
    title: '整理阶段成果与过程材料',
    detail: '汇总数据、图表、代码或作品素材，形成可写入文档的素材库。',
  })
  drafts.push({
    stage: 'polish',
    title: `撰写${CATEGORY_DOCUMENT[competition.category]}初稿`,
    detail: '先完成结构完整的一稿，再逐轮打磨表达与论证。',
  })
  drafts.push({
    stage: 'polish',
    title: '交叉评审并完成一轮修改',
    detail: '请队友或指导老师审阅，按反馈修改并记录修改点。',
  })
  drafts.push({
    stage: 'polish',
    title: '格式与合规自查',
    detail:
      '对照官方公告的格式、字数与材料要求逐项核对；平台不代为核实官方要求。',
  })

  // ── 阶段四：答辩演练与提交检查 ──
  drafts.push({
    stage: 'defense',
    title: '制作答辩或展示材料',
    detail: '提炼核心结论与亮点，准备讲稿与演示脚本。',
  })
  drafts.push({
    stage: 'defense',
    title: '完成至少两次模拟答辩',
    detail: '按正式流程演练并记录问题，逐次改进表达与时间控制。',
  })
  drafts.push({
    stage: 'defense',
    title: '提交清单逐项核对',
    detail: '按官方公告要求列出材料清单并逐项打勾，预留缓冲时间。',
  })
  drafts.push({
    stage: 'defense',
    title: '完成最终提交并本地留档',
    detail: `目标完成日期 ${targetDate} 为用户自定义目标，不是官方报名或比赛时间。`,
  })

  return drafts
}

/** 把草稿按阶段时间窗均匀分配建议截止日期 */
function assignDueDates(
  drafts: Draft[],
  windows: StageWindow[],
  today: string,
): PlanTaskDraft[] {
  return drafts.map((draft) => {
    const window = windows.find((w) => w.key === draft.stage)
    const siblings = drafts.filter((d) => d.stage === draft.stage)
    const index = siblings.indexOf(draft)
    const start = window?.start ?? today
    const end = window?.end ?? today
    const span = Math.max(diffDays(start, end), 0)
    const offset = Math.round(((index + 1) / siblings.length) * span)
    return { ...draft, dueDate: addDays(start, offset) }
  })
}

/** 生成器产出的任务草稿（尚未分配 id 与状态） */
export type PlanTaskDraft = Draft & { dueDate: string }

/**
 * 规划生成器统一接口。
 * 第四阶段接入大模型时，实现同一签名的生成器即可无缝替换规则引擎，
 * 页面与存储层无需改动。
 */
export type PlanGenerator = (
  input: PlanGenerationInput,
) => PlanTaskDraft[] | Promise<PlanTaskDraft[]>

/** 默认生成器：规则引擎（同步、可解释、零臆造） */
export const ruleBasedPlanGenerator: PlanGenerator = (input) =>
  assignDueDates(
    buildDrafts(input),
    computeStageWindows(input.today, input.targetDate),
    input.today,
  )

/** 第四阶段：大模型生成器（后端已对阶段与建议日期做校验，日期一律夹在目标日期推算的时间窗内） */
export const llmPlanGenerator: PlanGenerator = async (input) => {
  const { competition, profile } = input
  const result = await aiGeneratePlan({
    competition: {
      name: competition.name,
      category: competition.category,
      disciplines: competition.disciplines,
      featured: competition.featured
        ? {
            group: competition.featured.group,
            teamShape: competition.featured.teamShape,
            prepPoints: competition.featured.prepPoints,
            skills: competition.featured.skills,
            weeklyHours: competition.featured.weeklyHours,
          }
        : undefined,
    },
    profile: {
      majorName: profile.majorName,
      major: profile.major,
      grade: profile.grade,
      skills: profile.skills,
      interests: profile.interests,
      weeklyHours: profile.weeklyHours,
    },
    targetDate: input.targetDate,
    weeklyHours: input.weeklyHours,
    level: input.level,
    today: input.today,
  })

  return result.tasks.map((task) => ({
    stage: task.stage,
    title: task.title,
    detail: task.detail,
    dueDate: task.dueDate,
  }))
}

export function createTaskId(): string {
  return `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** 生成结果元信息：实际使用的引擎与降级提示 */
export interface PlanGenerationMeta {
  generator: 'rule' | 'llm'
  /** 降级或截断提示（页面温和展示） */
  note?: string
}

function toTasks(drafts: PlanTaskDraft[], generator: 'rule' | 'llm'): PlanTask[] {
  return drafts.map((draft) => ({
    ...draft,
    id: createTaskId(),
    status: 'todo' as const,
    source: generator === 'llm' ? ('llm' as const) : ('rule' as const),
  }))
}

/**
 * 生成阶段性备赛规划（统一入口，第四阶段默认双引擎）。
 *
 * - 不传 generator：后端在线且已配置 LLM_API_KEY 时优先调用大模型；
 *   未配置 / 离线 / 请求失败或超时则自动无缝降级回规则引擎，并通过 onMeta 给出温和提示；
 * - 显式传入 generator：直接使用该生成器（如加载脱敏示例时固定使用规则引擎）。
 */
export async function generateStagePlan(
  input: PlanGenerationInput,
  generator?: PlanGenerator,
  onMeta?: (meta: PlanGenerationMeta) => void,
): Promise<PlanTask[]> {
  if (generator) {
    const drafts = await generator(input)
    onMeta?.({ generator: 'rule' })
    return toTasks(drafts, 'rule')
  }

  if (isLlmReady()) {
    try {
      const drafts = await llmPlanGenerator(input)
      onMeta?.({ generator: 'llm' })
      return toTasks(drafts, 'llm')
    } catch (error) {
      onMeta?.({ generator: 'rule', note: degradeNote(errorReason(error)) })
      return toTasks(await ruleBasedPlanGenerator(input), 'rule')
    }
  }

  const note =
    getBackendStatus() === 'online' ? LLM_NOT_CONFIGURED_NOTE : undefined
  onMeta?.({ generator: 'rule', note })
  return toTasks(await ruleBasedPlanGenerator(input), 'rule')
}

export interface StageProgress {
  key: PlanStageKey
  name: string
  total: number
  done: number
  /** 0–100 */
  rate: number
}

export interface PlanProgress {
  total: number
  done: number
  doing: number
  /** 0–100 */
  rate: number
  stages: StageProgress[]
}

export function computePlanProgress(tasks: PlanTask[]): PlanProgress {
  const total = tasks.length
  const done = tasks.filter((t) => t.status === 'done').length
  const doing = tasks.filter((t) => t.status === 'doing').length

  const stages = PLAN_STAGES.map((stage) => {
    const list = tasks.filter((t) => t.stage === stage.key)
    const stageDone = list.filter((t) => t.status === 'done').length
    return {
      key: stage.key,
      name: stage.name,
      total: list.length,
      done: stageDone,
      rate: list.length === 0 ? 0 : Math.round((stageDone / list.length) * 100),
    }
  })

  return {
    total,
    done,
    doing,
    rate: total === 0 ? 0 : Math.round((done / total) * 100),
    stages,
  }
}
