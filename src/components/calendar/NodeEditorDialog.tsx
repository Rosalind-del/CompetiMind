import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { NODE_TYPE_LABELS, NODE_TYPE_OPTIONS } from '@/lib/calendar'
import type { CalendarNode, CalendarNodeType } from '@/types'

interface NodeEditorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 传入节点为编辑模式，null 为新增 */
  node: CalendarNode | null
  defaultDate: string
  today: string
  /** 已有竞赛名称，供 datalist 联想 */
  competitionNames: string[]
  onSave: (draft: Omit<CalendarNode, 'id'>, nodeId?: string) => void
}

/** 新增/编辑用户自定义竞赛节点（日期由用户填写，平台不提供官方时间） */
export function NodeEditorDialog({
  open,
  onOpenChange,
  node,
  defaultDate,
  today,
  competitionNames,
  onSave,
}: NodeEditorDialogProps) {
  const [competitionName, setCompetitionName] = useState(
    node?.competitionName ?? '',
  )
  const [title, setTitle] = useState(node?.title ?? '')
  const [date, setDate] = useState(node?.date ?? defaultDate)
  const [type, setType] = useState<CalendarNodeType>(node?.type ?? 'signup')
  const [note, setNote] = useState(node?.note ?? '')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = () => {
    if (title.trim() === '') {
      setError('请填写节点名称')
      return
    }
    if (competitionName.trim() === '') {
      setError('请填写竞赛名称')
      return
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('请选择日期')
      return
    }
    onSave(
      {
        competitionId: null,
        competitionName: competitionName.trim(),
        title: title.trim(),
        date,
        type,
        source: 'user',
        done: node?.done ?? false,
        note: note.trim() === '' ? undefined : note.trim(),
      },
      node?.id,
    )
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader className="px-6 pt-6">
          <DialogTitle>{node ? '编辑自定义节点' : '新增自定义节点'}</DialogTitle>
          <DialogDescription>
            日期由你自行填写或按官方公告核对后录入；平台不提供、不推测任何赛事的官方时间。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 overflow-y-auto px-6 pb-6 pt-4">
          <div>
            <label
              htmlFor="node-competition"
              className="block text-xs font-medium text-slate-700"
            >
              竞赛名称
            </label>
            <input
              id="node-competition"
              list="node-competition-options"
              type="text"
              value={competitionName}
              onChange={(e) => setCompetitionName(e.target.value)}
              placeholder="如：全国大学生数学建模竞赛"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
            />
            <datalist id="node-competition-options">
              {competitionNames.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>

          <div>
            <label
              htmlFor="node-title"
              className="block text-xs font-medium text-slate-700"
            >
              节点名称
            </label>
            <input
              id="node-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="如：报名截止提醒 / 提交作品材料"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="node-date"
                className="block text-xs font-medium text-slate-700"
              >
                日期（用户自定义）
              </label>
              <input
                id="node-date"
                type="date"
                value={date}
                min={node ? undefined : today}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-500"
              />
            </div>

            <div>
              <label
                htmlFor="node-type"
                className="block text-xs font-medium text-slate-700"
              >
                节点类型
              </label>
              <select
                id="node-type"
                value={type}
                onChange={(e) => setType(e.target.value as CalendarNodeType)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500"
              >
                {NODE_TYPE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {NODE_TYPE_LABELS[option]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="node-note"
              className="block text-xs font-medium text-slate-700"
            >
              备注（选填）
            </label>
            <textarea
              id="node-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="如：官方公告链接、材料清单要点"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              取消
            </Button>
            <Button type="button" onClick={handleSubmit}>
              {node ? '保存修改' : '添加节点'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
