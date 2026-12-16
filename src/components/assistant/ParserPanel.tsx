import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  FileText,
  FileUp,
  Quote,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AgentLiveStatus } from '@/components/assistant/AgentLiveStatus'
import { AgentTrace } from '@/components/assistant/AgentTrace'
import { SourceViewer } from '@/components/assistant/SourceViewer'
import {
  TaskImportPanel,
  type ImportItem,
} from '@/components/assistant/TaskImportPanel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  SAMPLE_NOTICES,
  SAMPLE_NOTICE_NOTE,
} from '@/data/sampleNotices'
import { useFileDrop } from '@/hooks/useFileDrop'
import { getAgentProvider, PARSE_STEPS } from '@/lib/agent'
import {
  FILE_ACCEPT,
  isSupportedFile,
  loadDocumentText,
  UNSUPPORTED_FILE_NOTE,
} from '@/lib/fileText'
import { countFoundFields, MISSING_HINT } from '@/lib/noticeParser'
import { formatFullDate } from '@/lib/date'
import { useEngineStatus } from '@/lib/engineStatus'
import { cn } from '@/lib/cn'
import type {
  AgentStep,
  CompetitionPlan,
  NoticeField,
  ParsedNotice,
  PlanStageKey,
} from '@/types'

interface ParserPanelProps {
  notices: ParsedNotice[]
  onSaveNotice: (notice: ParsedNotice) => void
  onRemoveNotice: (id: string) => void
  onClearNotices: () => void
  /** 一键带入作品合规检查 */
  onBringToReview: (notice: ParsedNotice) => void
  /** 一键导入提交材料清单到备赛规划 */
  plans: CompetitionPlan[]
  onImportTasks: (
    competitionId: string,
    items: ImportItem[],
    stage: PlanStageKey,
  ) => { added: number; skipped: number }
}

