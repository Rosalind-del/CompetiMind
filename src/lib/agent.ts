import {
  aiAskAdvisor,
  aiCheckCompliance,
  aiParseNotice,
  getBackendStatus,
  getLlmModel,
  isLlmReady,
} from '@/lib/api'
import { askAdvisor, type AdvisorContext } from '@/lib/advisor'
import { runComplianceCheck } from '@/lib/compliance'
import { getCompetitionById } from '@/data/competitions'
import { degradeNote, errorReason, LLM_NOT_CONFIGURED_NOTE } from '@/lib/llmStatus'
import { parseNoticeText } from '@/lib/noticeParser'
import { computePlanProgress } from '@/lib/planning'
import type {
  AdvisorSection,
  AgentStep,
  ComplianceReport,
  ParsedNotice,
} from '@/types'

/**
 * 智能体统一接口（模块 2.3，第四阶段升级为双引擎）。
 *
 * 设计目标：页面只依赖 AgentProvider 这一异步接口，不依赖任何具体实现。
 * - 本地实现为「可解释的本地规则解析引擎」（ruleBasedAgentProvider）；
 * - 第四阶段新增大模型实现：后端在线且已配置 LLM_API_KEY 时优先调用 /api/ai/*；
 * - 后端离线、未配置密钥、大模型请求失败或超时时，**自动无缝降级**回规则引擎，
 *   并通过 fallbackNote 给出温和提示，保证演示永不崩溃；
 * - 所有方法都是异步的，便于走网络调用。
 */

export interface ParseNoticeInput {
  text: string
  /** 是否为内置脱敏虚构示例 */
  isSample?: boolean
}

export interface CheckComplianceInput {
  notice: ParsedNotice
  workText: string
  workTitle: string
  isSample?: boolean
}

export interface AskAdvisorInput {
  question: string
  context: AdvisorContext
}

/** 顾问回答（第四阶段补充 generator 与降级提示） */
export interface AdvisorAnswer {
  sections: AdvisorSection[]
  basis: string[]
  generator: 'rule' | 'llm'
  fallbackNote?: string
}

/** 智能体执行轨迹回调：每完成一步调用一次 */
export type AgentStepHandler = (step: AgentStep, index: number, total: number) => void

export interface AgentProvider {
  /** 提供商标识：rule = 本地规则引擎；llm = 大模型；hybrid = 双引擎自动选择 */
  id: 'rule' | 'llm' | 'hybrid'
  /** 页面展示用名称 */
  label: string
  parseNotice(input: ParseNoticeInput, onStep?: AgentStepHandler): Promise<ParsedNotice>
  checkCompliance(
    input: CheckComplianceInput,
    onStep?: AgentStepHandler,
  ): Promise<ComplianceReport>
  askAdvisor(input: AskAdvisorInput): Promise<AdvisorAnswer>
}

/** 智能体 1：文档解析的分步轨迹 */
export const PARSE_STEPS = [
  '读取全文',
  '提取基础信息',
  '识别时间与对象',
  '抽取作品与提交要求',
  '核验原文出处',
] as const

/** 智能体 2：作品评估的分步轨迹 */
export const CHECK_STEPS = [
  '读取竞赛要求基准',
  '读取作品说明书',
  '逐项对照竞赛要求',
  '生成诊断报告',
] as const

/** 未配置密钥时的配置提示（展示在结果卡片上） */
export { LLM_NOT_CONFIGURED_NOTE, degradeNote }

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** 逐步回调（同步执行时也保持轨迹可展示） */
function emit(
  steps: readonly string[],
  onStep: AgentStepHandler | undefined,
  details: string[],
): void {
  if (!onStep) return
  steps.forEach((label, index) => {
    onStep({ key: `step-${index + 1}`, label, detail: details[index] ?? '' }, index, steps.length)
  })
}

/* ------------------------------------------------------------------ */
/* 规则引擎（可解释、零臆造、离线可用）                                */
/* ------------------------------------------------------------------ */

