import { Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { COMPETITIONS } from '@/data/competitions'
import { cn } from '@/lib/cn'

interface CompetitionPickerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedId: string | null
  onSelect: (competitionId: string) => void
}

/** 从 84 项目录中检索并选择任意竞赛（模块 2.2） */
export function CompetitionPickerDialog({
  open,
  onOpenChange,
  selectedId,
  onSelect,
}: CompetitionPickerDialogProps) {
  const [keyword, setKeyword] = useState('')

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    if (q === '') return COMPETITIONS
    return COMPETITIONS.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.disciplines.some((d) => d.toLowerCase().includes(q)),
    )
  }, [keyword])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader className="px-6 pt-6">
          <DialogTitle>从竞赛目录选择</DialogTitle>
          <DialogDescription>
            共 {COMPETITIONS.length} 项竞赛，来源于高教学会 84 项竞赛目录。选择后可直接生成阶段性备赛规划。
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 pt-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索竞赛名称、分类或学科"
              aria-label="搜索竞赛"
              className="w-full rounded-xl border border-slate-300 py-2.5 pr-9 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
            />
            {keyword && (
              <button
                type="button"
                onClick={() => setKeyword('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="清空搜索"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            匹配 {filtered.length} 项
          </p>
        </div>

        <ul className="mt-2 flex-1 space-y-1.5 overflow-y-auto px-6 pb-6">
          {filtered.map((competition) => {
            const active = competition.id === selectedId
            return (
              <li key={competition.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(competition.id)
                    onOpenChange(false)
                  }}
                  className={cn(
                    'flex w-full items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors',
                    active
                      ? 'border-brand-300 bg-brand-50/70'
                      : 'border-slate-200 bg-white hover:border-brand-200 hover:bg-slate-50',
                  )}
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-slate-900">
                      {competition.name}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {competition.category} · 目录 #{competition.catalogIndex}
                      {competition.featured ? ' · 重点赛事' : ''}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-brand-600">
                    {active ? '已选择' : '选择'}
                  </span>
                </button>
              </li>
            )
          })}
          {filtered.length === 0 && (
            <li className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              没有匹配的竞赛，请更换关键词。
            </li>
          )}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
