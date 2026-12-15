import { Check, CircleAlert, ExternalLink, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { COMPETITION_SOURCE } from '@/data/competitions'
import type { Recommendation } from '@/types'

interface CompetitionDetailDialogProps {
  recommendation: Recommendation | null
  open: boolean
  onOpenChange: (open: boolean) => void
  inPlan: boolean
  onTogglePlan: () => void
}

/** 竞赛详情：目录信息、链接核验状态、重点赛事深度字段与匹配理由 */
export function CompetitionDetailDialog({
  recommendation,
  open,
  onOpenChange,
  inPlan,
  onTogglePlan,
}: CompetitionDetailDialogProps) {
  if (!recommendation) return null

  const { competition, score, level, reasons } = recommendation
  const featured = competition.featured
  const verified = competition.linkStatus === 'verified' && competition.officialSite

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <div className="overflow-y-auto p-6">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2 pr-8">
              <Badge>{competition.category}</Badge>
              <Badge variant="neutral">目录 #{competition.catalogIndex}</Badge>
              {featured && <Badge variant="success">{featured.group} · 重点</Badge>}
              <Badge variant={level === 'deep' ? 'default' : 'neutral'}>
                {level === 'deep' ? '深度匹配' : '基础匹配'} · {score} 分
              </Badge>
            </div>
            <DialogTitle className="mt-2">{competition.name}</DialogTitle>
            <DialogDescription>
              收录自{COMPETITION_SOURCE.catalogName}
            </DialogDescription>
          </DialogHeader>

          {/* 官网 */}
          <div className="mt-4 rounded-xl bg-slate-50 p-3.5">
            <p className="text-xs font-medium text-slate-500">赛事官网</p>
            {verified ? (
              <a
                href={competition.officialSite ?? undefined}
                target="_blank"
                rel="noreferrer noopener"
                className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline"
              >
                {competition.officialSite}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <p className="mt-1 text-sm text-amber-700">
                收录自高教学会目录，官网链接待核验
                {competition.linkNote ? `（${competition.linkNote}）` : ''}
              </p>
            )}
            {verified && competition.linkNote && (
              <p className="mt-1 text-xs text-slate-500">{competition.linkNote}</p>
            )}
            <p className="mt-1.5 text-[11px] text-slate-400">
              链接实测日期：{COMPETITION_SOURCE.linkCheckedAt}
            </p>
          </div>

          {/* 学科标签 */}
          <div className="mt-4">
            <p className="text-xs font-medium text-slate-500">
              面向学科（平台整理，仅供参考）
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {competition.disciplines.map((d) => (
                <Badge key={d} variant="outline">
                  {d}
                </Badge>
              ))}
            </div>
          </div>

          {/* 重点赛事深度字段 */}
          {featured ? (
            <div className="mt-5 space-y-4 rounded-xl border border-brand-100 bg-brand-50/40 p-4">
              <p className="text-xs font-semibold text-brand-700">
                重点赛事补充信息（平台整理的通用建议，非官方赛制要求）
              </p>

              <div>
                <p className="text-xs font-medium text-slate-500">适合年级</p>
                <p className="mt-1 text-sm text-slate-700">
                  {featured.suitableGrades.join('、')}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500">核心技能标签</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {featured.skills.map((s) => (
                    <Badge key={s} variant="outline">
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500">常见组队形态</p>
                <p className="mt-1 text-sm text-slate-700">{featured.teamShape}</p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500">备赛准备要点</p>
                <ul className="mt-1.5 space-y-1">
                  {featured.prepPoints.map((point) => (
                    <li key={point} className="flex items-start gap-2 text-sm text-slate-700">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500">建议每周投入</p>
                <p className="mt-1 text-sm text-slate-700">
                  {featured.weeklyHours[0]}–{featured.weeklyHours[1]} 小时/周
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-5 rounded-xl border border-dashed border-slate-200 p-3.5 text-xs leading-relaxed text-slate-500">
              该赛事暂未做深度补强，当前仅展示目录级字段。适合年级、核心技能、组队形态与备赛要点将在后续批次依据官方章程补充。
            </p>
          )}

          {/* 匹配理由 */}
          <div className="mt-5">
            <p className="text-xs font-medium text-slate-500">
              匹配度明细（{score} 分）
            </p>
            <ul className="mt-2 space-y-2">
              {reasons.map((reason) => (
                <li
                  key={reason.key}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-slate-800">
                      {reason.matched ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <CircleAlert className="h-3.5 w-3.5 text-amber-500" />
                      )}
                      {reason.label}
                    </span>
                    <span className="text-xs text-slate-500">
                      {reason.score}/{reason.max}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {reason.detail}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-5 text-[11px] leading-relaxed text-slate-400">
            说明：平台不展示未经核实的报名时间、比赛时间、难度与获奖数据；以上信息请以赛事官方最新公告为准。
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            关闭
          </Button>
          <Button type="button" onClick={onTogglePlan}>
            {inPlan ? (
              <>
                <Check className="h-4 w-4" />
                已在备赛计划
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                加入备赛计划
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
