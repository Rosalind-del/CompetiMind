import { useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import {
  computeAbilityDistribution,
  computeCategoryDistribution,
  RECORD_STATUS_LABELS,
} from '@/lib/profile'
import type { ProfileRecord, RecordStatus, StudentProfile } from '@/types'

interface ProfileChartsProps {
  records: ProfileRecord[]
  profile: StudentProfile
}

const STATUS_COLORS: Record<RecordStatus, string> = {
  preparing: '#f59e0b',
  submitted: '#6366f1',
  finished: '#10b981',
}

const STATUS_ORDER: RecordStatus[] = ['preparing', 'submitted', 'finished']

/** 状态构成环形图（纯 SVG，无第三方图表库） */
function StatusDonut({ records }: { records: ProfileRecord[] }) {
  const size = 132
  const stroke = 18
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius

  const counts = STATUS_ORDER.map((status) => ({
    status,
    count: records.filter((record) => record.status === status).length,
  })).filter((item) => item.count > 0)

  const segments = counts.map((item, index) => {
    const length = (item.count / records.length) * circumference
    const offset = counts
      .slice(0, index)
      .reduce(
        (sum, prev) => sum + (prev.count / records.length) * circumference,
        0,
      )
    return (
      <circle
        key={item.status}
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={STATUS_COLORS[item.status]}
        strokeWidth={stroke}
        strokeDasharray={`${length} ${circumference - length}`}
        strokeDashoffset={-offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    )
  })

  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label="参赛记录状态构成"
        className="shrink-0"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#f1f5f9"
          strokeWidth={stroke}
        />
        {segments}
        <text
          x="50%"
          y="50%"
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-slate-900 text-2xl font-bold"
        >
          {records.length}
        </text>
      </svg>
      <ul className="min-w-0 space-y-2">
        {STATUS_ORDER.map((status) => {
          const count = records.filter((record) => record.status === status).length
          const percent =
            records.length === 0 ? 0 : Math.round((count / records.length) * 100)
          return (
            <li key={status} className="flex items-center gap-2 text-xs">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: STATUS_COLORS[status] }}
              />
              <span className="text-slate-600">{RECORD_STATUS_LABELS[status]}</span>
              <span className="font-semibold text-slate-900">{count}</span>
              <span className="text-slate-400">{percent}%</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** 轻量化可视化：参赛类别分布 + 个人能力成长标签分布（纯 Tailwind / SVG） */
export function ProfileCharts({ records, profile }: ProfileChartsProps) {
  const categories = useMemo(() => computeCategoryDistribution(records), [records])
  const abilities = useMemo(
    () => computeAbilityDistribution(records, profile),
    [records, profile],
  )
  const maxCategory = categories[0]?.count ?? 1
  const maxAbility = abilities[0]?.count ?? 1

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* ① 参赛类别分布 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            参赛类别分布
          </h3>
          <Badge variant="neutral">共 {records.length} 条记录</Badge>
        </div>

        {records.length === 0 ? (
          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            暂无参赛记录。新增记录或一键归档导入后，这里会展示类别分布与状态构成。
          </p>
        ) : (
          <>
            <ul className="mt-4 space-y-2.5">
              {categories.map((item) => (
                <li key={item.label} className="flex items-center gap-3">
                  <span className="w-24 shrink-0 truncate text-xs text-slate-600 sm:w-28">
                    {item.label}
                  </span>
                  <span className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <span
                      className="bg-brand-gradient block h-full rounded-full"
                      style={{
                        width: `${Math.max(8, Math.round((item.count / maxCategory) * 100))}%`,
                      }}
                    />
                  </span>
                  <span className="w-16 shrink-0 text-right text-xs font-semibold text-slate-700">
                    {item.count} 条 · {item.percent}%
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="mb-3 text-xs font-medium text-slate-600">
                状态构成
              </p>
              <StatusDonut records={records} />
            </div>
          </>
        )}
      </section>

      {/* ② 个人能力成长标签分布 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            个人能力成长标签分布
          </h3>
          <Badge variant="neutral">共 {abilities.length} 个标签</Badge>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          自动汇总自参赛记录的能力标签与学生画像中的技能标签；标签为个人自评与平台整理，仅供参考。
        </p>

        {abilities.length === 0 ? (
          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            暂无能力标签。可在参赛记录中填写能力标签，或到智能竞赛推荐页完善学生画像。
          </p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {abilities.slice(0, 10).map((item) => (
              <li key={item.label} className="flex items-center gap-3">
                <span className="w-24 shrink-0 truncate text-xs text-slate-600 sm:w-28">
                  {item.label}
                </span>
                <span className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <span
                    className="block h-full rounded-full bg-violet-500"
                    style={{
                      width: `${Math.max(8, Math.round((item.count / maxAbility) * 100))}%`,
                    }}
                  />
                </span>
                <span className="w-24 shrink-0 text-right text-[11px] text-slate-500">
                  记录 {item.recordCount}
                  {item.fromProfile ? ' · 画像' : ''}
                </span>
              </li>
            ))}
          </ul>
        )}

        {abilities.length > 10 && (
          <p className="mt-3 text-[11px] text-slate-400">
            仅展示出现次数最多的前 10 个标签，共 {abilities.length} 个。
          </p>
        )}
      </section>
    </div>
  )
}