export const ruleBasedAgentProvider: AgentProvider = {
  id: 'rule',
  label: '本地规则解析引擎',

  async parseNotice(input, onStep) {
    const output = parseNoticeText(input.text)
    const fieldOf = (key: string) => output.fields.find((f) => f.key === key)
    const found = (key: string) => (fieldOf(key)?.found ? '已提取' : '原文未提及')

    emit(PARSE_STEPS, onStep, [
      `共读取 ${output.paragraphs.length} 个段落、${input.text.length} 字`,
      `比赛名称：${fieldOf('name')?.found ? output.title : '未识别'}`,
      `截止时间：${found('deadline')}；参赛对象与组队规则：${found('audience')}`,
      `作品形式：${found('workForm')}；提交材料：${found('materials')}；评审关注点：${found('review')}`,
      `已为每项提取结果记录原文段落序号，可展开定位`,
    ])

    return {
      id: createId('notice'),
      title: output.title,
      sourceText: input.text,
      paragraphs: output.paragraphs,
      fields: output.fields,
      createdAt: new Date().toISOString(),
      isSample: input.isSample ?? false,
      generator: 'rule',
    }
  },

  async checkCompliance(input, onStep) {
    const result = runComplianceCheck({
      notice: input.notice,
      workText: input.workText,
      workTitle: input.workTitle,
    })

    emit(CHECK_STEPS, onStep, [
      `基准通知：「${input.notice.title}」，共 ${input.notice.fields.filter((f) => f.found).length} 个字段有原文依据`,
      `作品说明书：${input.workText.length} 字`,
      `共生成 ${result.items.length} 条检查项；通知未提及而跳过 ${result.skipped.length} 个维度`,
      `符合 ${result.summary.pass} 项 / 部分符合 ${result.summary.partial} 项 / 缺失 ${result.summary.missing} 项`,
    ])

    return {
      id: createId('check'),
      noticeId: input.notice.id,
      noticeTitle: input.notice.title,
      workTitle: input.workTitle,
      workText: input.workText,
      items: result.items,
      skipped: result.skipped,
      summary: result.summary,
      createdAt: new Date().toISOString(),
      isSample: input.isSample ?? false,
      generator: 'rule',
    }
  },

  async askAdvisor(input) {
    const answer = askAdvisor(input.question, input.context)
    return { sections: answer.sections, basis: answer.basis, generator: 'rule' }
  },
}

/* ------------------------------------------------------------------ */
/* 双引擎：大模型优先，失败自动降级                                    */
/* ------------------------------------------------------------------ */

/** 未配置密钥时是否需要给出 .env 配置提示（后端在线但未配置） */
function notConfiguredNote(): string | undefined {
  return getBackendStatus() === 'online' && !isLlmReady()
    ? LLM_NOT_CONFIGURED_NOTE
    : undefined
}

function buildAdvisorPayload(context: AdvisorContext): unknown {
  return {
    today: context.today,
    profile: {
      majorName: context.profile.majorName,
      major: context.profile.major,
      grade: context.profile.grade,
      skills: context.profile.skills.slice(0, 12),
      interests: context.profile.interests.slice(0, 12),
      weeklyHours: context.profile.weeklyHours,
    },
    plans: context.plans.slice(0, 6).map((plan) => {
      const competition = getCompetitionById(plan.competitionId)
      const progress = computePlanProgress(plan.tasks)
      return {
        competitionName: competition?.name ?? '未命名竞赛',
        category: competition?.category ?? '综合类',
        targetDate: plan.targetDate,
        weeklyHours: plan.weeklyHours,
        level: plan.level,
        total: progress.total,
        done: progress.done,
        rate: progress.rate,
        pendingTasks: plan.tasks
          .filter((task) => task.status !== 'done')
          .slice(0, 8)
          .map((task) => `${task.title}（建议截止 ${task.dueDate}）`),
      }
    }),
    notices: context.notices.slice(0, 3).map((notice) => ({
      title: notice.title,
      isSample: notice.isSample,
      fields: notice.fields
        .filter((field) => field.found)
        .map((field) => ({ label: field.label, items: field.items.slice(0, 6) })),
    })),
    constraints: [
      '严禁编造主办方官方报名时间、比赛时间、赛制细节或获奖数据',
      '所有日期均为用户自定义或规划建议日期，非官方时间',
    ],
  }
}

