import {
  ArrowRight,
  Bot,
  CheckCircle2,
  CircleDashed,
  FileSearch,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  Timer,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  TaskImportPanel,
  type ImportItem,
} from '@/components/assistant/TaskImportPanel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  SAMPLE_NOTICES,
  SAMPLE_NOTICE_NOTE,
  SAMPLE_WORKS,
  SAMPLE_WORK_NOTE,
} from '@/data/sampleNotices'
import type { AdvisorContext } from '@/lib/advisor'
import {
  getAgentProvider,
  ruleBasedAgentProvider,
  type AdvisorAnswer,
} from '@/lib/agent'
import { cn } from '@/lib/cn'
import { useEngineStatus } from '@/lib/engineStatus'
import { countFoundFields } from '@/lib/noticeParser'
import type {
  AdvisorMessage,
  AgentId,
  CompetitionPlan,
  ComplianceReport,
  ParsedNotice,
  PlanStageKey,
  StudentProfile,
} from '@/types'

/** 单步状态：等待中 / 执行中 / 已完成 */
type StepStatus = 'pending' | 'running' | 'done'

interface StepState {
  key: AgentId
  title: string
  role: string
  icon: typeof FileSearch
  status: StepStatus
  /** 耗时（毫秒） */
  durationMs: number
  /** 产出摘要 */
  summary: string
  generator?: 'rule' | 'llm'
  fallbackNote?: string
}

interface PipelineResult {
  totalMs: number
  engineLabel: string
  notice: ParsedNotice
  report: ComplianceReport
  answer: AdvisorAnswer
  question: string
  missingNames: string[]
  partialNames: string[]
  foundFieldLabels: string[]
}

interface PipelineRunnerProps {
  profile: StudentProfile
  plans: CompetitionPlan[]
  notices: ParsedNotice[]
  today: string
  onSaveNotice: (notice: ParsedNotice) => void
  onSaveCheck: (report: ComplianceReport) => void
  onAppendMessages: (items: AdvisorMessage[]) => void
  /** 接力完成后切换到指定智能体视图 */
  onSwitchAgent: (agent: AgentId) => void
  onImportTasks: (
    competitionId: string,
    items: ImportItem[],
    stage: PlanStageKey,
  ) => { added: number; skipped: number }
}

const STEP_META: Array<Pick<StepState, 'key' | 'title' | 'role' | 'icon'>> = [
  {
    key: 'parser',
    title: '文档解析 Agent',
    role: '解析内置脱敏虚构示例通知',
    icon: FileSearch,
  },
  {
    key: 'reviewer',
    title: '作品评估 Agent',
    role: '以上一步解析结果为基准检查示例作品',
    icon: ShieldCheck,
  },
  {
    key: 'advisor',
    title: '备赛顾问 Agent',
    role: '汇总检出问题生成针对性整改建议',
    icon: Bot,
  },
]

function createSteps(): StepState[] {
  return STEP_META.map((meta) => ({
    ...meta,
    status: 'pending' as StepStatus,
    durationMs: 0,
    summary: '',
  }))
}

