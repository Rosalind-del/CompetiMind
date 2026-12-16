import {
  AlertTriangle,
  ArrowDown,
  FileUp,
  Quote,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AgentLiveStatus } from '@/components/assistant/AgentLiveStatus'
import { AgentTrace } from '@/components/assistant/AgentTrace'
import {
  TaskImportPanel,
  type ImportItem,
} from '@/components/assistant/TaskImportPanel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SAMPLE_NOTICES, SAMPLE_NOTICE_NOTE, SAMPLE_WORKS, SAMPLE_WORK_NOTE } from '@/data/sampleNotices'
import { useFileDrop } from '@/hooks/useFileDrop'
import { CHECK_STEPS, getAgentProvider } from '@/lib/agent'
import { COMPLIANCE_DISCLAIMER } from '@/lib/compliance'
import { formatFullDate } from '@/lib/date'
import { useEngineStatus } from '@/lib/engineStatus'
import {
  FILE_ACCEPT,
  isSupportedFile,
  loadDocumentText,
  UNSUPPORTED_FILE_NOTE,
} from '@/lib/fileText'
import { cn } from '@/lib/cn'
import type {
  AgentStep,
  ComplianceItem,
  ComplianceReport,
  CompetitionPlan,
  ParsedNotice,
  PlanStageKey,
} from '@/types'

interface ReviewerPanelProps {
  notices: ParsedNotice[]
  checks: ComplianceReport[]
  /** 由智能体 1 带入的通知 id */
  broughtNoticeId: string | null
  onSaveCheck: (report: ComplianceReport) => void
  onRemoveCheck: (id: string) => void
  onClearChecks: () => void
  plans: CompetitionPlan[]
  onImportTasks: (
    competitionId: string,
    items: ImportItem[],
    stage: PlanStageKey,
  ) => { added: number; skipped: number }
}

const STATUS_META: Record<
  ComplianceItem['status'],
  { label: string; badge: 'success' | 'warning' | 'neutral'; border: string }
> = {
  pass: { label: '符合', badge: 'success', border: 'border-slate-200' },
  partial: {
    label: '部分符合',
    badge: 'warning',
    border: 'border-amber-200 bg-amber-50/30',
  },
  missing: {
    label: '缺失',
    badge: 'neutral',
    border: 'border-rose-200 bg-rose-50/30',
  },
}

