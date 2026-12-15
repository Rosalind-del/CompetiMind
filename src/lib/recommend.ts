import { CATEGORY_DEFAULT_SKILLS, INTEREST_RULES } from '@/data/options'
import type {
  Competition,
  CompetitionCategory,
  MatchReason,
  Recommendation,
  StudentProfile,
} from '@/types'

/**
 * 规则推荐引擎（第二阶段）。
 *
 * 设计目标：可解释、零臆造。
 * - 每一分都对应一个可读理由，页面直接展示；
 * - 重点赛事（15 项）使用深度字段，标记为"深度匹配"；
 * - 其余赛事只有目录级字段，使用分类默认技能估算，标记为"基础匹配"；
 * - 不使用任何报名时间、获奖数据等未核实字段。
 *
 * 第四阶段接入大模型后，本引擎保留为基线与校验层。
 */

export const MATCH_WEIGHTS = {
  major: 30,
  interest: 25,
  skill: 20,
  grade: 10,
  time: 15,
} as const

export const MAX_SCORE =
  MATCH_WEIGHTS.major +
  MATCH_WEIGHTS.interest +
  MATCH_WEIGHTS.skill +
  MATCH_WEIGHTS.grade +
  MATCH_WEIGHTS.time

/** 赛事对技能的要求：重点赛事用深度字段，其余用分类默认值 */
function requiredSkills(competition: Competition): {
  skills: string[]
  source: 'featured' | 'category'
} {
  if (competition.featured) {
    return { skills: competition.featured.skills, source: 'featured' }
  }
  return {
    skills: CATEGORY_DEFAULT_SKILLS[competition.category],
    source: 'category',
  }
}

function matchMajor(profile: StudentProfile, competition: Competition): MatchReason {
  const max = MATCH_WEIGHTS.major
  const own = competition.disciplines

  if (own.includes(profile.major)) {
    return {
      key: 'major',
      label: '专业方向',
      score: max,
      max,
      matched: true,
      detail: `专业方向「${profile.major}」在赛事主要面向的学科范围内`,
    }
  }

  if (own.includes('综合/不限')) {
    return {
      key: 'major',
      label: '专业方向',
      score: Math.round(max * 0.6),
      max,
      matched: true,
      detail: '该赛事面向多学科，不限专业方向',
    }
  }

  return {
    key: 'major',
    label: '专业方向',
    score: 0,
    max,
    matched: false,
    detail: `主要面向：${own.join('、')}，与当前专业方向不一致`,
  }
}

function matchInterest(
  profile: StudentProfile,
  competition: Competition,
): MatchReason {
  const max = MATCH_WEIGHTS.interest
  const { skills } = requiredSkills(competition)

  if (profile.interests.length === 0) {
    return {
      key: 'interest',
      label: '兴趣方向',
      score: 0,
      max,
      matched: false,
      detail: '未填写兴趣标签',
    }
  }

  const hit = profile.interests.filter((interest) => {
    const rule = INTEREST_RULES[interest]
    if (!rule) return false
    return (
      rule.disciplines?.some((d) => competition.disciplines.includes(d)) === true ||
      rule.categories?.includes(competition.category) === true ||
      rule.skills?.some((s) => skills.includes(s)) === true
    )
  })

  const ratio = Math.min(1, hit.length / Math.min(profile.interests.length, 3))
  return {
    key: 'interest',
    label: '兴趣方向',
    score: Math.round(max * ratio),
    max,
    matched: hit.length > 0,
    detail:
      hit.length > 0
        ? `命中兴趣：${hit.join('、')}`
        : '与当前兴趣标签暂无交集',
  }
}

function matchSkill(
  profile: StudentProfile,
  competition: Competition,
): MatchReason {
  const max = MATCH_WEIGHTS.skill
  const { skills, source } = requiredSkills(competition)

  if (profile.skills.length === 0) {
    return {
      key: 'skill',
      label: '技能匹配',
      score: 0,
      max,
      matched: false,
      detail: '未填写技能标签',
    }
  }

  const overlap = profile.skills.filter((s) => skills.includes(s))
  const ratio = Math.min(1, overlap.length / Math.min(skills.length, 3))
  const prefix =
    source === 'featured' ? '核心技能' : '分类默认技能（估算）'

  return {
    key: 'skill',
    label: '技能匹配',
    score: Math.round(max * ratio),
    max,
    matched: overlap.length > 0,
    detail:
      overlap.length > 0
        ? `${prefix}具备 ${overlap.length}/${skills.length} 项：${overlap.join('、')}`
        : `${prefix}要求：${skills.join('、')}，当前技能未覆盖`,
  }
}

