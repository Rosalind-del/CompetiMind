import { ListPlus, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getCompetitionById } from '@/data/competitions'
import type { SyncTasksResult } from '@/hooks/useProjects'
import { cn } from '@/lib/cn'
import { TASK_STATUS_LABELS, TASK_STATUS_OPTIONS } from '@/lib/projects'
import type {
  CompetitionPlan,
  CompetitionProject,
  ProjectTask,
  ProjectTaskStatus,
} from '@/types'

interface TaskBoardPanelProps {
  project: CompetitionProject
  plans: Record<string, CompetitionPlan>
  onAddTask: (task: Omit<ProjectTask, 'id'>) => void
  onUpdateTask: (taskId: string, patch: Partial<ProjectTask>) => void
  onDeleteTask: (taskId: string) => void
  onSyncFromPlan: (competitionId: string) => SyncTasksResult
}

const SOURCE_LABELS: Record<ProjectTask['source'], string> = {
  user: '手动新增',
  plan: '规划同步',
  sample: '脱敏示例',
}

/** 项目任务看板：待开始 / 进行中 / 已完成 三列 */
export function TaskBoardPanel({
  project,
  plans,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onSyncFromPlan,
}: TaskBoardPanelProps) {
  const planList = Object.values(plans)
  const defaultPlanId =
    project.competitionId && plans[project.competitionId]
      ? project.competitionId
      : (planList[0]?.competitionId ?? '')

  const [syncId, setSyncId] = useState(defaultPlanId)
  const [message, setMessage] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [status, setStatus] = useState<ProjectTaskStatus>('todo')
  const [error, setError] = useState<string | null>(null)

  const activeSyncId = syncId || defaultPlanId

  const handleSync = () => {
    if (activeSyncId === '') return
    const result = onSyncFromPlan(activeSyncId)
    if (!result.found) {
      setMessage('未找到对应的备赛规划，请先到 AI 竞赛规划页生成。')
      return
    }
    setMessage(
      result.added > 0
        ? `已从备赛规划同步 ${result.added} 条任务${
            result.skipped > 0 ? `，跳过 ${result.skipped} 条已同步任务` : ''
          }。`
        : '该规划的任务此前已同步，未重复导入。',
    )
  }

  const handleAdd = () => {
    if (title.trim() === '') {
      setError('请填写任务名称')
      return
    }
    onAddTask({
      title: title.trim(),
      detail: detail.trim(),
      status,
      assigneeId: assigneeId === '' ? null : assigneeId,
      source: 'user',
    })
    setTitle('')
    setDetail('')
    setError(null)
  }

  return (
    <div className="space-y-4">
      {/* 从 AI 竞赛规划同步任务 */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-600">
            从 AI 竞赛规划同步任务
          </span>
          {planList.length > 0 && (
            <select
              value={activeSyncId}
              onChange={(e) => {
                setSyncId(e.target.value)
                setMessage(null)
              }}
              aria-label="选择要同步的备赛规划"
              className="h-8 min-w-0 max-w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-brand-500"
            >
              {planList.map((plan) => (
                <option key={plan.competitionId} value={plan.competitionId}>
                  {getCompetitionById(plan.competitionId)?.name ??
                    '未命名竞赛'}{' '}
                  （{plan.tasks.length} 条）
                </option>
              ))}
            </select>
          )}
          <Button
            type="button"
            size="sm"
            disabled={planList.length === 0}
            onClick={handleSync}
          >
            <ListPlus className="h-3.5 w-3.5" />
            同步任务
          </Button>
        </div>
        {planList.length === 0 ? (
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            还没有可同步的备赛规划。可先到{' '}
            <Link
              to="/app/planning"
              className="font-semibold text-brand-600 hover:text-brand-700"
            >
              AI 竞赛规划
            </Link>{' '}
            生成四阶段任务，再回到这里一键同步。
          </p>
        ) : (
          <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
            按规划任务 id 去重，重复同步不会产生重复任务；同步后的任务可直接在看板中流转状态与指派成员。
          </p>
        )}
        {message && (
          <p className="mt-2 text-xs leading-relaxed text-brand-700">
            {message}
          </p>
        )}
      </div>

      {/* 三列看板 */}
      <div className="grid gap-4 lg:grid-cols-3">
        {TASK_STATUS_OPTIONS.map((column) => {
          const tasks = project.tasks.filter((task) => task.status === column)
          return (
            <section
              key={column}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-slate-700">
                  {TASK_STATUS_LABELS[column]}
                </h4>
                <Badge variant="neutral">{tasks.length}</Badge>
              </div>

              {tasks.length === 0 ? (
                <p className="mt-3 rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400">
                  暂无任务
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {tasks.map((task) => (
                    <li
                      key={task.id}
                      className="rounded-lg border border-slate-200 bg-white p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 text-xs font-semibold leading-snug text-slate-900">
                          {task.title}
                        </p>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label={`删除任务 ${task.title}`}
                          className="shrink-0 rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {task.detail && (
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                          {task.detail}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline">
                          {SOURCE_LABELS[task.source]}
                        </Badge>
                        {task.dueDate && (
                          <span className="text-[11px] text-slate-400">
                            建议截止 {task.dueDate}
                          </span>
                        )}
                      </div>

                      <div className="mt-2">
                        <select
                          value={task.assigneeId ?? ''}
                          onChange={(e) =>
                            onUpdateTask(task.id, {
                              assigneeId:
                                e.target.value === '' ? null : e.target.value,
                            })
                          }
                          aria-label={`指派成员：${task.title}`}
                          className="h-7 w-full rounded-md border border-slate-300 bg-white px-2 text-[11px] text-slate-700 focus:border-brand-500"
                        >
                          <option value="">未指派</option>
                          {project.members.map((member) => (
                            <option key={member.id} value={member.id}>
                              {member.alias}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1">
                        {TASK_STATUS_OPTIONS.map((option) => (
                          <button
                            key={option}
                            type="button"
                            onClick={() =>
                              onUpdateTask(task.id, { status: option })
                            }
                            className={cn(
                              'rounded-md px-2 py-1 text-[11px] transition-colors',
                              task.status === option
                                ? 'bg-brand-50 font-semibold text-brand-700'
                                : 'text-slate-500 hover:bg-slate-100',
                            )}
                          >
                            {TASK_STATUS_LABELS[option]}
                          </button>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      </div>

      {/* 新增任务 */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h4 className="text-xs font-semibold text-slate-700">新增任务</h4>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="任务名称"
            aria-label="任务名称"
            className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
          />
          <input
            type="text"
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder="任务说明（选填）"
            aria-label="任务说明"
            className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
          />
          <select
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
            aria-label="指派成员"
            className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-brand-500"
          >
            <option value="">未指派</option>
            {project.members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.alias}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ProjectTaskStatus)}
            aria-label="初始状态"
            className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-brand-500"
          >
            {TASK_STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {TASK_STATUS_LABELS[option]}
              </option>
            ))}
          </select>
        </div>
        {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
        <div className="mt-3">
          <Button type="button" size="sm" onClick={handleAdd}>
            <Plus className="h-3.5 w-3.5" />
            添加任务
          </Button>
        </div>
      </div>
    </div>
  )
}
