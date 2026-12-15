import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { addDays, diffDays } from '@/lib/date'
import { FOUNDATION_LEVELS, PLAN_DISCLAIMER } from '@/lib/planning'
import type { CompetitionPlan, FoundationLevel } from '@/types'

interface PlanGeneratorFormProps {
  competitionName: string
  existing?: CompetitionPlan
  today: string
  generating: boolean
  onGenerate: (params: {
    targetDate: string
    weeklyHours: number
    level: FoundationLevel
  }) => void
}

/** 规划参数表单：目标完成日期（用户自定义）、每周投入、当前基础 */
export function PlanGeneratorForm({
  competitionName,
  existing,
  today,
  generating,
  onGenerate,
}: PlanGeneratorFormProps) {
  const [targetDate, setTargetDate] = useState(
    existing?.targetDate ?? addDays(today, 60),
  )
  const [weeklyHours, setWeeklyHours] = useState(existing?.weeklyHours ?? 8)
  const [level, setLevel] = useState<FoundationLevel>(
    existing?.level ?? 'basic',
  )

  const daysLeft = diffDays(today, targetDate)
  const tooClose = daysLeft < 14

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-base font-semibold text-slate-900">规划参数</h2>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">
        当前竞赛：<span className="font-medium text-slate-700">{competitionName}</span>
      </p>

      <div className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="plan-target-date"
            className="block text-xs font-medium text-slate-700"
          >
            目标完成日期（用户自定义，非官方时间）
          </label>
          <input
            id="plan-target-date"
            type="date"
            value={targetDate}
            min={today}
            onChange={(e) => setTargetDate(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-500"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            {daysLeft >= 0
              ? `距离目标日期还有 ${daysLeft} 天，四阶段按 20% / 40% / 25% / 15% 分配时间。`
              : '目标日期早于今天，请重新选择。'}
          </p>
          {tooClose && daysLeft >= 0 && (
            <p className="mt-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-800">
              目标日期较近，各阶段会被压缩到很少的天数，建议适当延后目标日期。
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="plan-weekly-hours"
              className="text-xs font-medium text-slate-700"
            >
              每周投入时长
            </label>
            <span className="text-xs font-semibold text-brand-700">
              {weeklyHours} 小时/周
            </span>
          </div>
          <input
            id="plan-weekly-hours"
            type="range"
            min={2}
            max={30}
            step={1}
            value={weeklyHours}
            onChange={(e) => setWeeklyHours(Number(e.target.value))}
            className="mt-2 w-full accent-brand-600"
          />
          <div className="mt-1 flex justify-between text-[11px] text-slate-400">
            <span>2</span>
            <span>30</span>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-700">当前基础</p>
          <div className="mt-2 space-y-1.5">
            {FOUNDATION_LEVELS.map((item) => (
              <label
                key={item.value}
                className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs hover:border-brand-300"
              >
                <input
                  type="radio"
                  name="plan-level"
                  value={item.value}
                  checked={level === item.value}
                  onChange={() => setLevel(item.value)}
                  className="mt-0.5 h-3.5 w-3.5 accent-brand-600"
                />
                <span>
                  <span className="font-medium text-slate-800">{item.label}</span>
                  <span className="ml-1.5 text-slate-500">{item.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <Button
        type="button"
        className="mt-5 w-full"
        disabled={generating || daysLeft < 0}
        onClick={() => onGenerate({ targetDate, weeklyHours, level })}
      >
        <Sparkles className="h-4 w-4" />
        {generating
          ? '正在生成…'
          : existing
            ? '重新生成阶段性备赛规划'
            : '生成阶段性备赛规划'}
      </Button>

      {existing && (
        <p className="mt-2 text-[11px] leading-relaxed text-amber-700">
          重新生成会覆盖当前任务清单（含你手动新增的任务），已同步到日历的旧节点会被清理。
        </p>
      )}

      <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
        {PLAN_DISCLAIMER}
      </p>
    </section>
  )
}
