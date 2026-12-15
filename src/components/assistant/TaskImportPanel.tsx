import { ListPlus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getCompetitionById } from '@/data/competitions'
import type { CompetitionPlan, PlanStageKey } from '@/types'

export interface ImportItem {
  title: string
  detail: string
}

interface TaskImportPanelProps {
  /** 可选的目标规划（来自 usePlanning） */
  plans: CompetitionPlan[]
  /** 待导入的任务条目 */
  items: ImportItem[]
  /** 导入到哪个阶段 */
  stage: PlanStageKey
  buttonLabel: string
  onImport: (
    competitionId: string,
    items: ImportItem[],
    stage: PlanStageKey,
  ) => { added: number; skipped: number }
}

/** 把通知材料清单 / 合规缺失项导入备赛规划（按标题去重，避免重复导入） */
export function TaskImportPanel({
  plans,
  items,
  stage,
  buttonLabel,
  onImport,
}: TaskImportPanelProps) {
  const [selectedId, setSelectedId] = useState<string>('')
  const [message, setMessage] = useState<string | null>(null)

  const activeId = selectedId || plans[0]?.competitionId || ''
  const activePlan = plans.find((plan) => plan.competitionId === activeId)

  const pending = useMemo(() => {
    if (!activePlan) return items
    const existing = new Set(activePlan.tasks.map((task) => task.title))
    return items.filter((item) => !existing.has(item.title))
  }, [activePlan, items])

  if (items.length === 0) return null

  if (plans.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-600">
        备赛规划中还没有可导入的任务清单。请先到{' '}
        <Link
          to="/app/planning"
          className="font-semibold text-brand-600 hover:text-brand-700"
        >
          AI 竞赛规划
        </Link>{' '}
        为竞赛生成四阶段规划，再回到这里一键导入。
      </div>
    )
  }

  const handleImport = () => {
    if (!activePlan) return
    const result = onImport(activePlan.competitionId, pending, stage)
    setMessage(
      result.added > 0
        ? `已导入 ${result.added} 条任务到备赛规划${result.skipped > 0 ? `，跳过 ${result.skipped} 条已存在的同名任务` : ''}。`
        : '这些任务在目标规划中已存在，未重复导入。',
    )
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor="assistant-import-target"
          className="text-xs font-medium text-slate-600"
        >
          导入到
        </label>
        <select
          id="assistant-import-target"
          value={activeId}
          onChange={(e) => {
            setSelectedId(e.target.value)
            setMessage(null)
          }}
          className="h-8 min-w-0 max-w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-brand-500"
        >
          {plans.map((plan) => {
            const competition = getCompetitionById(plan.competitionId)
            return (
              <option key={plan.competitionId} value={plan.competitionId}>
                {competition?.name ?? '未命名竞赛'}
              </option>
            )
          })}
        </select>
        <Badge variant="outline">待导入 {pending.length} 条</Badge>
        <Button
          type="button"
          size="sm"
          disabled={pending.length === 0}
          onClick={handleImport}
        >
          <ListPlus className="h-3.5 w-3.5" />
          {buttonLabel}
        </Button>
      </div>
      {message && (
        <p className="mt-2 text-xs leading-relaxed text-brand-700">{message}</p>
      )}
      <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
        按任务标题去重，重复点击不会产生重复任务；导入任务的建议截止日期取规划的目标完成日期（用户自定义，非官方时间）。
      </p>
    </div>
  )
}
