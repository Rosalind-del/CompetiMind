import {
  ArrowRight,
  BookOpen,
  Bot,
  CircleAlert,
  CircleCheck,
  ListChecks,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { SITE } from '@/config/site'
import {
  CATALOG_STATS,
  COMPETITIONS,
  COMPETITION_SOURCE,
} from '@/data/competitions'
import { MODULES } from '@/data/modules'
import { useAssistant } from '@/hooks/useAssistant'
import { usePlanning } from '@/hooks/usePlanning'
import { useStoredValue } from '@/hooks/useStoredValue'
import { getTodayISO, addDays } from '@/lib/date'
import {
  clearWorkspaceData,
  DEMO_DATA_NOTE,
  loadFullDemoData,
  type DemoLoadResult,
} from '@/lib/demoData'
import { useEngineStatus } from '@/lib/engineStatus'
import { STORAGE_KEYS } from '@/lib/storage'
import type {
  CompetitionProject,
  FeaturedGroup,
  ProfileRecord,
} from '@/types'

const FEATURED_GROUPS: FeaturedGroup[] = [
  '数学建模',
  '人工智能与计算机',
  '大数据与数据分析',
  '创新创业',
  '综合学科',
]

interface Feedback {
  type: 'success' | 'error'
  text: string
}

interface OverviewContentProps {
  loading: boolean
  confirmClear: boolean
  feedback: Feedback | null
  onLoadDemo: () => void
  onClear: () => void
  onCancelClear: () => void
}

/** 纯 SVG 环形进度仪（不引入任何图表库） */
function ProgressRing({ rate }: { rate: number }) {
  const radius = 52
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, rate))
  const offset = circumference * (1 - clamped / 100)

  return (
    <div className="relative h-36 w-36 shrink-0">
      <svg
        viewBox="0 0 128 128"
        className="h-full w-full -rotate-90"
        role="img"
        aria-label={`备赛任务总体完成度 ${clamped}%`}
      >
        <defs>
          <linearGradient id="overview-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#a5b4fc" />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>
        </defs>
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="10"
        />
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke="url(#overview-ring)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-2xl font-bold text-white">{clamped}%</p>
          <p className="mt-0.5 text-[11px] text-brand-100">任务完成度</p>
        </div>
      </div>
    </div>
  )
}

/** KPI 卡片：柔和主题色图标底色 + 简明副指标 */
interface KpiCardProps {
  icon: ReactNode
  tone: 'brand' | 'violet' | 'sky' | 'emerald'
  label: string
  value: string
  unit?: string
  metrics: string[]
  to: string
}

const KPI_TONES: Record<KpiCardProps['tone'], string> = {
  brand: 'bg-brand-50 text-brand-600',
  violet: 'bg-violet-50 text-violet-600',
  sky: 'bg-sky-50 text-sky-600',
  emerald: 'bg-emerald-50 text-emerald-600',
}

