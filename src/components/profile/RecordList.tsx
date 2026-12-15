import { Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import {
  RECORD_SOURCE_LABELS,
  RECORD_STATUS_LABELS,
  RECORD_STATUS_STYLES,
} from '@/lib/profile'
import type { ProfileRecord } from '@/types'

interface RecordListProps {
  records: ProfileRecord[]
  view: 'timeline' | 'cards'
  onEdit: (record: ProfileRecord) => void
  onDelete: (recordId: string) => void
}

function RecordActions({
  record,
  onEdit,
  onDelete,
}: {
  record: ProfileRecord
  onEdit: (record: ProfileRecord) => void
  onDelete: (recordId: string) => void
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => onEdit(record)}
      >
        <Pencil className="h-3.5 w-3.5" />
        编辑
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => onDelete(record.id)}
        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
      >
        <Trash2 className="h-3.5 w-3.5" />
        删除
      </Button>
    </div>
  )
}

function RecordBody({ record }: { record: ProfileRecord }) {
  return (
    <div className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
      {record.responsibility && (
        <p>
          <span className="font-medium text-slate-700">个人负责：</span>
          {record.responsibility}
        </p>
      )}
      {record.stageResult && (
        <p>
          <span className="font-medium text-slate-700">阶段成果：</span>
          {record.stageResult}
        </p>
      )}
      {record.reflection && (
        <p>
          <span className="font-medium text-slate-700">复盘总结：</span>
          {record.reflection}
        </p>
      )}
      {record.resultNote && (
        <p>
          <span className="font-medium text-slate-700">结果备注：</span>
          {record.resultNote}
        </p>
      )}
      {record.abilityTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {record.abilityTags.map((tag) => (
            <Badge key={tag} variant="outline">
              {tag}
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

/** 参赛记录列表：时间线 / 卡片两种视图 */
export function RecordList({
  records,
  view,
  onEdit,
  onDelete,
}: RecordListProps) {
  if (view === 'cards') {
    return (
      <ul className="grid gap-4 md:grid-cols-2">
        {records.map((record) => (
          <li
            key={record.id}
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-slate-900">
                  {record.competitionName}
                </h4>
                {record.projectName && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    {record.projectName}
                  </p>
                )}
              </div>
              <RecordActions
                record={record}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <Badge className={RECORD_STATUS_STYLES[record.status]}>
                {RECORD_STATUS_LABELS[record.status]}
              </Badge>
              <Badge variant="outline">{record.category}</Badge>
              {record.role && <Badge variant="neutral">{record.role}</Badge>}
              <Badge variant="neutral">
                {RECORD_SOURCE_LABELS[record.source]}
              </Badge>
              <span className="text-[11px] text-slate-400">
                {record.date || '未填写时间'}
              </span>
            </div>

            {record.isSample && (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                脱敏虚构示例数据，严禁使用真实师生信息。
              </p>
            )}

            <RecordBody record={record} />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <ol className="relative space-y-4 border-l border-slate-200 pl-5">
      {records.map((record) => (
        <li key={record.id} className="relative">
          <span
            className={cn(
              'absolute top-3 -left-[25px] h-2.5 w-2.5 rounded-full ring-4 ring-white',
              record.status === 'finished'
                ? 'bg-emerald-500'
                : record.status === 'submitted'
                  ? 'bg-brand-500'
                  : 'bg-amber-500',
            )}
          />
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-semibold text-slate-900">
                    {record.competitionName}
                  </h4>
                  <Badge className={RECORD_STATUS_STYLES[record.status]}>
                    {RECORD_STATUS_LABELS[record.status]}
                  </Badge>
                  <Badge variant="outline">{record.category}</Badge>
                  {record.isSample && <Badge variant="warning">脱敏虚构示例</Badge>}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {record.date || '未填写时间'}（本人填写，非官方时间）
                  {record.projectName ? ` · ${record.projectName}` : ''}
                  {record.role ? ` · ${record.role}` : ''}
                </p>
              </div>
              <RecordActions
                record={record}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            </div>

            {record.isSample && (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                脱敏虚构示例数据，严禁使用真实师生信息。
              </p>
            )}

            <RecordBody record={record} />
          </div>
        </li>
      ))}
    </ol>
  )
}
