import { Check, CircleAlert, ExternalLink, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import type { Recommendation } from '@/types'

interface RecommendationCardProps {
  recommendation: Recommendation
  rank: number
  inPlan: boolean
  onTogglePlan: () => void
  onOpenDetail: () => void
}

/** 推荐结果卡片：匹配度 + 逐维度可解释理由 + 操作 */
export function RecommendationCard({
  recommendation,
  rank,
  inPlan,
  onTogglePlan,
  onOpenDetail,
}: RecommendationCardProps) {
  const { competition, score, level, reasons } = recommendation
  const verified = competition.linkStatus === 'verified' && competition.officialSite

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-brand-200">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        {/* 主体信息 */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">#{rank}</span>
            <Badge>{competition.category}</Badge>
            <Badge variant="neutral">目录 #{competition.catalogIndex}</Badge>
            {competition.featured && (
              <Badge variant="success">{competition.featured.group} · 重点</Badge>
            )}
          </div>

          <h3 className="mt-2.5 text-base font-semibold leading-snug text-slate-900">
            <button
              type="button"
              onClick={onOpenDetail}
              className="text-left hover:text-brand-700"
            >
              {competition.name}
            </button>
          </h3>

          <p className="mt-1.5 text-xs text-slate-500">
            面向学科（平台整理，仅供参考）：
            {competition.disciplines.join('、')}
          </p>

          {/* 可解释理由 */}
          <ul className="mt-3 space-y-1.5">
            {reasons.map((reason) => (
              <li key={reason.key} className="flex items-start gap-2 text-xs">
                {reason.matched ? (
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                ) : (
                  <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                )}
                <span className="text-slate-600">
                  <span className="font-medium text-slate-800">
                    {reason.label}
                  </span>
                  <span className="ml-1 text-slate-400">
                    {reason.score}/{reason.max}
                  </span>
                  <span className="ml-1.5">{reason.detail}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onOpenDetail}>
              查看详情
            </Button>
            <Button
              type="button"
              variant={inPlan ? 'secondary' : 'default'}
              size="sm"
              onClick={onTogglePlan}
            >
              {inPlan ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  已在备赛计划
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  加入备赛计划
                </>
              )}
            </Button>
            {verified ? (
              <a
                href={competition.officialSite ?? undefined}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-brand-600"
              >
                赛事官网
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <span className="text-xs text-amber-600">
                收录自高教学会目录，官网链接待核验
              </span>
            )}
          </div>
        </div>

        {/* 匹配度 */}
        <div className="flex shrink-0 flex-row items-center gap-3 sm:w-32 sm:flex-col sm:items-end sm:gap-2">
          <div className="text-left sm:text-right">
            <p className="text-xs text-slate-500">匹配度</p>
            <p className="text-2xl font-bold text-brand-700">{score}</p>
          </div>
          <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100 sm:w-full">
            <div
              className={cn(
                'h-full rounded-full',
                level === 'deep' ? 'bg-brand-gradient' : 'bg-slate-300',
              )}
              style={{ width: `${Math.min(100, score)}%` }}
            />
          </div>
          <Badge variant={level === 'deep' ? 'default' : 'neutral'}>
            {level === 'deep' ? '深度匹配' : '基础匹配'}
          </Badge>
        </div>
      </div>
    </article>
  )
}
