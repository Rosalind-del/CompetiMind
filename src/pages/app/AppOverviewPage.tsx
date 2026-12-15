import { ArrowRight, ShieldCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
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

/** 工作台概览：目录统计 + 实时备赛进度 + 六大模块入口 + 重点赛事分布 */
export default function AppOverviewPage() {
  const { plan, plans, nodes } = usePlanning()
  const { notices, checks } = useAssistant()
  const records = useStoredValue<ProfileRecord[]>(
    STORAGE_KEYS.profileRecords,
    [],
  )
  const projects = useStoredValue<CompetitionProject[]>(
    STORAGE_KEYS.projects,
    [],
  )
  const [today] = useState(() => getTodayISO())

  const groupCounts = useMemo(() => {
    const counts = new Map<FeaturedGroup, number>()
    for (const competition of COMPETITIONS) {
      const group = competition.featured?.group
      if (group) counts.set(group, (counts.get(group) ?? 0) + 1)
    }
    return counts
  }, [])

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

  const stats = [
    {
      label: '竞赛目录',
      value: `${CATALOG_STATS.total}/${CATALOG_STATS.catalogTotal}`,
      hint: '高教学会目录完整覆盖',
    },
    {
      label: '官网已核验',
      value: String(CATALOG_STATS.verified),
      hint: `实测日期 ${COMPETITION_SOURCE.linkCheckedAt}`,
    },
    {
      label: '官网待核验',
      value: String(CATALOG_STATS.pending),
      hint: '保留条目，不编造链接',
    },
    {
      label: '重点补强赛事',
      value: String(CATALOG_STATS.featured),
      hint: '含适合年级、技能、组队与备赛要点',
    },
    {
      label: '我的备赛计划',
      value: String(plan.count),
      hint: '本机保存',
    },
    {
      label: '规划任务进度',
      value:
        taskProgress.total === 0
          ? '—'
          : `${taskProgress.done}/${taskProgress.total}`,
      hint:
        taskProgress.total === 0
          ? '尚未生成规划'
          : `完成率 ${taskProgress.rate}%`,
    },
    {
      label: '近期日历节点',
      value: String(upcomingNodes),
      hint: '未来 30 天内未完成',
    },
    {
      label: '已解析通知',
      value: String(notices.length),
      hint: notices.length === 0 ? '备赛助手 · 尚未解析' : `最近：${notices[0].title}`,
    },
    {
      label: '合规检查记录',
      value: String(checks.length),
      hint:
        checks.length === 0
          ? '备赛助手 · 尚未检查'
          : `最近完成度 ${checks[0].summary.rate}%`,
    },
    {
      label: '竞赛档案记录',
      value: String(records.length),
      hint:
        records.length === 0
          ? '个人竞赛档案 · 暂无记录'
          : `已结项 ${finishedRecords} 条`,
    },
    {
      label: '进行中项目',
      value: String(activeProjects),
      hint:
        projects.length === 0
          ? '竞赛项目管理 · 暂无项目'
          : `共 ${projects.length} 个项目`,
    },
  ]

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <p className="text-xs font-semibold tracking-widest text-brand-600 uppercase">
          {SITE.nameEn} Workspace
        </p>
        <h2 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
          欢迎来到{SITE.name}工作台
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
          {SITE.slogan}
        </p>

        <dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
            >
              <dt className="text-xs text-slate-500">{item.label}</dt>
              <dd className="mt-1 text-2xl font-bold text-slate-900">
                {item.value}
              </dd>
              <p className="mt-1 text-[11px] text-slate-400">{item.hint}</p>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">核心模块</h3>
          <span className="text-xs text-slate-500">
            已实现 {MODULES.filter((m) => m.ready).length} / {MODULES.length}
          </span>
        </div>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            AI 备赛助手 · 多智能体协作
          </h3>
          <Link
            to="/app/assistant"
            className="text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            进入工作台 →
          </Link>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Link
            to="/app/assistant"
            className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
          >
            <p className="text-xs font-semibold text-slate-900">
              1. 文档解析 Agent
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              竞赛通知智能解析，已解析 {notices.length} 份
            </p>
          </Link>
          <Link
            to="/app/assistant"
            className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
          >
            <p className="text-xs font-semibold text-slate-900">
              2. 作品评估 Agent
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              作品合规性检查，已检查 {checks.length} 次
            </p>
          </Link>
          <Link
            to="/app/assistant"
            className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
          >
            <p className="text-xs font-semibold text-slate-900">
              3. 备赛顾问 Agent
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              上下文问答与资料整理
            </p>
          </Link>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          解析结果、检查结论均可一键联动到备赛规划；本阶段为本地规则解析引擎，第四阶段接入大模型时页面无需改动。
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            成长闭环 · 档案与项目
          </h3>
          <span className="text-xs text-slate-500">
            选赛 → 规划 → 备赛 → 项目协作 → 成长档案
          </span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Link
            to="/app/profile"
            className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
          >
            <p className="text-xs font-semibold text-slate-900">
              个人竞赛档案
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              累计参赛记录 {records.length} 条，已结项 {finishedRecords} 条；
              支持归档导入、脱敏示例与 Markdown 导出。
            </p>
          </Link>
          <Link
            to="/app/projects"
            className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
          >
            <p className="text-xs font-semibold text-slate-900">
              竞赛项目管理
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              共 {projects.length} 个项目，进行中 {activeProjects} 个；
              成员分工、任务看板、材料清单与阶段成果归档。
            </p>
          </Link>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          档案与项目数据均保存在本机浏览器，成员一律使用代称，请勿填写真实师生信息。
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            重点补强赛事分布
          </h3>
          <Link
            to="/app/recommend"
            className="text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            去推荐页筛选重点赛事 →
          </Link>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {FEATURED_GROUPS.map((group) => (
            <Badge key={group} variant="outline" className="px-3 py-1.5">
              {group} · {groupCounts.get(group) ?? 0} 项
            </Badge>
          ))}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          重点赛事补充了适合年级、核心技能标签、常见组队形态与备赛准备要点，用于支撑可解释的推荐匹配。
        </p>
      </section>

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
    </div>
  )
}
