import { Calendar, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatMonthDay } from '@/lib/date'
import { PLAN_STAGES } from '@/lib/planning'
import { cn } from '@/lib/cn'
import type {
  CompetitionPlan,
  PlanStageKey,
  PlanTask,
  PlanTaskStatus,
} from '@/types'

const STATUS_OPTIONS: { value: PlanTaskStatus; label: string }[] = [
  { value: 'todo', label: '待开始' },
  { value: 'doing', label: '进行中' },
  { value: 'done', label: '已完成' },
]

const SOURCE_LABELS: Record<PlanTask['source'], string> = {
  rule: '规则引擎生成',
  llm: '大模型生成',
  user: '手动新增',
  sample: '脱敏示例',
  assistant: '备赛助手导入',
}

interface StageTaskBoardProps {
  plan: CompetitionPlan
  today: string
  onUpdateTask: (taskId: string, patch: Partial<PlanTask>) => void
  onDeleteTask: (taskId: string) => void
  onAddTask: (task: Omit<PlanTask, 'id'>) => void
}

/** 四阶段任务清单：切换状态、改日期、删除、手动新增 */
export function StageTaskBoard({
  plan,
  today,
  onUpdateTask,
  onDeleteTask,
  onAddTask,
}: StageTaskBoardProps) {
  return (
    <div className="space-y-4">
      {PLAN_STAGES.map((stage, index) => (
        <StageSection
          key={stage.key}
          stageKey={stage.key}
          index={index}
          name={stage.name}
          summary={stage.summary}
          tasks={plan.tasks.filter((task) => task.stage === stage.key)}
          today={today}
          onUpdateTask={onUpdateTask}
          onDeleteTask={onDeleteTask}
          onAddTask={onAddTask}
        />
      ))}
    </div>
  )
}

interface StageSectionProps {
  stageKey: PlanStageKey
  index: number
  name: string
  summary: string
  tasks: PlanTask[]
  today: string
  onUpdateTask: (taskId: string, patch: Partial<PlanTask>) => void
  onDeleteTask: (taskId: string) => void
  onAddTask: (task: Omit<PlanTask, 'id'>) => void
}

function StageSection({
  stageKey,
  index,
  name,
  summary,
  tasks,
  today,
  onUpdateTask,
  onDeleteTask,
  onAddTask,
}: StageSectionProps) {
  const [newTitle, setNewTitle] = useState('')
  const [newDate, setNewDate] = useState('')

  const doneCount = tasks.filter((task) => task.status === 'done').length
  const rate = tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100)

  const handleAdd = () => {
    const title = newTitle.trim()
    if (title === '') return
    onAddTask({
      stage: stageKey,
      title,
      detail: '手动新增的任务',
      dueDate: newDate || today,
      status: 'todo',
      source: 'user',
    })
    setNewTitle('')
    setNewDate('')
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="bg-brand-gradient grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold text-white">
            {index + 1}
          </span>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">{name}</h4>
            <p className="text-xs text-slate-500">{summary}</p>
          </div>
        </div>
        <Badge variant={rate === 100 && tasks.length > 0 ? 'success' : 'neutral'}>
          {doneCount}/{tasks.length} · {rate}%
        </Badge>
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="bg-brand-gradient h-full rounded-full transition-all"
          style={{ width: `${rate}%` }}
        />
      </div>

      {tasks.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400">
          该阶段暂无任务，可在下方手动新增。
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {tasks.map((task) => (
            <li
              key={task.id}
              className={cn(
                'rounded-xl border p-3 transition-colors',
                task.status === 'done'
                  ? 'border-slate-100 bg-slate-50/70'
                  : 'border-slate-200 bg-white',
              )}
            >
              <div className="flex flex-wrap items-start gap-2">
                <select
                  value={task.status}
                  onChange={(e) =>
                    onUpdateTask(task.id, {
                      status: e.target.value as PlanTaskStatus,
                    })
                  }
                  aria-label={`任务状态：${task.title}`}
                  className={cn(
                    'h-8 shrink-0 rounded-lg border px-2 text-xs font-medium focus:border-brand-500',
                    task.status === 'done'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : task.status === 'doing'
                        ? 'border-brand-200 bg-brand-50 text-brand-700'
                        : 'border-slate-300 bg-white text-slate-600',
                  )}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      'text-sm font-medium',
                      task.status === 'done'
                        ? 'text-slate-400 line-through'
                        : 'text-slate-900',
                    )}
                  >
                    {task.title}
                  </p>
                  {task.detail && (
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {task.detail}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{SOURCE_LABELS[task.source]}</Badge>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Calendar className="h-3 w-3" />
                      建议截止 {formatMonthDay(task.dueDate)}（非官方时间）
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <input
                    type="date"
                    value={task.dueDate}
                    onChange={(e) =>
                      onUpdateTask(task.id, { dueDate: e.target.value })
                    }
                    aria-label={`修改截止日期：${task.title}`}
                    className="h-8 rounded-lg border border-slate-300 px-2 text-xs text-slate-700 focus:border-brand-500"
                  />
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                    aria-label={`删除任务 ${task.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              handleAdd()
            }
          }}
          placeholder="新增任务标题"
          aria-label={`在「${name}」阶段新增任务`}
          className="h-8 min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
        />
        <input
          type="date"
          value={newDate}
          min={today}
          onChange={(e) => setNewDate(e.target.value)}
          aria-label="新任务截止日期"
          className="h-8 rounded-lg border border-slate-300 px-2 text-xs text-slate-700 focus:border-brand-500"
        />
        <Button type="button" variant="outline" size="sm" onClick={handleAdd}>
          <Plus className="h-3.5 w-3.5" />
          添加
        </Button>
      </div>
    </section>
  )
}
