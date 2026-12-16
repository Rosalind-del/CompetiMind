import {
  ArrowRight,
  CalendarPlus,
  Compass,
  ListChecks,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AgentLiveStatus } from '@/components/assistant/AgentLiveStatus'
import { CompetitionPickerDialog } from '@/components/planning/CompetitionPickerDialog'
import { PlanGeneratorForm } from '@/components/planning/PlanGeneratorForm'
import { StageTaskBoard } from '@/components/planning/StageTaskBoard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getCompetitionById } from '@/data/competitions'
import { SAMPLE_PLAN_NOTE } from '@/data/samplePlan'
import { usePlanning } from '@/hooks/usePlanning'
import { useEngineStatus } from '@/lib/engineStatus'
import { LLM_NOT_CONFIGURED_NOTE } from '@/lib/llmStatus'
import { cn } from '@/lib/cn'
import { formatFullDate, getTodayISO } from '@/lib/date'
import {
  computePlanProgress,
  generateStagePlan,
  PLAN_DISCLAIMER,
  type PlanGenerationMeta,
} from '@/lib/planning'
import type { FoundationLevel } from '@/types'

/**
 * 模块 2.2：AI 竞赛规划。
 * 读取模块 2.1 的「我的备赛计划」与「学生画像」，用规则引擎生成四阶段备赛任务，
 * 并可一键同步节点到竞赛日历。
 */