/** 智能体 2：作品评估 Agent —— 作品合规性检查 */
export function ReviewerPanel({
  notices,
  checks,
  broughtNoticeId,
  onSaveCheck,
  onRemoveCheck,
  onClearChecks,
  plans,
  onImportTasks,
}: ReviewerPanelProps) {
  const [noticeText, setNoticeText] = useState('')
  const [noticeIsSample, setNoticeIsSample] = useState(false)
  const [selectedNoticeId, setSelectedNoticeId] = useState<string>('')
  const [workText, setWorkText] = useState('')
  const [workIsSample, setWorkIsSample] = useState(false)
  const [steps, setSteps] = useState<AgentStep[]>([])
  const [running, setRunning] = useState(false)
  const [loadingFile, setLoadingFile] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [activeCheckId, setActiveCheckId] = useState<string | null>(null)
  const engine = useEngineStatus()
  const noticeFileRef = useRef<HTMLInputElement>(null)
  const workFileRef = useRef<HTMLInputElement>(null)
  /** 执行轨迹 + 诊断报告的滚动锚点 */
  const resultRef = useRef<HTMLDivElement>(null)
  const [scrollTick, setScrollTick] = useState(0)

  // 等报告渲染完成后再滚动，scroll-mt-20 避免被工作台顶栏遮挡
  useEffect(() => {
    if (scrollTick === 0) return
    resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [scrollTick])

  /** 基准通知：优先用带入/选中的历史通知，其次用手动粘贴的文本 */
  const baseNotice = useMemo(() => {
    const id = broughtNoticeId ?? selectedNoticeId
    return notices.find((item) => item.id === id) ?? null
  }, [notices, broughtNoticeId, selectedNoticeId])

  const activeReport = useMemo(
    () => checks.find((item) => item.id === activeCheckId) ?? checks[0] ?? null,
    [checks, activeCheckId],
  )

  const fixItems = useMemo<ImportItem[]>(() => {
    if (!activeReport) return []
    return activeReport.items
      .filter((item) => item.status !== 'pass')
      .map((item) => ({
        title: `修改作品说明书：${item.dimension}${
          item.status === 'missing' ? '（缺失）' : '（待完善）'
        }`,
        detail: `依据通知要求：${item.requirement}；建议：${item.suggestion}`,
      }))
  }, [activeReport])

  const handleFile = async (
    file: File | undefined,
    target: 'notice' | 'work',
  ) => {
    if (!file) return
    if (!isSupportedFile(file.name)) {
      setMessage(UNSUPPORTED_FILE_NOTE)
      return
    }
    setLoadingFile(true)
    setMessage(null)
    try {
      const { text: content, message: note } = await loadDocumentText(file)
      if (target === 'notice') {
        setNoticeText(content)
        setNoticeIsSample(false)
      } else {
        setWorkText(content)
        setWorkIsSample(false)
      }
      setMessage(note)
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : '文件读取失败，请确认文件格式为 .pdf / .docx / .txt / .md。',
      )
    } finally {
      setLoadingFile(false)
    }
  }

  /** 拖拽文件到输入区：拦截默认的「粘贴文件名」行为，改为上传并提取文本 */
  const noticeDrop = useFileDrop((file) => {
    void handleFile(file, 'notice')
  })
  const workDrop = useFileDrop((file) => {
    void handleFile(file, 'work')
  })

  const handleCheck = async () => {
    const work = workText.trim()
    if (work.length === 0) {
      setMessage('请先粘贴或上传作品说明书，或加载脱敏虚构作品说明示例。')
      return
    }

    setRunning(true)
    setMessage(null)
    setSteps([])
    try {
      const provider = getAgentProvider()

      // 基准通知：历史通知直接复用，手动粘贴的文本先经智能体 1 解析
      let notice = baseNotice
      if (!notice) {
        const text = noticeText.trim()
        if (text.length === 0) {
          setMessage(
            '请先选择一份已解析的通知，或粘贴竞赛通知文本，或加载虚构示例通知。',
          )
          return
        }
        notice = await provider.parseNotice({ text, isSample: noticeIsSample })
      }

      const report = await provider.checkCompliance(
        {
          notice,
          workText: work,
          workTitle: work.split(/\r?\n/)[0]?.slice(0, 40) || '未命名作品说明书',
          isSample: workIsSample || notice.isSample,
        },
        (step) => setSteps((prev) => [...prev, step]),
      )

      onSaveCheck(report)
      setActiveCheckId(report.id)
      const engine = report.generator === 'llm' ? '大模型生成' : '规则引擎生成'
      setMessage(
        `检查完成（${engine}）：符合 ${report.summary.pass} 项 / 部分符合 ${report.summary.partial} 项 / 缺失 ${report.summary.missing} 项。${report.fallbackNote ? ` ${report.fallbackNote}` : ''}`,
      )
      setScrollTick((tick) => tick + 1)
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* 双栏输入 */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* 左：竞赛要求基准 */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              竞赛要求基准
            </h3>
            <Badge variant="neutral">来自智能体 1</Badge>
          </div>

          {notices.length > 0 && (
            <div className="mt-3">
              <label
                htmlFor="review-base-notice"
                className="block text-xs font-medium text-slate-600"
              >
                选择已解析的通知
              </label>
              <select
                id="review-base-notice"
                value={broughtNoticeId ?? selectedNoticeId}
                onChange={(e) => setSelectedNoticeId(e.target.value)}
                className="mt-1.5 h-9 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-brand-500"
              >
                <option value="">— 手动粘贴通知文本 —</option>
                {notices.map((notice) => (
                  <option key={notice.id} value={notice.id}>
                    {notice.title}
                    {notice.isSample ? '（虚构示例）' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {baseNotice ? (
            <div className="mt-3 rounded-xl border border-brand-200 bg-brand-50/50 p-3">
              <p className="text-xs font-semibold text-brand-800">
                当前基准：{baseNotice.title}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-brand-700">
                字段覆盖 {baseNotice.fields.filter((f) => f.found).length}/
                {baseNotice.fields.length} · 已自动带入智能体 1 的解析结果；
                通知未提及的维度不会纳入检查。
              </p>
            </div>
          ) : (
            <>
              <div {...noticeDrop.dropProps} className="relative mt-3">
                <textarea
                  value={noticeText}
                  onChange={(e) => {
                    setNoticeText(e.target.value)
                    setNoticeIsSample(false)
                  }}
                  rows={8}
                  placeholder="粘贴竞赛通知原文作为检查基准；也可以直接把 .pdf / .docx / .txt / .md 文件拖进来"
                  aria-label="竞赛要求基准文本"
                  className={cn(
                    'w-full rounded-xl border p-3 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-brand-500',
                    noticeDrop.dragging
                      ? 'border-brand-500 bg-brand-50/40'
                      : 'border-slate-300',
                  )}
                />
                {noticeDrop.dragging && (
                  <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-xl border-2 border-dashed border-brand-500 bg-brand-50/85">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-700">
                      <FileUp className="h-4 w-4" />
                      松开鼠标即可上传并提取文本
                    </p>
                  </div>
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  ref={noticeFileRef}
                  type="file"
                  accept={FILE_ACCEPT}
                  onChange={(e) => {
                    void handleFile(e.target.files?.[0], 'notice')
                    e.target.value = ''
                  }}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loadingFile}
                  onClick={() => noticeFileRef.current?.click()}
                >
                  <FileUp className="h-3.5 w-3.5" />
                  {loadingFile ? '正在提取文本…' : '上传 .pdf / .docx / .txt / .md'}
                </Button>
                {SAMPLE_NOTICES.map((sample) => (
                  <Button
                    key={sample.id}
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setNoticeText(sample.text)
                      setNoticeIsSample(true)
                      setSelectedNoticeId('')
                    }}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {sample.label}
                  </Button>
                ))}
              </div>
            </>
          )}

          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span>{SAMPLE_NOTICE_NOTE}</span>
          </p>
        </section>

        {/* 右：我的作品说明书 */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              我的作品说明书
            </h3>
            {workIsSample && <Badge variant="warning">脱敏虚构示例</Badge>}
          </div>

          <div {...workDrop.dropProps} className="relative mt-3">
            <textarea
              value={workText}
              onChange={(e) => {
                setWorkText(e.target.value)
                setWorkIsSample(false)
              }}
              rows={8}
              placeholder="粘贴作品说明书全文（建议包含作品名称、选题方向、团队分工、作品形式、方案概述、原创性声明等）；也可以直接把文件拖进来"
              aria-label="作品说明书文本"
              className={cn(
                'w-full rounded-xl border p-3 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-brand-500',
                workDrop.dragging
                  ? 'border-brand-500 bg-brand-50/40'
                  : 'border-slate-300',
              )}
            />
            {workDrop.dragging && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-xl border-2 border-dashed border-brand-500 bg-brand-50/85">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-700">
                  <FileUp className="h-4 w-4" />
                  松开鼠标即可上传并提取文本
                </p>
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              ref={workFileRef}
              type="file"
              accept={FILE_ACCEPT}
              onChange={(e) => {
                void handleFile(e.target.files?.[0], 'work')
                e.target.value = ''
              }}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loadingFile}
              onClick={() => workFileRef.current?.click()}
            >
              <FileUp className="h-3.5 w-3.5" />
              {loadingFile ? '正在提取文本…' : '上传 .pdf / .docx / .txt / .md'}
            </Button>
            {SAMPLE_WORKS.map((sample) => (
              <Button
                key={sample.id}
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setWorkText(sample.text)
                  setWorkIsSample(true)
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                加载脱敏虚构作品说明示例
              </Button>
            ))}
            {workText.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setWorkText('')
                  setWorkIsSample(false)
                }}
              >
                <X className="h-3.5 w-3.5" />
                清空
              </Button>
            )}
          </div>

          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span>{SAMPLE_WORK_NOTE}</span>
          </p>
        </section>
      </div>

      {/* 执行按钮 */}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" disabled={running} onClick={() => void handleCheck()}>
          {running ? '合规检查中…' : '开始合规性检查'}
        </Button>
        <span className="flex items-center gap-1.5 text-xs leading-relaxed text-slate-500">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-500" />
          {COMPLIANCE_DISCLAIMER}
        </span>
      </div>

      {message && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50/70 px-3 py-2">
          <p className="text-xs leading-relaxed text-brand-800">{message}</p>
          {activeReport && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                resultRef.current?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                })
              }
            >
              查看诊断报告
              <ArrowDown className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      )}

      {/* v1.1：点击后立即展示执行步骤卡片并滚入可视区，消除等待大模型的静止感 */}
      {running && (
        <AgentLiveStatus
          title="智能体正在执行步骤 · 作品评估"
          steps={
            engine.llmReady
              ? [
                  '读取竞赛要求基准与作品说明书',
                  `调用 ${engine.brand} 逐项对照竞赛要求`,
                  '原文核验（命中片段回查说明书）',
                  '组装合规诊断报告与修改建议',
                ]
              : [
                  '读取竞赛要求基准与作品说明书',
                  '本地规则引擎按信号词逐项比对',
                  '原文核验（命中片段回查说明书）',
                  '组装合规诊断报告与修改建议',
                ]
          }
          hint={
            engine.llmReady
              ? '大模型响应通常需要数秒，请稍候；失败会自动降级为规则引擎，功能不受影响。'
              : '当前为规则引擎保底模式，结果即时生成。'
          }
        />
      )}

      {/* 执行轨迹 + 诊断报告：生成后自动滚动到此处 */}
      <div ref={resultRef} className="space-y-6 scroll-mt-20">
      {steps.length > 0 && (
        <AgentTrace labels={CHECK_STEPS} done={steps} running={running} />
      )}

      {/* 诊断报告 */}
      {activeReport && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  合规诊断报告
                </h3>
                {activeReport.isSample && (
                  <Badge variant="warning">脱敏虚构示例</Badge>
                )}
                <Badge
                  variant={activeReport.generator === 'llm' ? 'default' : 'outline'}
                >
                  {activeReport.generator === 'llm' ? '大模型生成' : '规则引擎生成'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                基准通知：{activeReport.noticeTitle} · 作品说明书：
                {activeReport.workTitle} · 检查于{' '}
                {formatFullDate(activeReport.createdAt.slice(0, 10))}
              </p>
              {activeReport.fallbackNote && (
                <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-800">
                  {activeReport.fallbackNote}
                </p>
              )}
            </div>
          </div>

          {/* 统计汇总 */}
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
              <p className="text-xs text-emerald-700">符合</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">
                {activeReport.summary.pass}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
              <p className="text-xs text-amber-700">部分符合</p>
              <p className="mt-1 text-2xl font-bold text-amber-700">
                {activeReport.summary.partial}
              </p>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
              <p className="text-xs text-rose-700">缺失</p>
              <p className="mt-1 text-2xl font-bold text-rose-700">
                {activeReport.summary.missing}
              </p>
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">完成度</span>
              <span className="font-semibold text-brand-700">
                {activeReport.summary.rate}%
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="bg-brand-gradient h-full rounded-full transition-all"
                style={{ width: `${activeReport.summary.rate}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              完成度 = （符合项 + 部分符合项 × 0.5）/ 检查项总数；本检查为辅助核查工具，不代表官方评审结论。
            </p>
          </div>

          {/* 逐项检查 */}
          <ul className="mt-5 space-y-3">
            {activeReport.items.map((item) => {
              const meta = STATUS_META[item.status]
              return (
                <li
                  key={item.id}
                  className={cn('rounded-xl border p-3.5', meta.border)}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {item.dimension}
                    </span>
                    <Badge variant={meta.badge}>{meta.label}</Badge>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed break-words text-slate-700">
                    <span className="font-medium text-slate-900">
                      竞赛要求：
                    </span>
                    {item.requirement}
                  </p>

                  {item.basis.length > 0 && (
                    <p className="mt-1.5 flex items-start gap-1 text-[11px] leading-relaxed break-words text-slate-500">
                      <Quote className="mt-0.5 h-3 w-3 shrink-0 text-brand-500" />
                      <span>
                        原文依据（第 {item.basis[0].paragraph} 段）：
                        {item.basis[0].quote}
                      </span>
                    </p>
                  )}

                  {item.matched.length > 0 && (
                    <p className="mt-1.5 text-[11px] leading-relaxed break-words text-emerald-700">
                      说明书中命中：{item.matched[0]}
                    </p>
                  )}

                  <p className="mt-2 text-xs leading-relaxed break-words text-slate-600">
                    <span className="font-medium text-slate-900">
                      修改建议：
                    </span>
                    {item.suggestion}
                  </p>
                </li>
              )
            })}
          </ul>

          {activeReport.skipped.length > 0 && (
            <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3">
              <p className="text-xs font-semibold text-slate-700">
                未纳入检查的维度（通知未明确提及）
              </p>
              <ul className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-slate-500">
                {activeReport.skipped.map((item) => (
                  <li key={item}>· {item}</li>
                ))}
              </ul>
            </div>
          )}

          {/* 联动：生成修改任务 */}
          <div className="mt-5">
            <h4 className="text-sm font-semibold text-slate-900">
              联动：缺失 / 待完善项 → 备赛规划
            </h4>
            <div className="mt-2">
              <TaskImportPanel
                plans={plans}
                items={fixItems}
                stage="polish"
                buttonLabel="一键生成修改任务并加入备赛规划"
                onImport={onImportTasks}
              />
            </div>
          </div>
        </section>
      )}
      </div>

      {/* 检查历史 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-900">检查记录</h3>
          {checks.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onClearChecks()
                setActiveCheckId(null)
              }}
            >
              清空记录
            </Button>
          )}
        </div>
        {checks.length === 0 ? (
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            还没有检查记录。检查结果按「{engine.persistLabel}」保存，可随时回看。
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {checks.map((report) => (
              <li
                key={report.id}
                className={cn(
                  'flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5',
                  report.id === activeReport?.id
                    ? 'border-brand-300 bg-brand-50/70'
                    : 'border-slate-200',
                )}
              >
                <button
                  type="button"
                  onClick={() => setActiveCheckId(report.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block truncate text-xs font-medium text-slate-900">
                    {report.noticeTitle} ← {report.workTitle}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">
                    {formatFullDate(report.createdAt.slice(0, 10))} · 符合{' '}
                    {report.summary.pass} / 部分符合 {report.summary.partial} /
                    缺失 {report.summary.missing} · 完成度{' '}
                    {report.summary.rate}%
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveCheck(report.id)}
                  aria-label={`删除检查记录 ${report.workTitle}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
