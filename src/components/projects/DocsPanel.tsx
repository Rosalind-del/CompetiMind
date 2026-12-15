import { FileText, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DOC_KIND_LABELS,
  DOC_KIND_OPTIONS,
  DOC_STATUS_LABELS,
  DOC_STATUS_OPTIONS,
  DOC_STATUS_STYLES,
} from '@/lib/projects'
import type {
  CompetitionProject,
  DocKind,
  DocStatus,
  ProjectDoc,
} from '@/types'

interface DocsPanelProps {
  project: CompetitionProject
  onAdd: (doc: Omit<ProjectDoc, 'id'>) => void
  onUpdate: (docId: string, patch: Partial<ProjectDoc>) => void
  onRemove: (docId: string) => void
}

interface DocRowProps {
  doc: ProjectDoc
  onUpdate: (docId: string, patch: Partial<ProjectDoc>) => void
  onRemove: (docId: string) => void
}

/** 单条材料：失焦即保存，避免每次输入都写存储 */
function DocRow({ doc, onUpdate, onRemove }: DocRowProps) {
  const [title, setTitle] = useState(doc.title)
  const [link, setLink] = useState(doc.link)
  const [note, setNote] = useState(doc.note)

  const commit = (patch: Partial<ProjectDoc>) => {
    onUpdate(doc.id, patch)
  }

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Badge variant="default">{DOC_KIND_LABELS[doc.kind]}</Badge>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title.trim() !== '' && title !== doc.title) {
                commit({ title: title.trim() })
              } else {
                setTitle(doc.title)
              }
            }}
            aria-label="材料名称"
            className="min-w-0 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-900 focus:border-brand-500"
          />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <select
            value={doc.status}
            onChange={(e) => commit({ status: e.target.value as DocStatus })}
            aria-label="材料状态"
            className={`h-7 rounded-md border border-slate-200 px-2 text-[11px] font-medium focus:border-brand-500 ${
              DOC_STATUS_STYLES[doc.status]
            }`}
          >
            {DOC_STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {DOC_STATUS_LABELS[option]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onRemove(doc.id)}
            aria-label={`删除材料 ${doc.title}`}
            className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <input
          type="text"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onBlur={() => {
            if (link !== doc.link) commit({ link: link.trim() })
          }}
          placeholder="链接（选填，如文档地址 / 演示地址）"
          aria-label="材料链接"
          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-brand-500"
        />
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => {
            if (note !== doc.note) commit({ note: note.trim() })
          }}
          placeholder="备注（选填）"
          aria-label="材料备注"
          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-brand-500"
        />
      </div>
    </li>
  )
}

/** 文档与材料清单 */
export function DocsPanel({ project, onAdd, onUpdate, onRemove }: DocsPanelProps) {
  const [kind, setKind] = useState<DocKind>('requirement')
  const [title, setTitle] = useState('')
  const [link, setLink] = useState('')
  const [note, setNote] = useState('')

  const handleAdd = () => {
    const finalTitle = title.trim() || DOC_KIND_LABELS[kind]
    onAdd({
      kind,
      title: finalTitle,
      status: 'todo',
      link: link.trim(),
      note: note.trim(),
    })
    setTitle('')
    setLink('')
    setNote('')
  }

  const doneCount = project.docs.filter((doc) => doc.status === 'final').length

  return (
    <div className="space-y-4">
      <p className="text-xs leading-relaxed text-slate-500">
        管理需求说明、技术方案、作品说明书、演示地址、协作记录等材料；可切换状态（未开始 / 撰写中 / 已定稿）并填写链接与备注。
        当前已定稿 {doneCount}/{project.docs.length} 项。
      </p>

      {project.docs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center">
          <FileText className="mx-auto h-6 w-6 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-700">
            还没有材料清单
          </p>
          <p className="mt-1 text-xs text-slate-500">
            在下方添加材料条目，或新建项目时勾选生成默认材料清单。
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {project.docs.map((doc) => (
            <DocRow
              key={doc.id}
              doc={doc}
              onUpdate={onUpdate}
              onRemove={onRemove}
            />
          ))}
        </ul>
      )}

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <h4 className="text-xs font-semibold text-slate-700">添加材料</h4>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as DocKind)}
            aria-label="材料类型"
            className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-brand-500"
          >
            {DOC_KIND_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {DOC_KIND_LABELS[option]}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="材料名称（留空则使用类型名）"
            aria-label="材料名称"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
          />
          <input
            type="text"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="链接（选填）"
            aria-label="材料链接"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
          />
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="备注（选填）"
            aria-label="材料备注"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
          />
        </div>
        <div className="mt-3">
          <Button type="button" size="sm" onClick={handleAdd}>
            <Plus className="h-3.5 w-3.5" />
            添加材料
          </Button>
        </div>
      </div>
    </div>
  )
}