export default function PlanningPage() {
  const {
    profile,
    plan,
    plans,
    savePlan,
    updateTask,
    addTask,
    deleteTask,
    syncToCalendar,
    loadSamplePlans,
  } = usePlanning()

  const [today] = useState(() => getTodayISO())
  const engine = useEngineStatus()
  const llmModel = engine.llmModel
  const [selectedId, setSelectedId] = useState<string | null>(
    () => plan.items[0]?.competitionId ?? null,
  )
  const [pickerOpen, setPickerOpen] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  /** 本次生成实际使用的引擎与降级提示 */
  const [lastMeta, setLastMeta] = useState<PlanGenerationMeta | null>(null)

  const activeCompetition = selectedId
    ? getCompetitionById(selectedId)
    : undefined
  const activePlan = selectedId ? plans[selectedId] : undefined
  const progress = activePlan ? computePlanProgress(activePlan.tasks) : null

  const hasAnything =
    plan.items.length > 0 || Object.keys(plans).length > 0

  const handleSelect = (competitionId: string) => {
    setSelectedId(competitionId)
    setMessage(null)
    if (!plan.ids.has(competitionId)) plan.toggle(competitionId)
  }

  const handleGenerate = async (params: {
    targetDate: string
    weeklyHours: number
    level: FoundationLevel
  }) => {
    if (!activeCompetition) return
    setGenerating(true)
    setMessage(null)
    try {
      let meta: PlanGenerationMeta = { generator: 'rule' }
      const tasks = await generateStagePlan(
        {
          competition: activeCompetition,
          profile,
          targetDate: params.targetDate,
          weeklyHours: params.weeklyHours,
          level: params.level,
          today,
        },
        undefined,
        (result) => {
          meta = result
        },
      )
      setLastMeta(meta)
      const now = new Date().toISOString()
      savePlan({
        competitionId: activeCompetition.id,
        targetDate: params.targetDate,
        weeklyHours: params.weeklyHours,
        level: params.level,
        tasks,
        createdAt: activePlan?.createdAt ?? now,
        updatedAt: now,
        isSample: false,
        generator: meta.generator,
      })
      const engine =
        meta.generator === 'llm'
          ? `大模型生成（${llmModel ?? '已配置模型'}）`
          : '规则引擎生成'
      setMessage(
        `已为「${activeCompetition.name}」生成 ${tasks.length} 条分阶段任务（${engine}），建议截止日期均从你设置的目标日期倒推。${meta.note ? ` ${meta.note}` : ''}`,
      )
    } finally {
      setGenerating(false)
    }
  }

  const handleSync = () => {
    if (!activeCompetition || !activePlan) return
    const result = syncToCalendar(activeCompetition.id)
    setMessage(
      `已同步到竞赛日历：新增 ${result.added} 条，更新 ${result.updated} 条（按任务去重，重复同步不会产生重复节点）。`,
    )
  }

  const handleLoadSample = async () => {
    setLoadingSample(true)
    setMessage(null)
    try {
      const created = await loadSamplePlans()
      if (created.length > 0) setSelectedId(created[0])
      setMessage(
        created.length > 0
          ? `已加载 ${created.length} 份脱敏虚构示例备赛计划，并同步了示例节点到竞赛日历。`
          : '示例竞赛已存在规划，未覆盖你已有的规划；可直接在左侧选择竞赛查看。',
      )
    } finally {
      setLoadingSample(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* 页面说明 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-slate-900">AI 竞赛规划</h2>
          <Badge variant={engine.engineTone === 'llm' ? 'default' : 'neutral'}>
            {engine.engineTone === 'llm' ? `大模型生成 · ${llmModel ?? '已配置模型'}` : '规则引擎生成'}
          </Badge>
          <Badge variant="neutral">四阶段任务清单</Badge>
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          读取「我的备赛计划」与「学生画像」，结合竞赛分类与 15 项重点赛事要点，
          生成「前期准备与选题 → 核心方案与实现 → 成果打磨与文档 → 答辩演练与提交检查」
          四阶段任务清单。所有日期都从你设置的目标完成日期倒推，
          <span className="font-medium text-slate-900">
            不是主办方官方报名或比赛时间
          </span>
          。
        </p>
        {engine.backendStatus === 'online' && !engine.llmReady && (
          <p className="mt-3 max-w-3xl rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
            {LLM_NOT_CONFIGURED_NOTE}
          </p>
        )}
      </section>

      {message && (
        <p className="rounded-xl border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs leading-relaxed text-brand-800">
          {message}
        </p>
      )}

      {/* v1.1：点击生成后立即展示执行步骤卡片并滚入可视区，消除等待大模型的静止感 */}
      {generating && (
        <AgentLiveStatus
          title="智能体正在执行步骤 · 项目规划"
          steps={
            engine.llmReady
              ? [
                  '读取备赛计划、学生画像与竞赛要点',
                  `调用 ${engine.brand} 生成四阶段任务`,
                  '校验阶段时间窗与建议截止日期',
                  '结构化组装任务清单并写入规划',
                ]
              : [
                  '读取备赛计划、学生画像与竞赛要点',
                  '本地规则引擎拼装四阶段任务',
                  '校验阶段时间窗与建议截止日期',
                  '结构化组装任务清单并写入规划',
                ]
          }
          hint={
            engine.llmReady
              ? '大模型响应通常需要数秒，请稍候；失败会自动降级为规则引擎，功能不受影响。'
              : '当前为规则引擎保底模式，结果即时生成。'
          }
        />
      )}

      {!hasAnything ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <span className="bg-brand-gradient mx-auto grid h-12 w-12 place-items-center rounded-xl text-white">
            <ListChecks className="h-6 w-6" />
          </span>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            还没有备赛计划
          </h3>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
            规划基于「我的备赛计划」中的竞赛展开。你可以去智能竞赛推荐挑选适合的赛事，
            也可以直接加载一份脱敏虚构示例备赛计划，或从 84 项目录中任选一项竞赛开始规划。
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button asChild>
              <Link to="/app/recommend">
                <Compass className="h-4 w-4" />
                前往智能竞赛推荐
              </Link>
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={loadingSample}
              onClick={handleLoadSample}
            >
              <Sparkles className="h-4 w-4" />
              {loadingSample ? '正在加载…' : '加载脱敏虚构示例备赛计划'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPickerOpen(true)}
            >
              从 84 项目录选择竞赛
            </Button>
          </div>
          <p className="mx-auto mt-5 max-w-2xl text-[11px] leading-relaxed text-slate-400">
            {SAMPLE_PLAN_NOTE}
          </p>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* 左侧：选择竞赛 + 参数 + 画像 */}
          <div className="space-y-6 lg:col-span-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  选择竞赛
                </h2>
                <Badge variant="neutral">备赛计划 {plan.count} 项</Badge>
              </div>

              {plan.items.length === 0 ? (
                <p className="mt-3 text-xs leading-relaxed text-slate-500">
                  备赛计划为空，可从目录直接选择竞赛，或前往智能竞赛推荐添加。
                </p>
              ) : (
                <ul className="mt-3 space-y-1.5">
                  {plan.items.map((item) => {
                    const competition = getCompetitionById(item.competitionId)
                    if (!competition) return null
                    const hasPlan = Boolean(plans[competition.id])
                    const active = competition.id === selectedId
                    return (
                      <li key={competition.id}>
                        <button
                          type="button"
                          onClick={() => handleSelect(competition.id)}
                          className={cn(
                            'flex w-full items-start justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors',
                            active
                              ? 'border-brand-300 bg-brand-50/70'
                              : 'border-slate-200 hover:border-brand-200 hover:bg-slate-50',
                          )}
                        >
                          <span className="min-w-0">
                            <span className="block text-xs font-medium leading-snug text-slate-900">
                              {competition.name}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-slate-500">
                              {competition.category} · 目录 #{competition.catalogIndex}
                            </span>
                          </span>
                          <span className="shrink-0">
                            {hasPlan ? (
                              <Badge variant="success">已规划</Badge>
                            ) : (
                              <Badge variant="outline">未规划</Badge>
                            )}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}

              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPickerOpen(true)}
                >
                  从 84 项目录选择
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={loadingSample}
                  onClick={handleLoadSample}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {loadingSample ? '加载中…' : '加载示例计划'}
                </Button>
              </div>
              <Link
                to="/app/recommend"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
              >
                去智能竞赛推荐调整备赛计划
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </section>

            {activeCompetition && (
              <PlanGeneratorForm
                key={activeCompetition.id}
                competitionName={activeCompetition.name}
                existing={activePlan}
                today={today}
                generating={generating}
                onGenerate={handleGenerate}
              />
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  <UserRound className="h-4 w-4 text-brand-600" />
                  学生画像
                </h2>
                <Link
                  to="/app/recommend"
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  去修改
                </Link>
              </div>
              <dl className="mt-3 space-y-2 text-xs text-slate-600">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">专业方向</dt>
                  <dd className="font-medium text-slate-800">
                    {profile.majorName
                      ? `${profile.majorName}（${profile.major}）`
                      : profile.major}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">年级</dt>
                  <dd className="font-medium text-slate-800">{profile.grade}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">每周可投入</dt>
                  <dd className="font-medium text-slate-800">
                    {profile.weeklyHours} 小时/周
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">技能标签</dt>
                  <dd className="mt-1 flex flex-wrap gap-1">
                    {profile.skills.length === 0 ? (
                      <span className="text-slate-400">未填写</span>
                    ) : (
                      profile.skills.map((skill) => (
                        <Badge key={skill} variant="outline">
                          {skill}
                        </Badge>
                      ))
                    )}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                画像用于判断技能短板并生成补齐任务；画像与计划按「{engine.persistLabel}」保存。
              </p>
            </section>
          </div>

          {/* 右侧：规划结果 */}
          <div className="space-y-4 lg:col-span-8">
            {!activeCompetition ? (
              <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  请在左侧选择一项竞赛
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  选中后即可设置目标日期并生成阶段性备赛规划。
                </p>
              </section>
            ) : !activePlan ? (
              <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  「{activeCompetition.name}」尚未生成规划
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  在左侧设置目标完成日期、每周投入与当前基础后，点击「生成阶段性备赛规划」。
                </p>
              </section>
            ) : (
              <>
                <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-slate-900">
                          {activeCompetition.name}
                        </h3>
                        {activePlan.isSample && (
                          <Badge variant="warning">虚构演示数据</Badge>
                        )}
                        <Badge
                          variant={activePlan.generator === 'llm' ? 'default' : 'outline'}
                        >
                          {activePlan.generator === 'llm'
                            ? '大模型生成'
                            : '规则引擎生成'}
                        </Badge>
                        <Badge variant="outline">
                          {activeCompetition.category}
                        </Badge>
                        {activeCompetition.featured && (
                          <Badge variant="success">重点赛事</Badge>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                        目标完成日期：
                        <span className="font-medium text-slate-700">
                          {formatFullDate(activePlan.targetDate)}
                        </span>
                        （用户自定义，非官方时间）· 每周投入 {activePlan.weeklyHours}{' '}
                        小时 · 生成于 {formatFullDate(activePlan.createdAt.slice(0, 10))}
                      </p>
                    </div>
                    <Button type="button" variant="secondary" size="sm" onClick={handleSync}>
                      <CalendarPlus className="h-4 w-4" />
                      一键同步节点到竞赛日历
                    </Button>
                  </div>

                  {activePlan.isSample && (
                    <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                      {SAMPLE_PLAN_NOTE}
                    </p>
                  )}

                  {lastMeta?.note && (
                    <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                      {lastMeta.note}
                    </p>
                  )}

                  {/* 整体进度 */}
                  {progress && (
                    <div className="mt-5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">
                          整体进度
                        </span>
                        <span className="font-semibold text-brand-700">
                          {progress.done}/{progress.total} 项已完成 ·{' '}
                          {progress.rate}%
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="bg-brand-gradient h-full rounded-full transition-all"
                          style={{ width: `${progress.rate}%` }}
                        />
                      </div>

                      <dl className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                        {progress.stages.map((stage, index) => (
                          <div
                            key={stage.key}
                            className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                          >
                            <dt className="text-[11px] text-slate-500">
                              阶段 {index + 1} · {stage.name}
                            </dt>
                            <dd className="mt-1 text-sm font-semibold text-slate-900">
                              {stage.done}/{stage.total}
                              <span className="ml-1.5 text-xs font-normal text-slate-500">
                                {stage.rate}%
                              </span>
                            </dd>
                            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-200/70">
                              <div
                                className="bg-brand-gradient h-full rounded-full"
                                style={{ width: `${stage.rate}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}

                  <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
                    {PLAN_DISCLAIMER}
                  </p>
                </section>

                <StageTaskBoard
                  plan={activePlan}
                  today={today}
                  onUpdateTask={(taskId, patch) =>
                    updateTask(activeCompetition.id, taskId, patch)
                  }
                  onDeleteTask={(taskId) =>
                    deleteTask(activeCompetition.id, taskId)
                  }
                  onAddTask={(task) => addTask(activeCompetition.id, task)}
                />
              </>
            )}
          </div>
        </div>
      )}

      <CompetitionPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        selectedId={selectedId}
        onSelect={handleSelect}
      />
    </div>
  )
}