export const hybridAgentProvider: AgentProvider = {
  id: 'hybrid',
  label: '双引擎（大模型优先 · 规则引擎保底）',

  async parseNotice(input, onStep) {
    if (isLlmReady()) {
      try {
        const result = await aiParseNotice(input.text, input.isSample ?? false)
        const model = result.model || getLlmModel() || '大模型'
        const foundCount = result.fields.filter((field) => field.found).length

        emit(PARSE_STEPS, onStep, [
          `大模型（${model}）读取 ${result.paragraphs.length} 个段落、${input.text.length} 字`,
          `比赛名称：${result.title}`,
          `共提取 ${foundCount}/${result.fields.length} 个字段`,
          `每条结果均附原文逐字摘录与段落序号`,
          `后端已完成防幻觉二次校验：摘录与段落编号均回查原文，校验不通过的内容已丢弃`,
        ])

        return {
          id: createId('notice'),
          title: result.title,
          sourceText: input.text,
          paragraphs: result.paragraphs.length > 0 ? result.paragraphs : parseNoticeText(input.text).paragraphs,
          fields: result.fields,
          createdAt: new Date().toISOString(),
          isSample: input.isSample ?? false,
          generator: 'llm',
          fallbackNote: result.warnings.length > 0 ? result.warnings.join('；') : undefined,
        }
      } catch (error) {
        const fallback = await ruleBasedAgentProvider.parseNotice(input, onStep)
        return { ...fallback, fallbackNote: degradeNote(errorReason(error)) }
      }
    }

    const result = await ruleBasedAgentProvider.parseNotice(input, onStep)
    const note = notConfiguredNote()
    return note ? { ...result, fallbackNote: note } : result
  },

  async checkCompliance(input, onStep) {
    if (isLlmReady()) {
      try {
        const result = await aiCheckCompliance(
          {
            title: input.notice.title,
            paragraphs: input.notice.paragraphs,
            fields: input.notice.fields.map((field) => ({
              key: field.key,
              label: field.label,
              items: field.items,
              found: field.found,
              evidence: field.evidence,
            })),
          },
          input.workText,
          input.workTitle,
        )
        const model = result.model || getLlmModel() || '大模型'

        emit(CHECK_STEPS, onStep, [
          `基准通知：「${input.notice.title}」，共 ${input.notice.fields.filter((f) => f.found).length} 个字段有原文依据`,
          `作品说明书：${input.workText.length} 字（由 ${model} 阅读）`,
          `共生成 ${result.items.length} 条检查项；通知未提及而跳过 ${result.skipped.length} 个维度`,
          `符合 ${result.summary.pass} 项 / 部分符合 ${result.summary.partial} 项 / 缺失 ${result.summary.missing} 项；命中片段均已回查原文`,
        ])

        return {
          id: createId('check'),
          noticeId: input.notice.id,
          noticeTitle: input.notice.title,
          workTitle: input.workTitle,
          workText: input.workText,
          items: result.items,
          skipped: result.skipped,
          summary: result.summary,
          createdAt: new Date().toISOString(),
          isSample: input.isSample ?? false,
          generator: 'llm',
          fallbackNote: result.warnings.length > 0 ? result.warnings.join('；') : undefined,
        }
      } catch (error) {
        const fallback = await ruleBasedAgentProvider.checkCompliance(input, onStep)
        return { ...fallback, fallbackNote: degradeNote(errorReason(error)) }
      }
    }

    const result = await ruleBasedAgentProvider.checkCompliance(input, onStep)
    const note = notConfiguredNote()
    return note ? { ...result, fallbackNote: note } : result
  },

  async askAdvisor(input) {
    if (isLlmReady()) {
      try {
        const result = await aiAskAdvisor(input.question, buildAdvisorPayload(input.context))
        return {
          sections: result.sections,
          basis: result.basis,
          generator: 'llm',
          fallbackNote: result.warnings.length > 0 ? result.warnings.join('；') : undefined,
        }
      } catch (error) {
        const fallback = await ruleBasedAgentProvider.askAdvisor(input)
        return { ...fallback, fallbackNote: degradeNote(errorReason(error)) }
      }
    }

    const answer = await ruleBasedAgentProvider.askAdvisor(input)
    const note = notConfiguredNote()
    return note ? { ...answer, fallbackNote: note } : answer
  },
}

/**
 * 当前生效的智能体提供方（第四阶段：双引擎）。
 * 页面无需改动：后端在线且已配置密钥时走真实大模型，否则自动使用规则引擎。
 */
export function getAgentProvider(): AgentProvider {
  return hybridAgentProvider
}