function KpiCard({ icon, tone, label, value, unit, metrics, to }: KpiCardProps) {
  return (
    <Link
      to={to}
      className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md hover:shadow-brand-500/5"
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${KPI_TONES[tone]}`}
        >
          {icon}
        </span>
        <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-500" />
      </div>
      <p className="mt-4 text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 flex items-baseline gap-1">
        <span className="text-2xl font-bold tracking-tight text-slate-900">
          {value}
        </span>
        {unit && <span className="text-xs text-slate-400">{unit}</span>}
      </p>
      <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3">
        {metrics.map((metric) => (
          <li key={metric} className="text-[11px] leading-relaxed text-slate-500">
            {metric}
          </li>
        ))}
      </ul>
    </Link>
  )
}

/**
 * v1.1：工作台概览内容区。
 *
 * 设计判断：同学内测反馈「白底灰框卡片较多、排版略显单一」，
 * 因此把原先 10 张雷同纯数字白卡重构为：
 * 1) 品牌蓝紫渐变指挥舱 Banner（主视觉焦点 + 完成度环形仪）；
 * 2) 4 张高辨识度核心 KPI 卡片（主题色图标底色 + 副指标）；
 * 3) 左右不对称双栏（左 7 列六大模块入口，右 5 列多智能体动线 + 重点赛事分布）。
 */
function OverviewContent({
  loading,
  confirmClear,
  feedback,
  onLoadDemo,
  onClear,
  onCancelClear,
}: OverviewContentProps) {
  const { plan, plans, nodes } = usePlanning()
  const { notices, checks, messages } = useAssistant()
  const records = useStoredValue<ProfileRecord[]>(
    STORAGE_KEYS.profileRecords,
    [],
  )
  const projects = useStoredValue<CompetitionProject[]>(
    STORAGE_KEYS.projects,
    [],
  )
  const [today] = useState(() => getTodayISO())
  const engine = useEngineStatus()

  const groupCounts = useMemo(() => {
    const counts = new Map<FeaturedGroup, number>()
    for (const competition of COMPETITIONS) {
      const group = competition.featured?.group
      if (group) counts.set(group, (counts.get(group) ?? 0) + 1)
    }
    return counts
  }, [])

  const maxGroupCount = useMemo(
    () => Math.max(1, ...FEATURED_GROUPS.map((group) => groupCounts.get(group) ?? 0)),
    [groupCounts],
  )

  /** 规划任务完成进度（跨所有已生成规划） */
  const taskProgress = useMemo(() => {
    const all = Object.values(plans).flatMap((item) => item.tasks)
    const done = all.filter((task) => task.status === 'done').length
    return {
      total: all.length,
      done,
      rate: all.length === 0 ? 0 : Math.round((done / all.length) * 100),
    }
  }, [plans])

  /** 近期（未来 30 天内）未完成的日历节点 */
  const upcomingNodes = useMemo(
    () =>
      nodes.filter(
        (node) => !node.done && node.date >= today && node.date <= addDays(today, 30),
      ).length,
    [nodes, today],
  )

  /** 个人竞赛档案：已结项记录数 */
  const finishedRecords = useMemo(
    () => records.filter((record) => record.status === 'finished').length,
    [records],
  )

  /** 竞赛项目管理：进行中（未结项）项目数 */
  const activeProjects = useMemo(
    () => projects.filter((project) => project.phase !== 'archived').length,
    [projects],
  )

  const agentRecords = notices.length + checks.length + messages.length
  const advisorTurns = Math.ceil(messages.length / 2)

  /** v1.2：首次访问（工作台全部数据为空）时展示轻量引导，有数据后自动隐藏 */
  const isEmptyWorkspace =
    notices.length === 0 &&
    checks.length === 0 &&
    messages.length === 0 &&
    records.length === 0 &&
    projects.length === 0 &&
    Object.keys(plans).length === 0 &&
    nodes.length === 0 &&
    plan.count === 0

  const agentFlow = [
    {
      name: '1. 文档解析',
      detail: `已解析 ${notices.length} 份通知`,
    },
    {
      name: '2. 作品评估',
      detail: `已检查 ${checks.length} 次`,
    },
    {
      name: '3. 备赛顾问',
      detail: advisorTurns > 0 ? `已对话 ${advisorTurns} 轮` : '上下文问答与选题建议',
    },
  ]

  return (
    <>
      {/* 顶部：品牌蓝紫渐变指挥舱 Banner */}
      <section className="bg-brand-gradient relative overflow-hidden rounded-3xl p-6 text-white shadow-lg shadow-brand-500/20 sm:p-8">
        {/* 柔和装饰光晕 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -left-16 h-56 w-56 rounded-full bg-white/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -bottom-24 h-64 w-64 rounded-full bg-violet-300/25 blur-3xl"
        />

        <div className="relative grid items-center gap-8 lg:grid-cols-12">
          {/* 左：欢迎语 + 定位 + 核心按钮 */}
          <div className="min-w-0 lg:col-span-8">
            <p className="text-xs font-semibold tracking-widest text-brand-100 uppercase">
              {SITE.nameEn} Workspace
            </p>
            <h2 className="mt-2 text-xl font-bold text-white sm:text-2xl">
              欢迎来到{SITE.name}工作台
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-brand-50">
              {SITE.slogan}六大模块共用一份工作台数据，从选赛、规划到备赛与沉淀，全程可追溯。
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onLoadDemo}
                disabled={loading}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-brand-700 shadow-sm transition-colors hover:bg-white/95 disabled:pointer-events-none disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {loading ? '正在加载演示数据…' : '一键加载全套脱敏演示数据'}
              </button>

              {confirmClear ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onClear}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/40 bg-rose-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-rose-600/90"
                  >
                    <RotateCcw className="h-4 w-4" />
                    确认清空全部工作台数据
                  </button>
                  <button
                    type="button"
                    onClick={onCancelClear}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/35 bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/20"
                  >
                    取消
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onClear}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/35 bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/20"
                >
                  <RotateCcw className="h-4 w-4" />
                  清空工作台数据
                </button>
              )}
            </div>

            <p className="mt-3 text-xs leading-relaxed text-brand-100">
              {DEMO_DATA_NOTE}
            </p>

            {isEmptyWorkspace && (
              <p className="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3 py-2 text-xs leading-relaxed text-white backdrop-blur-xs">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>
                  首次访问？点此一键加载脱敏演示数据，或前往{' '}
                  <Link
                    to="/app/assistant"
                    className="font-semibold underline underline-offset-2 hover:text-brand-50"
                  >
                    AI 备赛助手
                  </Link>{' '}
                  体验多智能体全自动接力。
                </span>
              </p>
            )}

            {feedback && (
              <div
                role="status"
                className={
                  feedback.type === 'success'
                    ? 'mt-4 flex items-start gap-2 rounded-xl border border-white/30 bg-white/15 p-3 text-xs leading-relaxed text-white backdrop-blur-xs'
                    : 'mt-4 flex items-start gap-2 rounded-xl border border-rose-200/50 bg-rose-950/30 p-3 text-xs leading-relaxed text-rose-50'
                }
              >
                {feedback.type === 'success' ? (
                  <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}
          </div>

          {/* 右：完成度环形仪 + 智能体与工作区状态摘要 */}
          <div className="flex flex-col items-center gap-4 sm:flex-row lg:col-span-4 lg:justify-end">
            <ProgressRing rate={taskProgress.rate} />
            <div className="min-w-0 space-y-2 text-center sm:text-left">
              <p className="text-xs font-semibold text-brand-100">备赛任务总体完成度</p>
              <p className="text-sm font-semibold text-white">
                {taskProgress.total === 0
                  ? '尚未生成规划任务'
                  : `${taskProgress.done}/${taskProgress.total} 项已完成`}
              </p>
              <div className="space-y-1.5 pt-1">
                <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white">
                  <Bot className="h-3 w-3" />
                  {engine.engineLabel}
                </p>
                <p className="block text-[11px] leading-relaxed text-brand-100">
                  {engine.persistLabel}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 中部：4 张高辨识度核心 KPI 卡片 */}
      <section>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">核心指标</h3>
          <span className="text-xs text-slate-500">
            规划 {Object.keys(plans).length} 项 · 备赛计划 {plan.count} 项
          </span>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            icon={<BookOpen className="h-5 w-5" />}
            tone="brand"
            label="竞赛目录"
            value={`${CATALOG_STATS.total}/${CATALOG_STATS.catalogTotal}`}
            unit="项"
            metrics={[
              `官网已核验 ${CATALOG_STATS.verified} 项 · 待核验 ${CATALOG_STATS.pending} 项`,
              `重点补强赛事 ${CATALOG_STATS.featured} 项（实测 ${COMPETITION_SOURCE.linkCheckedAt}）`,
            ]}
            to="/app/recommend"
          />
          <KpiCard
            icon={<ListChecks className="h-5 w-5" />}
            tone="violet"
            label="规划任务与日历"
            value={
              taskProgress.total === 0
                ? '—'
                : `${taskProgress.done}/${taskProgress.total}`
            }
            unit={taskProgress.total === 0 ? undefined : '项'}
            metrics={[
              taskProgress.total === 0
                ? '尚未生成规划，可前往 AI 竞赛规划生成'
                : `任务完成率 ${taskProgress.rate}%`,
              `未来 30 天未完成节点 ${upcomingNodes} 个`,
            ]}
            to="/app/planning"
          />
          <KpiCard
            icon={<Bot className="h-5 w-5" />}
            tone="sky"
            label="多智能体分析记录"
            value={String(agentRecords)}
            unit="条"
            metrics={[
              `已解析通知 ${notices.length} 份 · 合规检查 ${checks.length} 次`,
              `备赛顾问问答 ${advisorTurns} 轮`,
            ]}
            to="/app/assistant"
          />
          <KpiCard
            icon={<Trophy className="h-5 w-5" />}
            tone="emerald"
            label="成长档案与项目"
            value={String(records.length)}
            unit="条记录"
            metrics={[
              `已结项 ${finishedRecords} 条`,
              `竞赛项目 ${projects.length} 个 · 进行中 ${activeProjects} 个`,
            ]}
            to="/app/profile"
          />
        </div>
      </section>

      {/* 下方：左右不对称双栏（左 7 六大模块，右 5 智能体动线 + 重点赛事分布） */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* 左 7 列：六大核心模块入口 */}
        <section className="lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">核心模块</h3>
            <span className="text-xs text-slate-500">
              已实现 {MODULES.filter((m) => m.ready).length} / {MODULES.length}
            </span>
          </div>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {MODULES.map((m) => {
              const Icon = m.icon
              return (
                <li key={m.id}>
                  <Link
                    to={m.path}
                    className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md hover:shadow-brand-500/5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="bg-brand-gradient grid h-10 w-10 place-items-center rounded-xl text-white">
                        <Icon className="h-5 w-5" />
                      </span>
                      <Badge variant={m.ready ? 'success' : 'neutral'}>
                        {m.ready ? '已实现' : `${m.stage}实现`}
                      </Badge>
                    </div>
                    <h4 className="mt-4 text-base font-semibold text-slate-900 group-hover:text-brand-700">
                      {m.name}
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {m.tagline}
                    </p>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand-600">
                      {m.ready ? '进入模块' : '查看模块骨架'}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>

        {/* 右 5 列：多智能体快捷闭环动线 + 重点赛事分布 */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                多智能体快捷闭环
              </h3>
              <Link
                to="/app/assistant"
                className="text-xs font-semibold text-brand-600 hover:text-brand-700"
              >
                进入工作台 →
              </Link>
            </div>

            <ol className="mt-4 space-y-2">
              {agentFlow.map((agent, index) => (
                <li key={agent.name}>
                  <Link
                    to="/app/assistant"
                    className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
                  >
                    <span className="bg-brand-gradient grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-slate-900">
                        {agent.name}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-slate-500">
                        {agent.detail}
                      </span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                  </Link>
                </li>
              ))}
            </ol>

            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              三个智能体共享同一份工作台数据：{engine.llmReady
                ? `已配置密钥，优先走 ${engine.brand} 大模型，`
                : '当前未配置密钥，使用本地规则引擎，'}
              未配置或请求失败时自动降级；解析结果、检查结论均可一键联动到备赛规划。
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                15 项重点赛事分布
              </h3>
              <Link
                to="/app/recommend"
                className="text-xs font-semibold text-brand-600 hover:text-brand-700"
              >
                去筛选 →
              </Link>
            </div>

            <ul className="mt-4 space-y-3">
              {FEATURED_GROUPS.map((group) => {
                const count = groupCounts.get(group) ?? 0
                const width = Math.round((count / maxGroupCount) * 100)
                return (
                  <li key={group}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{group}</span>
                      <span className="text-slate-500">{count} 项</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="bg-brand-gradient h-full rounded-full transition-all"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>

            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              重点赛事补充了适合年级、核心技能标签、常见组队形态与备赛准备要点，用于支撑可解释的推荐匹配。
            </p>
          </section>
        </div>
      </div>

      {/* 数据真实性约定（保持不变，全宽收尾） */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          数据真实性约定
        </h3>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600">
          <li>
            收录范围以{COMPETITION_SOURCE.catalogName}为基准，序号 1–84 完整覆盖。
          </li>
          <li>
            官网链接按实测结果标记：已核验 {CATALOG_STATS.verified} 项，待核验{' '}
            {CATALOG_STATS.pending} 项；待核验条目保留在目录中，不替换为其他链接。
          </li>
          <li>
            学科标签与重点赛事的备赛建议为平台整理，页面已标注"仅供参考"；报名时间、比赛时间、难度与获奖数据在核实官方公告前不展示。
          </li>
        </ul>
      </section>
    </>
  )
}

/** 工作台概览：渐变指挥舱 Banner + 4 张核心 KPI + 左右不对称双栏 */
export default function AppOverviewPage() {
  const [reloadKey, setReloadKey] = useState(0)
  const [loading, setLoading] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  const handleLoadDemo = async () => {
    if (loading) return
    setLoading(true)
    setConfirmClear(false)
    try {
      const result: DemoLoadResult = await loadFullDemoData()
      setReloadKey((key) => key + 1)
      setFeedback({
        type: 'success',
        text: `已加载全套脱敏演示数据：${result.competitions} 项竞赛规划共 ${result.planTasks} 条任务、${result.calendarNodes} 个日历节点、${result.notices} 份通知解析、${result.checks} 份合规检查报告、${result.messages} 条顾问问答、${result.records} 条档案记录、${result.projects} 个示例项目（已写入持久化存储）。`,
      })
    } catch (error) {
      setFeedback({
        type: 'error',
        text: `演示数据加载失败：${error instanceof Error ? error.message : '未知错误'}`,
      })
    } finally {
      setLoading(false)
    }
  }

  const handleClear = () => {
    if (!confirmClear) {
      setConfirmClear(true)
      setFeedback(null)
      return
    }
    clearWorkspaceData()
    setConfirmClear(false)
    setReloadKey((key) => key + 1)
    setFeedback({
      type: 'success',
      text: '已清空工作台数据，可重新录入或再次一键加载演示数据。',
    })
  }

  return (
    <div className="space-y-8">
      <OverviewContent
        key={reloadKey}
        loading={loading}
        confirmClear={confirmClear}
        feedback={feedback}
        onLoadDemo={() => void handleLoadDemo()}
        onClear={handleClear}
        onCancelClear={() => setConfirmClear(false)}
      />
    </div>
  )
}