function createMessageId(): string {
  return `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function formatDuration(ms: number): string {
  return `${(ms / 1000).toFixed(1)} 秒`
}

/**
 * v1.2：一键多智能体全自动接力（Auto-Pipeline）。
 *
 * 完全复用现有 getAgentProvider()（双引擎：大模型优先、规则引擎保底）与现有
 * saveNotice / saveCheck / appendMessages，不修改任何后端接口：
 * 1. 文档解析 Agent 解析 SAMPLE_NOTICES[0]；
 * 2. 作品评估 Agent 自动以上一步 ParsedNotice 为基准检查 SAMPLE_WORKS[0]；
 * 3. 备赛顾问 Agent 自动汇总第 2 步检出的缺失 / 待完善维度，构造针对性整改提问。
 *
 * 容错：provider 内部已实现「超时 / 失败自动降级规则引擎」；此处再包一层 try/catch，
 * 极端情况下直接调用 ruleBasedAgentProvider，保证演示 100% 跑完全程不中断。
 */
export function PipelineRunner({
  profile,
  plans,
  notices,
  today,
  onSaveNotice,
  onSaveCheck,
  onAppendMessages,
  onSwitchAgent,
  onImportTasks,
}: PipelineRunnerProps) {
  const [open, setOpen] = useState(false)
  const [running, setRunning] = useState(false)
  const [steps, setSteps] = useState<StepState[]>(createSteps)
  const [result, setResult] = useState<PipelineResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const engine = useEngineStatus()

  const panelRef = useRef<HTMLDivElement | null>(null)
  /** 防重复点击（同步锁，避免同一次点击周期内重复入队） */
  const runningRef = useRef(false)

  // 面板展开后自动平滑滚动到可视区（scroll-mt-20 避免被工作台顶栏遮挡）
  useEffect(() => {
    if (!open) return
    panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [open])

  const patchStep = (index: number, patch: Partial<StepState>) => {
    setSteps((prev) =>
      prev.map((step, stepIndex) =>
        stepIndex === index ? { ...step, ...patch } : step,
      ),
    )
  }

  const runPipeline = async () => {
    if (runningRef.current) return
    runningRef.current = true
    setRunning(true)
    setError(null)
    setResult(null)
    setSteps(createSteps())

    const startedAt = Date.now()
    const provider = getAgentProvider()

    try {
      /* ---------------- 步骤 1：文档解析 ---------------- */
      patchStep(0, { status: 'running' })
      const parseStart = Date.now()
      const parseInput = { text: SAMPLE_NOTICES[0].text, isSample: true }
      let parsed: ParsedNotice
      try {
        parsed = await provider.parseNotice(parseInput)
      } catch {
        parsed = await ruleBasedAgentProvider.parseNotice(parseInput)
      }
      onSaveNotice(parsed)
      const stats = countFoundFields(parsed.fields)
      patchStep(0, {
        status: 'done',
        durationMs: Date.now() - parseStart,
        summary: `提取 ${stats.found}/${stats.total} 个带原文溯源字段`,
        generator: parsed.generator,
        fallbackNote: parsed.fallbackNote,
      })

      /* ---------------- 步骤 2：作品评估 ---------------- */
      patchStep(1, { status: 'running' })
      const checkStart = Date.now()
      const workText = SAMPLE_WORKS[0].text
      const checkInput = {
        notice: parsed,
        workText,
        workTitle: workText.split(/\r?\n/)[0]?.slice(0, 40) || '未命名作品说明书',
        isSample: true,
      }
      let report: ComplianceReport
      try {
        report = await provider.checkCompliance(checkInput)
      } catch {
        report = await ruleBasedAgentProvider.checkCompliance(checkInput)
      }
      onSaveCheck(report)
      patchStep(1, {
        status: 'done',
        durationMs: Date.now() - checkStart,
        summary: `符合 ${report.summary.pass} / 部分符合 ${report.summary.partial} / 缺失 ${report.summary.missing} 项（完成度 ${report.summary.rate}%）`,
        generator: report.generator,
        fallbackNote: report.fallbackNote,
      })

      /* ---------------- 步骤 3：备赛顾问 ---------------- */
      patchStep(2, { status: 'running' })
      const askStart = Date.now()
      const missingNames = report.items
        .filter((item) => item.status === 'missing')
        .map((item) => item.dimension)
      const partialNames = report.items
        .filter((item) => item.status === 'partial')
        .map((item) => item.dimension)

      const questionParts: string[] = []
      if (missingNames.length > 0) {
        questionParts.push(`缺失项：${missingNames.join('、')}`)
      }
      if (partialNames.length > 0) {
        questionParts.push(`待完善项：${partialNames.join('、')}`)
      }
      const question =
        questionParts.length > 0
          ? `作品合规检查检出${questionParts.join('；')}。请结合通知要求给出针对性的整改策略与优先级安排，并提示提交材料自查重点。`
          : '作品合规检查未检出缺失项，请提示提交材料自查重点与提交前的逐项核对建议。'

      const context: AdvisorContext = {
        profile,
        plans,
        notices: [parsed, ...notices],
        today,
      }
      let answer: AdvisorAnswer
      try {
        answer = await provider.askAdvisor({ question, context })
      } catch {
        answer = await ruleBasedAgentProvider.askAdvisor({ question, context })
      }

      const userMessage: AdvisorMessage = {
        id: createMessageId(),
        role: 'user',
        content: question,
        createdAt: new Date().toISOString(),
      }
      const reply: AdvisorMessage = {
        id: createMessageId(),
        role: 'assistant',
        content:
          answer.generator === 'llm'
            ? '已基于你的画像、备赛计划与已解析通知，由大模型生成建议：'
            : '已基于你的画像、备赛计划与已解析通知生成建议：',
        sections: answer.sections,
        basis: answer.basis,
        createdAt: new Date().toISOString(),
        generator: answer.generator,
        fallbackNote: answer.fallbackNote,
      }
      onAppendMessages([userMessage, reply])
      patchStep(2, {
        status: 'done',
        durationMs: Date.now() - askStart,
        summary: '已生成整改策略与参考依据',
        generator: answer.generator,
        fallbackNote: answer.fallbackNote,
      })

      /* ---------------- 汇总 ---------------- */
      const generators = [
        parsed.generator,
        report.generator,
        answer.generator,
      ]
      const llmCount = generators.filter((item) => item === 'llm').length
      const engineLabel =
        llmCount === generators.length
          ? `${engine.brand} 大模型`
          : llmCount === 0
            ? '规则引擎保底'
            : `${engine.brand} 大模型 + 规则引擎保底`

      setResult({
        totalMs: Date.now() - startedAt,
        engineLabel,
        notice: parsed,
        report,
        answer,
        question,
        missingNames,
        partialNames,
        foundFieldLabels: parsed.fields
          .filter((field) => field.found)
          .map((field) => field.label),
      })
    } catch (pipelineError) {
      setError(
        pipelineError instanceof Error
          ? `接力过程出现异常：${pipelineError.message}`
          : '接力过程出现未知异常，请重试。',
      )
    } finally {
      runningRef.current = false
      setRunning(false)
    }
  }

  const handleStart = () => {
    if (runningRef.current) return
    setOpen(true)
    void runPipeline()
  }

  /** 检出问题 → 可一键导入备赛规划的修改任务（与智能体 2 保持同一口径） */
  const fixItems = useMemo<ImportItem[]>(() => {
    if (!result) return []
    return result.report.items
      .filter((item) => item.status !== 'pass')
      .map((item) => ({
        title: `修改作品说明书：${item.dimension}${
          item.status === 'missing' ? '（缺失）' : '（待完善）'
        }`,
        detail: `依据通知要求：${item.requirement}；建议：${item.suggestion}`,
      }))
  }, [result])

  /** 整改要点：取顾问回答前两个分节的前几条要点 */
  const fixPoints = useMemo(() => {
    if (!result) return []
    return result.answer.sections
      .slice(0, 2)
      .flatMap((section) => section.points.slice(0, 2))
      .slice(0, 4)
  }, [result])

  const fieldStats = result ? countFoundFields(result.notice.fields) : null

  return (
    <div className="mt-4">
      {/* 入口：醒目按钮 + 简洁说明 */}
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-r from-brand-50/80 via-white to-violet-50/70 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={handleStart} disabled={running}>
            {running ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            {running
              ? '多智能体接力中…'
              : '一键演示：多智能体全自动接力'}
          </Button>
          <Badge variant="outline">3 个智能体串行</Badge>
          <Badge variant="warning">脱敏虚构示例</Badge>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          自动串联 3 个智能体（文档解析 → 合规评估 → 整改建议），使用内置脱敏虚构示例，约
          10–25 秒体验完整闭环（严禁使用真实师生信息）。
        </p>
      </div>

      {/* 多智能体协同接力面板 */}
      {open && (
        <div
          ref={panelRef}
          className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 scroll-mt-20 sm:p-6"
        >
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              多智能体协同接力面板
            </h3>
            <Badge variant={engine.engineTone === 'llm' ? 'default' : 'neutral'}>
              {engine.engineTone === 'llm' && <Sparkles className="h-3 w-3" />}
              {engine.engineLabel}
            </Badge>
            <Badge variant="outline">Auto-Pipeline</Badge>
          </div>

          <ol className="space-y-3">
            {steps.map((step, index) => {
              const Icon = step.icon
              return (
                <li
                  key={step.key}
                  className={cn(
                    'rounded-xl border p-3.5 transition-colors',
                    step.status === 'running'
                      ? 'border-brand-300 bg-brand-50/50'
                      : step.status === 'done'
                        ? 'border-emerald-200 bg-emerald-50/30'
                        : 'border-slate-200 bg-slate-50/60',
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={cn(
                          'grid h-8 w-8 shrink-0 place-items-center rounded-lg',
                          step.status === 'done'
                            ? 'bg-emerald-50 text-emerald-600'
                            : step.status === 'running'
                              ? 'bg-brand-gradient text-white'
                              : 'bg-slate-100 text-slate-400',
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-slate-900">
                          步骤 {index + 1} · {step.title}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          {step.role}
                        </span>
                      </span>
                    </div>

                    <span className="flex items-center gap-1.5">
                      {step.status === 'running' && (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                          <span className="text-xs font-semibold text-brand-700">
                            执行中
                          </span>
                        </>
                      )}
                      {step.status === 'done' && (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          <span className="text-xs font-semibold text-emerald-700">
                            已完成 · {formatDuration(step.durationMs)}
                          </span>
                        </>
                      )}
                      {step.status === 'pending' && (
                        <>
                          <CircleDashed className="h-4 w-4 text-slate-300" />
                          <span className="text-xs font-medium text-slate-400">
                            等待中
                          </span>
                        </>
                      )}
                    </span>
                  </div>

                  {step.status === 'done' && step.summary && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-700">
                      {step.summary}
                    </p>
                  )}
                  {step.status === 'done' && step.fallbackNote && (
                    <p className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-800">
                      {step.fallbackNote}
                    </p>
                  )}
                </li>
              )
            })}
          </ol>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs leading-relaxed text-rose-700"
            >
              {error}
            </p>
          )}

          {/* 接力完成：多智能体协同诊断总览卡 */}
          {result && fieldStats && (
            <section className="rounded-2xl border border-brand-200 bg-gradient-to-r from-brand-50/70 via-white to-violet-50/60 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-semibold text-slate-900">
                  多智能体协同诊断总览
                </h4>
                <Badge variant="outline">
                  <Timer className="h-3 w-3" />
                  总耗时 {formatDuration(result.totalMs)}
                </Badge>
                <Badge variant="default">驱动引擎：{result.engineLabel}</Badge>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-xs font-semibold text-slate-500">
                    ① 提取字段
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {fieldStats.found}/{fieldStats.total} 个字段有原文依据
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    {result.foundFieldLabels.length > 0
                      ? result.foundFieldLabels.join('、')
                      : '未提取到字段'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-xs font-semibold text-slate-500">
                    ② 合规完成度
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {result.report.summary.rate}% · 缺失{' '}
                    {result.report.summary.missing} 项 / 待完善{' '}
                    {result.report.summary.partial} 项
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    {result.missingNames.length > 0
                      ? `检出缺失：${result.missingNames.join('、')}`
                      : '未检出缺失项'}
                    {result.partialNames.length > 0
                      ? `；待完善：${result.partialNames.join('、')}`
                      : ''}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-xs font-semibold text-slate-500">
                    ③ 整改要点
                  </p>
                  {fixPoints.length > 0 ? (
                    <ul className="mt-1 space-y-1">
                      {fixPoints.map((point) => (
                        <li
                          key={point}
                          className="text-[11px] leading-relaxed break-words text-slate-600"
                        >
                          · {point}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                      已生成整改策略，详见顾问对话。
                    </p>
                  )}
                </div>
              </div>

              {/* 快捷联动：切到对应智能体查看完整产出 */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onSwitchAgent('parser')}
                >
                  查看原文溯源报告
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onSwitchAgent('reviewer')}
                >
                  查看逐项合规详情
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onSwitchAgent('advisor')}
                >
                  查看整改建议对话
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>

              {/* 联动：缺失 / 待完善项 → 备赛规划（无规划时引导前往 /app/planning） */}
              <div className="mt-4">
                <p className="text-xs font-semibold text-slate-700">
                  联动：检出问题 → 备赛规划
                </p>
                <div className="mt-2">
                  <TaskImportPanel
                    plans={plans}
                    items={fixItems}
                    stage="polish"
                    buttonLabel="一键将缺失项导入规划任务"
                    onImport={onImportTasks}
                  />
                </div>
              </div>

              <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                {SAMPLE_NOTICE_NOTE}
                {SAMPLE_WORK_NOTE}
              </p>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
