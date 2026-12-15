import { Archive, Flag, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { CompetitionProject, ProjectMilestone } from '@/types'

interface MilestonesPanelProps {
  project: CompetitionProject
  today: string
  archived: boolean
  onAdd: (milestone: Omit<ProjectMilestone, 'id'>) => void
  onUpdate: (milestoneId: string, patch: Partial<ProjectMilestone>) => void
  onRemove: (milestoneId: string) => void
  onArchive: () => { added: number; skipped: number }
}

interface MilestoneRowProps {
  milestone: ProjectMilestone
  onUpdate: (milestoneId: string, patch: Partial<ProjectMilestone>) => void
  onRemove: (milestoneId: string) => void
}

function MilestoneRow({ milestone, onUpdate, onRemove }: MilestoneRowProps) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(milestone.title)
  const [date, setDate] = useState(milestone.date)
  const [result, setResult] = useState(milestone.result)
  const [reflection, setReflection] = useState(milestone.reflection)

  const save = () => {
    if (title.trim() === '') return
    onUpdate(milestone.id, {
      title: title.trim(),
      date,
      result: result.trim(),
      reflection: reflection.trim(),
    })
    setEditing(false)
  }

  if (editing) {
    return (
      <li className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="里程碑名称"
            aria-label="里程碑名称"
            className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900 focus:border-brand-500"
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label="里程碑日期"
            className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900 focus:border-brand-500"
          />
        </div>
        <textarea
          rows={2}
          value={result}
          onChange={(e) => setResult(e.target.value)}
          placeholder="里程碑成果"
          aria-label="里程碑成果"
          className="mt-2 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
        />
        <textarea
          rows={2}
          value={reflection}
          onChange={(e) => setReflection(e.target.value)}
          placeholder="复盘要点"
          aria-label="复盘要点"
          className="mt-2 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
        />
        <div className="mt-3 flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setEditing(false)}
          >
            取消
          </Button>
          <Button type="button" size="sm" onClick={save}>
            保存
          </Button>
        </div>
      </li>
    )
  }

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Flag className="h-3.5 w-3.5 shrink-0 text-brand-600" />
            <p className="text-sm font-semibold text-slate-900">
              {milestone.title}
            </p>
            {milestone.date && (
              <span className="text-[11px] text-slate-400">
                {milestone.date}（本人填写）
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setEditing(true)}
          >
            <Pencil className="h-3.5 w-3.5" />
            编辑
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onRemove(milestone.id)}
            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <Trash2 className="h-3.5 w-3.5" />
            删除
          </Button>
        </div>
      </div>
      {milestone.result && (
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          <span className="font-medium text-slate-700">成果：</span>
          {milestone.result}
        </p>
      )}
      {milestone.reflection && (
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
          <span className="font-medium text-slate-700">复盘：</span>
          {milestone.reflection}
        </p>
      )}
    </li>
  )
}

/** 阶段成果与归档：记录里程碑成果与复盘要点，并一键归档到个人竞赛档案 */
export function MilestonesPanel({
  project,
  today,
  archived,
  onAdd,
  onUpdate,
  onRemove,
  onArchive,
}: MilestonesPanelProps) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(today)
  const [result, setResult] = useState('')
  const [reflection, setReflection] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const handleAdd = () => {
    if (title.trim() === '') {
      setError('请填写里程碑名称')
      return
    }
    onAdd({
      title: title.trim(),
      date,
      result: result.trim(),
      reflection: reflection.trim(),
    })
    setTitle('')
    setResult('')
    setReflection('')
    setError(null)
  }

  const handleArchive = () => {
    const res = onArchive()
    setMessage(
      res.added > 0
        ? '已归档到个人竞赛档案，可在档案页补充项目名称、角色与能力标签。'
        : '该项目此前已归档到个人竞赛档案，未重复归档。',
    )
  }

  return (
    <div className="space-y-4">
      <p className="text-xs leading-relaxed text-slate-500">
        记录里程碑成果与复盘要点；归档时会自动汇总成员分工、里程碑成果与复盘要点，生成一条个人参赛记录。
      </p>

      {project.milestones.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center">
          <Flag className="mx-auto h-6 w-6 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-700">
            还没有阶段成果
          </p>
          <p className="mt-1 text-xs text-slate-500">
            在下方记录第一个里程碑，例如「完成选题」「主流程跑通」。
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {project.milestones.map((milestone) => (
            <MilestoneRow
              key={milestone.id}
              milestone={milestone}
              onUpdate={onUpdate}
              onRemove={onRemove}
            />
          ))}
        </ul>
      )}

      {/* 新增里程碑 */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <h4 className="text-xs font-semibold text-slate-700">添加阶段成果</h4>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="里程碑名称（如：主流程跑通）"
            aria-label="里程碑名称"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label="里程碑日期"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-brand-500"
          />
        </div>
        <textarea
          rows={2}
          value={result}
          onChange={(e) => setResult(e.target.value)}
          placeholder="里程碑成果（选填）"
          aria-label="里程碑成果"
          className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
        />
        <textarea
          rows={2}
          value={reflection}
          onChange={(e) => setReflection(e.target.value)}
          placeholder="复盘要点（选填）"
          aria-label="复盘要点"
          className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
        />
        {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
        <div className="mt-3">
          <Button type="button" size="sm" onClick={handleAdd}>
            <Plus className="h-3.5 w-3.5" />
            添加阶段成果
          </Button>
        </div>
      </div>

      {/* 归档 */}
      <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900">
              归档到个人竞赛档案
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
              按项目去重，重复归档不会产生重复记录；归档后可在{' '}
              <Link
                to="/app/profile"
                className="font-semibold text-brand-600 hover:text-brand-700"
              >
                个人竞赛档案
              </Link>{' '}
              中继续补充。
            </p>
          </div>
          <div className="flex items-center gap-2">
            {archived && <Badge variant="success">已归档</Badge>}
            <Button type="button" size="sm" onClick={handleArchive}>
              <Archive className="h-3.5 w-3.5" />
              一键归档到个人竞赛档案
            </Button>
          </div>
        </div>
        {message && (
          <p className="mt-2 text-xs leading-relaxed text-brand-700">
            {message}
          </p>
        )}
      </div>
    </div>
  )
}
