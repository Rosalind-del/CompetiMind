import { ExternalLink, Info, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  COMPETITIONS,
  COMPETITION_CATEGORIES,
  COMPETITION_SOURCE,
} from '@/data/competitions'
import type { CompetitionCategory } from '@/types'
import { cn } from '@/lib/cn'
import { SectionHeading } from '@/components/ui/SectionHeading'

const ALL = '全部' as const
type FilterValue = CompetitionCategory | typeof ALL

/** 竞赛目录速览：按分类与关键词检索已核实的竞赛条目 */
export function CompetitionExplorer() {
  const [keyword, setKeyword] = useState('')
  const [category, setCategory] = useState<FilterValue>(ALL)

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    return COMPETITIONS.filter((c) => {
      const matchCategory = category === ALL || c.category === category
      const matchKeyword =
        q === '' ||
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      return matchCategory && matchKeyword
    })
  }, [keyword, category])

  const hasFilter = keyword.trim() !== '' || category !== ALL

  return (
    <section
      id="competitions"
      className="scroll-mt-16 border-y border-slate-200/70 bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Competition Catalog"
          title="竞赛目录速览"
          description="收录范围以权威竞赛目录为基准，每条记录都标注分类与官网入口。当前为目录子集，完整目录将在第二阶段补全。"
        />

        {/* 检索与筛选 */}
        <div className="mx-auto mt-10 max-w-4xl">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索竞赛名称，例如：数学建模、电子设计、挑战杯"
              aria-label="搜索竞赛名称"
              className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-10 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
            />
            {keyword && (
              <button
                type="button"
                onClick={() => setKeyword('')}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="清空搜索"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div
            className="mt-4 flex flex-wrap gap-2"
            role="group"
            aria-label="按竞赛分类筛选"
          >
            {[ALL, ...COMPETITION_CATEGORIES].map((cat) => {
              const isActive = category === cat
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  aria-pressed={isActive}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                    isActive
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700',
                  )}
                >
                  {cat}
                </button>
              )
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <p>
              共匹配 <span className="font-semibold text-slate-900">{filtered.length}</span>{' '}
              项 / 已收录 {COMPETITIONS.length} 项
            </p>
            {hasFilter && (
              <button
                type="button"
                onClick={() => {
                  setKeyword('')
                  setCategory(ALL)
                }}
                className="font-medium text-brand-600 hover:text-brand-700"
              >
                重置筛选
              </button>
            )}
          </div>
        </div>

        {/* 结果列表 */}
        {filtered.length === 0 ? (
          <div className="mx-auto mt-8 max-w-4xl rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              没有匹配的竞赛条目
            </p>
            <p className="mt-1 text-xs text-slate-500">
              可以尝试更换关键词，或切换到「全部」分类。完整 84 项目录将在第二阶段补全。
            </p>
          </div>
        ) : (
          <ul className="mx-auto mt-8 grid max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <li key={item.id}>
                <a
                  href={item.officialSite}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md hover:shadow-brand-500/5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700">
                        {item.category}
                      </span>
                      <span className="text-xs text-slate-400">
                        目录 #{item.catalogIndex}
                      </span>
                    </div>
                    <h3 className="mt-3 text-sm font-semibold leading-snug text-slate-900 group-hover:text-brand-700">
                      {item.name}
                    </h3>
                  </div>
                  <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 group-hover:text-brand-600">
                    访问赛事官网
                    <ExternalLink className="h-3.5 w-3.5" />
                  </p>
                </a>
              </li>
            ))}
          </ul>
        )}

        <p className="mx-auto mt-8 flex max-w-4xl items-start gap-2 text-xs leading-relaxed text-slate-500">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <span>
            报名时间、比赛时间、难度与能力要求每年由主办方发布，本阶段不做推测与展示；官网链接实测日期为{' '}
            {COMPETITION_SOURCE.linkCheckedAt}，如遇官网改版请以目录来源页面为准。
          </span>
        </p>
      </div>
    </section>
  )
}
