import { Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getCompetitionById } from '@/data/competitions'
import type { PlanItem } from '@/types'

interface PlanPanelProps {
  items: PlanItem[]
  onRemove: (competitionId: string) => void
  onClear: () => void
}

/** 我的备赛计划：本地持久化，模块 2.2 的规划与日历将基于此展开 */
export function PlanPanel({ items, onRemove, onClear }: PlanPanelProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">我的备赛计划</h2>
        <Badge variant="default">{items.length} 项</Badge>
      </div>

      {items.length === 0 ? (
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          还没有加入竞赛。在推荐结果中点击「加入备赛计划」，即可在这里集中管理。
        </p>
      ) : (
        <>
          <ul className="mt-3 space-y-2">
            {items.map((item) => {
              const competition = getCompetitionById(item.competitionId)
              if (!competition) return null
              return (
                <li
                  key={item.competitionId}
                  className="flex items-start justify-between gap-2 rounded-xl bg-slate-50 p-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium leading-snug text-slate-800">
                      {competition.name}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {competition.category} · 目录 #{competition.catalogIndex}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(item.competitionId)}
                    className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-rose-600"
                    aria-label={`从备赛计划移除 ${competition.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <Link
              to="/app/planning"
              className="text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              前往 AI 竞赛规划 →
            </Link>
            <Button type="button" variant="ghost" size="sm" onClick={onClear}>
              清空计划
            </Button>
          </div>
        </>
      )}

      <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
        计划保存在本机浏览器（localStorage），第三阶段迁移到后端数据库。
      </p>
    </section>
  )
}