function matchGrade(
  profile: StudentProfile,
  competition: Competition,
): MatchReason {
  const max = MATCH_WEIGHTS.grade
  const featured = competition.featured

  if (!featured) {
    return {
      key: 'grade',
      label: '年级适配',
      score: Math.round(max * 0.7),
      max,
      matched: true,
      detail: '该赛事未标注年级要求，按通用适配计',
    }
  }

  if (featured.suitableGrades.includes(profile.grade)) {
    return {
      key: 'grade',
      label: '年级适配',
      score: max,
      max,
      matched: true,
      detail: `适合年级包含${profile.grade}`,
    }
  }

  return {
    key: 'grade',
    label: '年级适配',
    score: Math.round(max * 0.3),
    max,
    matched: false,
    detail: `标注适合年级为：${featured.suitableGrades.join('、')}`,
  }
}

function matchTime(
  profile: StudentProfile,
  competition: Competition,
): MatchReason {
  const max = MATCH_WEIGHTS.time
  const featured = competition.featured

  if (!featured) {
    return {
      key: 'time',
      label: '时间投入',
      score: Math.round(max * 0.6),
      max,
      matched: true,
      detail: '该赛事未标注投入建议，按中等计',
    }
  }

  const [min, maxHours] = featured.weeklyHours
  if (profile.weeklyHours >= min) {
    return {
      key: 'time',
      label: '时间投入',
      score: max,
      max,
      matched: true,
      detail:
        profile.weeklyHours > maxHours
          ? `每周可投入 ${profile.weeklyHours} 小时，高于建议区间（${min}–${maxHours} 小时/周）`
          : `每周可投入 ${profile.weeklyHours} 小时，满足建议区间（${min}–${maxHours} 小时/周）`,
    }
  }

  return {
    key: 'time',
    label: '时间投入',
    score: Math.round(max * (profile.weeklyHours / min)),
    max,
    matched: false,
    detail: `建议每周投入 ${min}–${maxHours} 小时，当前 ${profile.weeklyHours} 小时偏少`,
  }
}

/** 计算单个赛事与学生画像的匹配度与理由 */
export function matchCompetition(
  profile: StudentProfile,
  competition: Competition,
): Recommendation {
  const reasons: MatchReason[] = [
    matchMajor(profile, competition),
    matchInterest(profile, competition),
    matchSkill(profile, competition),
    matchGrade(profile, competition),
    matchTime(profile, competition),
  ]

  const score = reasons.reduce((sum, r) => sum + r.score, 0)

  return {
    competition,
    score,
    level: competition.featured ? 'deep' : 'basic',
    reasons,
  }
}

/** 批量计算并按匹配度排序（同分时重点赛事优先，再按目录序号） */
export function rankCompetitions(
  profile: StudentProfile,
  competitions: Competition[],
): Recommendation[] {
  return competitions
    .map((c) => matchCompetition(profile, c))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      if (a.level !== b.level) return a.level === 'deep' ? -1 : 1
      return a.competition.catalogIndex - b.competition.catalogIndex
    })
}

export interface CatalogFilter {
  keyword?: string
  category?: CompetitionCategory | '全部'
  featuredOnly?: boolean
}

/** 目录检索：关键词匹配名称、分类与学科标签 */
export function filterCompetitions(
  competitions: Competition[],
  filter: CatalogFilter,
): Competition[] {
  const keyword = (filter.keyword ?? '').trim().toLowerCase()
  const category = filter.category ?? '全部'

  return competitions.filter((c) => {
    if (category !== '全部' && c.category !== category) return false
    if (filter.featuredOnly && !c.featured) return false
    if (keyword === '') return true
    return (
      c.name.toLowerCase().includes(keyword) ||
      c.category.toLowerCase().includes(keyword) ||
      c.disciplines.some((d) => d.toLowerCase().includes(keyword))
    )
  })
}
