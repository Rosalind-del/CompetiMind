import { askAdvisor, type AdvisorContext } from '@/lib/advisor'
import { runComplianceCheck } from '@/lib/compliance'
import { parseNoticeText } from '@/lib/noticeParser'
import type {
  AgentStep,
  ComplianceReport,
  ParsedNotice,
} from '@/types'

/**
 * 智能体统一接口（模块 2.3）。
 *
 * 设计目标：页面只依赖 AgentProvider 这一异步接口，不依赖任何具体实现。
 * - 本阶段默认实现为「可解释的本地规则解析引擎」（ruleBasedAgentProvider）；
 * - 第四阶段接入真实大模型时，只需实现同一接口并替换 getAgentProvider() 的返回值，
 *   页面 UI、组件与存储层无需任何改动；
 * - 所有方法都是异步的，便于未来走网络调用。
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

/** 智能体执行轨迹回调：每完成一步调用一次 */
export type AgentStepHandler = (step: AgentStep, index: number, total: number) => void

export interface AgentProvider {
  /** 提供商标识：rule = 本地规则引擎；llm = 第四阶段大模型 */
  id: 'rule' | 'llm'
  /** 页面展示用名称 */
  label: string
  parseNotice(input: ParseNoticeInput, onStep?: AgentStepHandler): Promise<ParsedNotice>
  checkCompliance(
    input: CheckComplianceInput,
    onStep?: AgentStepHandler,
  ): Promise<ComplianceReport>
  askAdvisor(input: AskAdvisorInput): Promise<{ sections: AdvisorAnswerSections; basis: string[] }>
}

type AdvisorAnswerSections = ReturnType<typeof askAdvisor>['sections']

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

/** 默认实现：本地规则解析引擎（可解释、零臆造、离线可用） */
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
    return { sections: answer.sections, basis: answer.basis }
  },
}

/**
 * 当前生效的智能体提供方。
 * 第四阶段接入大模型时，在此处返回 LLM 实现即可，页面无需改动。
 */
export function getAgentProvider(): AgentProvider {
  return ruleBasedAgentProvider
}
