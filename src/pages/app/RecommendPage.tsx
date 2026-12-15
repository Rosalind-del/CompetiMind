import { ChevronDown, HelpCircle, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CompetitionDetailDialog } from '@/components/recommend/CompetitionDetailDialog'
import { PlanPanel } from '@/components/recommend/PlanPanel'
import { ProfileForm } from '@/components/recommend/ProfileForm'
import { RecommendationCard } from '@/components/recommend/RecommendationCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  CATALOG_STATS,
  COMPETITIONS,
  COMPETITION_CATEGORIES,
  getCompetitionById,
} from '@/data/competitions'
import { EMPTY_PROFILE, SAMPLE_PROFILE } from '@/data/options'
import { usePersistentState } from '@/hooks/usePersistentState'
import { usePlan } from '@/hooks/usePlan'
import { cn } from '@/lib/cn'
import {
  filterCompetitions,
  matchCompetition,
  MATCH_WEIGHTS,
  rankCompetitions,
} from '@/lib/recommend'
import { STORAGE_KEYS } from '@/lib/storage'
import type { CompetitionCategory, StudentProfile } from '@/types'

const PAGE_SIZE = 12

/** 智能竞赛推荐：画像 → 规则匹配 → 可解释推荐 → 加入备赛计划 */
export default function RecommendPage() {
  const [profile, setProfile] = usePersistentState<StudentProfile>(
    STORAGE_KEYS.profile,
    EMPTY_PROFILE,
  )
  const [keyword, setKeyword] = useState('')
  const [category, setCategory] = useState<CompetitionCategory | '全部'>('全部')
  const [featuredOnly, setFeaturedOnly] = useState(false)
  const [sort, setSort] = useState<'score' | 'index'>('score')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [showAlgorithm, setShowAlgorithm] = useState(false)

  const plan = usePlan()

  const isSample = useMemo(
    () => JSON.stringify(profile) === JSON.stringify(SAMPLE_PROFILE),
    [profile],
  )

  const filtered = useMemo(
    () =>
      filterCompetitions(COMPETITIONS, { keyword, category, featuredOnly }),
    [keyword, category, featuredOnly],
  )

  const ranked = useMemo(() => {
    const list = rankCompetitions(profile, filtered)
    if (sort === 'index') {
      return [...list].sort(
        (a, b) => a.competition.catalogIndex - b.competition.catalogIndex,
      )
    }
    return list
  }, [profile, filtered, sort])

  const visible = ranked.slice(0, visibleCount)

  const detailRecommendation = useMemo(() => {
    if (!detailId) return null
    const competition = getCompetitionById(detailId)
    return competition ? matchCompetition(profile, competition) : null
  }, [detailId, profile])

  const resetFilters = () => {
    setKeyword('')
    setCategory('全部')
    setFeaturedOnly(false)
    setVisibleCount(PAGE_SIZE)
  }

  const hasFilter = keyword.trim() !== '' || category !== '全部' || featuredOnly

  return (
    <div className="space-y-6">
      {/* 页面说明 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-slate-900">智能竞赛推荐</h2>
          <Badge variant="neutral">
            目录 {CATALOG_STATS.total}/{CATALOG_STATS.catalogTotal} 项
          </Badge>
          <Badge variant="success">重点补强 {CATALOG_STATS.featured} 项</Badge>
          <Badge variant="warning">官网待核验 {CATALOG_STATS.pending} 项</Badge>
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          填写个人画像后，系统用规则算法计算你与每项竞赛的匹配度，并逐条给出理由。
          匹配度是平台基于目录字段与平台整理标签的估算，不是官方评价，也不代表获奖概率。
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* 左侧：画像与计划 */}
        <div className="space-y-6 lg:col-span-4">
          <ProfileForm
            profile={profile}
            onChange={setProfile}
            onLoadSample={() => setProfile(SAMPLE_PROFILE)}
            onReset={() => setProfile(EMPTY_PROFILE)}
            isSample={isSample}
          />
          <PlanPanel
            items={plan.items}
            onRemove={plan.remove}
            onClear={plan.clear}
          />
        </div>

        {/* 右侧：筛选与结果 */}
        <div className="space-y-4 lg:col-span-8">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value)
                  setVisibleCount(PAGE_SIZE)
                }}
                placeholder="搜索竞赛名称、分类或学科，如：数学建模、人工智能"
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

            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="filter-category"
                  className="block text-xs font-medium text-slate-600"
                >
                  竞赛分类
                </label>
                <select
                  id="filter-category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value as CompetitionCategory | '全部')
                    setVisibleCount(PAGE_SIZE)
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500"
                >
                  <option value="全部">全部分类</option>
                  {COMPETITION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="sort-by"
                  className="block text-xs font-medium text-slate-600"
                >
                  排序方式
                </label>
                <select
                  id="sort-by"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as 'score' | 'index')}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500"
                >
                  <option value="score">按匹配度从高到低</option>
                  <option value="index">按目录序号</option>
                </select>
              </div>

              <div className="flex items-end">
                <label className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={featuredOnly}
                    onChange={(e) => {
                      setFeaturedOnly(e.target.checked)
                      setVisibleCount(PAGE_SIZE)
                    }}
                    className="h-4 w-4 accent-brand-600"
                  />
                  只看重点赛事（{CATALOG_STATS.featured} 项）
                </label>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <p>
                共匹配 <span className="font-semibold text-slate-900">{ranked.length}</span> 项 /
                目录 {CATALOG_STATS.total} 项
              </p>
              <div className="flex items-center gap-3">
                {hasFilter && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="font-medium text-brand-600 hover:text-brand-700"
                  >
                    重置筛选
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAlgorithm((v) => !v)}
                  aria-expanded={showAlgorithm}
                  className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  匹配度怎么算
                  <ChevronDown
                    className={cn(
                      'h-3.5 w-3.5 transition-transform',
                      showAlgorithm && 'rotate-180',
                    )}
                  />
                </button>
              </div>
            </div>

            {showAlgorithm && (
              <div className="mt-3 rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
                <p className="font-medium text-slate-800">
                  匹配度 = 五个维度加权求和，满分 100 分
                </p>
                <ul className="mt-2 space-y-1">
                  <li>
                    专业方向（{MATCH_WEIGHTS.major} 分）：画像专业方向是否在赛事面向学科内；
                    面向多学科的赛事按 60% 计分。
                  </li>
                  <li>
                    兴趣方向（{MATCH_WEIGHTS.interest} 分）：按命中的兴趣标签数量计分，最多取 3 个。
                  </li>
                  <li>
                    技能匹配（{MATCH_WEIGHTS.skill} 分）：重点赛事用其核心技能标签，
                    其余赛事用分类默认技能估算。
                  </li>
                  <li>
                    年级适配（{MATCH_WEIGHTS.grade} 分）：重点赛事按标注的适合年级，
                    未标注的赛事按 70% 计分。
                  </li>
                  <li>
                    时间投入（{MATCH_WEIGHTS.time} 分）：重点赛事按建议每周投入区间，
                    未标注的赛事按 60% 计分。
                  </li>
                </ul>
                <p className="mt-2 text-slate-500">
                  重点赛事（{CATALOG_STATS.featured} 项）使用深度字段，结果标记为「深度匹配」；
                  其余赛事只有目录级字段，标记为「基础匹配」。
                </p>
              </div>
            )}
          </section>

          {profile.skills.length === 0 && profile.interests.length === 0 && (
            <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs leading-relaxed text-amber-800">
              当前画像未填写技能与兴趣标签，匹配度主要来自专业方向、年级与时间投入，结果仅供参考。
              可以完善左侧画像，或点击「加载虚构示例画像」查看完整效果。
            </p>
          )}

          {ranked.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-medium text-slate-700">没有匹配的竞赛</p>
              <p className="mt-1 text-xs text-slate-500">
                可以更换关键词、切换分类，或取消「只看重点赛事」。
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={resetFilters}
              >
                重置筛选
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {visible.map((recommendation, index) => (
                  <RecommendationCard
                    key={recommendation.competition.id}
                    recommendation={recommendation}
                    rank={index + 1}
                    inPlan={plan.ids.has(recommendation.competition.id)}
                    onTogglePlan={() => plan.toggle(recommendation.competition.id)}
                    onOpenDetail={() => setDetailId(recommendation.competition.id)}
                  />
                ))}
              </div>

              {visibleCount < ranked.length && (
                <div className="flex justify-center pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  >
                    继续显示（已展示 {visible.length}/{ranked.length}）
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <CompetitionDetailDialog
        recommendation={detailRecommendation}
        open={detailId !== null}
        onOpenChange={(open) => {
          if (!open) setDetailId(null)
        }}
        inPlan={detailId ? plan.ids.has(detailId) : false}
        onTogglePlan={() => {
          if (detailId) plan.toggle(detailId)
        }}
      />
    </div>
  )
}
