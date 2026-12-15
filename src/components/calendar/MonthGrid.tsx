import { useMemo } from 'react'
import { NODE_TYPE_LABELS, NODE_TYPE_STYLES } from '@/lib/calendar'
import { getDayOfMonth, getMonthGrid } from '@/lib/date'
import { cn } from '@/lib/cn'
import type { CalendarNode } from '@/types'

const WEEK_HEADERS = ['一', '二', '三', '四', '五', '六', '日']

interface MonthGridProps {
  year: number
  month: number
  nodes: CalendarNode[]
  selectedDate: string
  today: string
  onSelect: (date: string) => void
}

/** 月历视图：日期格展示当日节点徽标 */
export function MonthGrid({
  year,
  month,
  nodes,
  selectedDate,
  today,
  onSelect,
}: MonthGridProps) {
  const cells = useMemo(() => getMonthGrid(year, month), [year, month])

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarNode[]>()
    for (const node of nodes) {
      const list = map.get(node.date)
      if (list) list.push(node)
      else map.set(node.date, [node])
    }
    return map
  }, [nodes])

  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEK_HEADERS.map((label) => (
          <div
            key={label}
            className="py-1.5 text-xs font-medium text-slate-400"
          >
            周{label}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          const dayNodes = byDate.get(cell.date) ?? []
          const isToday = cell.date === today
          const isSelected = cell.date === selectedDate
          return (
            <button
              key={cell.date}
              type="button"
              onClick={() => onSelect(cell.date)}
              aria-pressed={isSelected}
              className={cn(
                'flex min-h-[76px] flex-col rounded-xl border p-1.5 text-left transition-colors sm:min-h-[92px]',
                cell.inMonth
                  ? 'border-slate-200 bg-white hover:border-brand-300'
                  : 'border-slate-100 bg-slate-50/60 text-slate-400 hover:border-slate-200',
                isSelected && 'border-brand-400 bg-brand-50/40 ring-1 ring-brand-200',
              )}
            >
              <span
                className={cn(
                  'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium',
                  isToday
                    ? 'bg-brand-gradient text-white'
                    : cell.inMonth
                      ? 'text-slate-700'
                      : 'text-slate-400',
                )}
              >
                {getDayOfMonth(cell.date)}
              </span>

              <span className="mt-1 flex min-w-0 flex-col gap-1">
                {dayNodes.slice(0, 2).map((node) => (
                  <span
                    key={node.id}
                    className={cn(
                      'truncate rounded border px-1 py-0.5 text-[10px] leading-tight',
                      NODE_TYPE_STYLES[node.type],
                      node.done && 'opacity-50 line-through',
                    )}
                    title={`${NODE_TYPE_LABELS[node.type]}：${node.title}`}
                  >
                    {node.title}
                  </span>
                ))}
                {dayNodes.length > 2 && (
                  <span className="px-1 text-[10px] text-slate-400">
                    +{dayNodes.length - 2} 条
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