/** 智能体 1：文档解析 Agent —— 竞赛通知智能解析 */
export function ParserPanel({
  notices,
  onSaveNotice,
  onRemoveNotice,
  onClearNotices,
  onBringToReview,
  plans,
  onImportTasks,
}: ParserPanelProps) {
  const [text, setText] = useState('')
  const [isSample, setIsSample] = useState(false)
  const [steps, setSteps] = useState<AgentStep[]>([])
  const [running, setRunning] = useState(false)
  const [loadingFile, setLoadingFile] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [focus, setFocus] = useState<{
    fieldKey: NoticeField['key']
    paragraph: number | null
  } | null>(null)
  const engine = useEngineStatus()
  const fileInputRef = useRef<HTMLInputElement>(null)
  /** 执行轨迹 + 结果报告的滚动锚点 */
  const resultRef = useRef<HTMLDivElement>(null)
  const [scrollTick, setScrollTick] = useState(0)

  // 等结果区域渲染完成后再滚动，scroll-mt-20 避免被工作台顶栏遮挡
  useEffect(() => {
    if (scrollTick === 0) return
    resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [scrollTick])

  const active = useMemo(
    () => notices.find((item) => item.id === activeId) ?? notices[0] ?? null,
    [notices, activeId],
  )

  const materialItems = useMemo<ImportItem[]>(() => {
    const field = active?.fields.find((item) => item.key === 'materials')
    if (!field?.found) return []
    return field.items.map((item) => ({
      title: `准备提交材料：${item.length > 26 ? `${item.slice(0, 26)}…` : item}`,
      detail: `来自通知「${active?.title}」的提交材料清单（原文摘录）：${item}`,
    }))
  }, [active])

  const handleLoadSample = (sampleText: string) => {
    setText(sampleText)
    setIsSample(true)
    setMessage(null)
    setSteps([])
  }

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return
    if (!isSupportedFile(file.name)) {
      setMessage(UNSUPPORTED_FILE_NOTE)
      return
    }
    setLoadingFile(true)
    setMessage(null)
    try {
      const { text: content, message: note } = await loadDocumentText(file)
      setText(content)
      setIsSample(false)
      setMessage(note)
      setSteps([])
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
  const { dragging, dropProps } = useFileDrop((file) => {
    void handleFileChange(file)
  })

  const handleParse = async () => {
    const trimmed = text.trim()
    if (trimmed.length === 0) {
      setMessage(
        '请先粘贴竞赛通知文本，或上传 .pdf / .docx / .txt / .md 文件，或加载脱敏虚构示例。',
      )
      return
    }
    setRunning(true)
    setMessage(null)
    setSteps([])
    setFocus(null)
    try {
      const provider = getAgentProvider()
      const result = await provider.parseNotice(
        { text: trimmed, isSample },
        (step) => setSteps((prev) => [...prev, step]),
      )
      onSaveNotice(result)
      setActiveId(result.id)
      const stats = countFoundFields(result.fields)
      const engine = result.generator === 'llm' ? '大模型生成' : '规则引擎生成'
      setMessage(
        `解析完成（${engine}）：${stats.found}/${stats.total} 个字段有原文依据；未提及的字段已标注「${MISSING_HINT}」。${result.fallbackNote ? ` ${result.fallbackNote}` : ''}`,
      )
      setScrollTick((tick) => tick + 1)
    } finally {
      setRunning(false)
    }
  }

  const focusedField = active?.fields.find((field) => field.key === focus?.fieldKey)
  const focusQuotes = focusedField?.evidence.map((item) => item.quote) ?? []

  return (
    <div className="space-y-6">
      {/* 输入区 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold text-slate-900">
            竞赛通知输入
          </h3>
          <Badge variant="neutral">智能体 1 · 文档解析</Badge>
          {isSample && <Badge variant="warning">脱敏虚构示例</Badge>}
        </div>

        <div {...dropProps} className="relative mt-3">
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setIsSample(false)
            }}
            rows={10}
            placeholder="在此粘贴竞赛通知全文（建议保留标题、分条编号与落款，便于溯源定位）；也可以直接把 .pdf / .docx / .txt / .md 文件拖进来"
            aria-label="竞赛通知文本"
            className={cn(
              'w-full rounded-xl border p-3 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-brand-500',
              dragging ? 'border-brand-500 bg-brand-50/40' : 'border-slate-300',
            )}
          />
          {dragging && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-xl border-2 border-dashed border-brand-500 bg-brand-50/85">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-700">
                <FileUp className="h-4 w-4" />
                松开鼠标即可上传并提取文本（.pdf / .docx / .txt / .md）
              </p>
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept={FILE_ACCEPT}
            onChange={(e) => {
              void handleFileChange(e.target.files?.[0])
              e.target.value = ''
            }}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loadingFile}
            onClick={() => fileInputRef.current?.click()}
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
              onClick={() => handleLoadSample(sample.text)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {sample.label}
            </Button>
          ))}

          {text.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setText('')
                setIsSample(false)
                setSteps([])
                setMessage(null)
              }}
            >
              <X className="h-3.5 w-3.5" />
              清空
            </Button>
          )}

          <Button
            type="button"
            className="ml-auto"
            disabled={running}
            onClick={() => void handleParse()}
          >
            <FileText className="h-4 w-4" />
            {running ? '智能解析中…' : '开始智能解析'}
          </Button>
        </div>

        <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
          <span>
            {SAMPLE_NOTICE_NOTE}
            {UNSUPPORTED_FILE_NOTE}
            也可以直接把文件拖拽到上方输入框。
          </span>
        </p>

        {message && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50/70 px-3 py-2">
            <p className="text-xs leading-relaxed text-brand-800">{message}</p>
            {active && (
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
                查看解析结果
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}
      </section>

      {/* v1.1：点击后立即展示执行步骤卡片并滚入可视区，消除等待大模型的静止感 */}
      {running && (
        <AgentLiveStatus
          title="智能体正在执行步骤 · 文档解析"
          steps={
            engine.llmReady
              ? [
                  '读取输入文本与段落切分',
                  `调用 ${engine.brand} 分析通知结构`,
                  '原文核验（逐字回查段落）',
                  '结构化组装 8 个核心字段',
                ]
              : [
                  '读取输入文本与段落切分',
                  '本地规则引擎扫描章节与关键词',
                  '原文核验（逐字回查段落）',
                  '结构化组装 8 个核心字段',
                ]
          }
          hint={
            engine.llmReady
              ? '大模型响应通常需要数秒，请稍候；失败会自动降级为规则引擎，功能不受影响。'
              : '当前为规则引擎保底模式，结果即时生成。'
          }
        />
      )}

      {/* 执行轨迹 + 解析结果：生成后自动滚动到此处 */}
      <div ref={resultRef} className="space-y-6 scroll-mt-20">
      {/* 执行轨迹 */}
      {steps.length > 0 && (
        <AgentTrace labels={PARSE_STEPS} done={steps} running={running} />
      )}

      {/* 解析结果 */}
      {active && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  {active.title}
                </h3>
                {active.isSample && (
                  <Badge variant="warning">脱敏虚构示例</Badge>
                )}
                <Badge variant={active.generator === 'llm' ? 'default' : 'outline'}>
                  {active.generator === 'llm' ? '大模型生成' : '规则引擎生成'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                解析于 {formatFullDate(active.createdAt.slice(0, 10))} · 共{' '}
                {active.paragraphs.length} 个段落 · 字段覆盖{' '}
                {countFoundFields(active.fields).found}/
                {countFoundFields(active.fields).total}
              </p>
              {active.fallbackNote && (
                <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-800">
                  {active.fallbackNote}
                </p>
              )}
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onBringToReview(active)}
            >
              一键带入作品合规检查
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* v1.1：桌面端左右双栏对照 —— 左 7 列结构化字段，右 5 列 sticky 原文溯源 */}
          <div className="mt-5 grid gap-5 lg:grid-cols-12 lg:items-start">
            {/* 左：结构化字段卡片 */}
            <div className="grid gap-3 lg:col-span-7">
              {active.fields.map((field) => (
                <FieldCard
                  key={field.key}
                  field={field}
                  active={focus?.fieldKey === field.key}
                  onLocate={(paragraph) =>
                    setFocus({ fieldKey: field.key, paragraph })
                  }
                />
              ))}
            </div>

            {/* 右：原文溯源（桌面端 sticky 固定面板，可独立滚动） */}
            <div className="lg:col-span-5 lg:sticky lg:top-20">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <Quote className="h-4 w-4 text-brand-600" />
                    原文溯源
                  </h4>
                  {focus && (
                    <button
                      type="button"
                      onClick={() => setFocus(null)}
                      className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                    >
                      取消高亮
                    </button>
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {focus
                    ? `正在高亮「${focusedField?.label ?? ''}」的原文依据${
                        focus.paragraph ? `，聚焦第 ${focus.paragraph} 段` : ''
                      }。`
                    : '点击左侧任一字段的「定位原文」，此处直接高亮对应段落与摘录片段。'}
                </p>
                <SourceViewer
                  className="mt-3 lg:max-h-[calc(100vh-16rem)]"
                  paragraphs={active.paragraphs}
                  quotes={focusQuotes}
                  focusParagraph={focus?.paragraph ?? null}
                />
              </div>
            </div>
          </div>

          {/* 联动：导入材料清单 */}
          <div className="mt-5">
            <h4 className="text-sm font-semibold text-slate-900">
              联动：提交材料清单 → 备赛规划
            </h4>
            <div className="mt-2">
              <TaskImportPanel
                plans={plans}
                items={materialItems}
                stage="defense"
                buttonLabel="一键导入到备赛规划"
                onImport={onImportTasks}
              />
            </div>
          </div>
        </section>
      )}
      </div>

      {/* 解析历史 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-900">解析历史</h3>
          {notices.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onClearNotices()
                setActiveId(null)
                setFocus(null)
              }}
            >
              清空历史
            </Button>
          )}
        </div>
        {notices.length === 0 ? (
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            还没有解析记录。解析结果按「{engine.persistLabel}」保存，可随时回看。
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {notices.map((notice) => (
              <li
                key={notice.id}
                className={cn(
                  'flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5',
                  notice.id === active?.id
                    ? 'border-brand-300 bg-brand-50/70'
                    : 'border-slate-200',
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(notice.id)
                    setFocus(null)
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block truncate text-xs font-medium text-slate-900">
                    {notice.title}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">
                    {formatFullDate(notice.createdAt.slice(0, 10))} · 字段覆盖{' '}
                    {countFoundFields(notice.fields).found}/
                    {countFoundFields(notice.fields).total}
                    {notice.isSample ? ' · 脱敏虚构示例' : ''}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveNotice(notice.id)}
                  aria-label={`删除解析记录 ${notice.title}`}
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

interface FieldCardProps {
  field: NoticeField
  active: boolean
  onLocate: (paragraph: number | null) => void
}

/** 单个字段的解析结果卡片（含原文溯源） */
function FieldCard({ field, active, onLocate }: FieldCardProps) {
  return (
    <div
      className={cn(
        'rounded-xl border p-3.5 transition-colors',
        active
          ? 'border-brand-300 bg-brand-50/40'
          : field.found
            ? 'border-slate-200 bg-white'
            : 'border-amber-200 bg-amber-50/40',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h5 className="text-sm font-semibold text-slate-900">{field.label}</h5>
        {field.found ? (
          <Badge variant="success">已提取 {field.items.length} 条</Badge>
        ) : (
          <Badge variant="warning">未提及</Badge>
        )}
      </div>

      {field.found ? (
        <ul className="mt-2.5 space-y-2">
          {field.items.map((item, index) => {
            const evidence = field.evidence[index]
            return (
              <li key={index} className="text-xs leading-relaxed">
                <p className="break-words text-slate-800">{item}</p>
                {evidence && (
                  <button
                    type="button"
                    onClick={() => onLocate(evidence.paragraph)}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:text-brand-700"
                  >
                    <Quote className="h-3 w-3" />
                    原文第 {evidence.paragraph} 段 · 定位原文
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-2 text-xs leading-relaxed text-amber-800">
          {field.missingHint}
        </p>
      )}
    </div>
  )
}
