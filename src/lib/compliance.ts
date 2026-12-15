import { extractDates, splitSentences } from '@/lib/noticeParser'
import type {
  ComplianceItem,
  ComplianceStatus,
  ComplianceSummary,
  NoticeEvidence,
  NoticeField,
  ParsedNotice,
} from '@/types'

/**
 * 作品合规检查规则引擎（模块 2.3 · 智能体 2）。
 *
 * 设计目标：可解释、零臆造。
 * - 检查项完全来自「竞赛通知解析结果」，不引入通知之外的要求；
 * - 每条检查项都给出通知原文依据、判定理由与修改建议；
 * - 通知未提及的维度不纳入检查，并在报告中如实列出；
 * - 本检查是辅助核查工具，不代表官方评审结论。
 */

export const COMPLIANCE_DISCLAIMER =
  '本检查为辅助核查工具，不代表官方评审结论：判定基于关键词与规则匹配，仅提示可能存在的缺口，最终是否符合要求请以主办方官方公告与评审标准为准。'

interface SignalRule {
  /** 命中该规则的要求文本 */
  match: RegExp
  /** 作品说明书中视为「已覆盖」的信号词 */
  signals: string[]
  /** 该要求在页面上的简称 */
  label: string
}

/**
 * 信号词规则库：把通知中的常见要求映射到作品说明书里可检索的信号。
 * 说明：规则库为平台整理的通用映射，仅用于辅助核查，不等同于官方评审标准。
 */
const SIGNAL_RULES: SignalRule[] = [
  {
    label: '报名表',
    match: /报名表|报名信息表|报名信息/,
    signals: ['报名表', '报名信息表', '报名信息'],
  },
  {
    label: '签字或盖章',
    match: /签字|签名|盖章/,
    signals: ['签字', '签名', '盖章'],
  },
  {
    label: '报告或说明文档',
    match: /报告|说明书|说明文档|文档/,
    signals: ['报告', '说明书', '说明文档', '文档'],
  },
  {
    label: '页数或字数',
    match: /页|字数/,
    signals: ['页', '字数'],
  },
  {
    label: '文件格式',
    match: /PDF|Word|docx|格式/i,
    signals: ['PDF', 'Word', 'docx', '格式'],
  },
  {
    label: '代码或源码',
    match: /代码|源码|程序/,
    signals: ['代码', '源码', '程序', '脚本'],
  },
  {
    label: '压缩包',
    match: /压缩包|打包|zip/i,
    signals: ['压缩包', '打包', 'zip'],
  },
  {
    label: '在线访问地址',
    match: /在线访问|访问地址|演示链接|网址|链接|在线/,
    signals: [
      'http',
      'www.',
      '网址',
      '链接',
      '访问地址',
      '在线访问',
      '演示地址',
      '部署地址',
    ],
  },
  {
    label: '协作过程记录',
    match: /协作记录|过程记录|贡献记录/,
    signals: ['协作记录', '过程记录', '贡献记录', '协作过程'],
  },
  {
    label: '成员分工与贡献',
    match: /分工|贡献/,
    signals: ['分工', '贡献', '成员分工'],
  },
  {
    label: '硬件原型',
    match: /原型|实物|样机|硬件/,
    signals: ['原型', '实物', '样机', '硬件'],
  },
  {
    label: '视频或演示文稿',
    match: /视频|PPT|演示文稿|幻灯片/i,
    signals: ['视频', 'PPT', '演示文稿', '幻灯片'],
  },
  {
    label: '原创性声明',
    match: /原创|抄袭|查重|知识产权/,
    signals: ['原创', '抄袭', '查重', '知识产权'],
  },
  {
    label: '现场展示',
    match: /展示|演示|答辩/,
    signals: ['展示', '演示', '答辩'],
  },
]

/** 拆出可检索的关键词（用于没有命中规则库时的兜底比对） */
function significantTokens(text: string): string[] {
  return text
    .split(/[、，,。；;：:（）()与和及以及\s]+/)
    .map((token) =>
      token
        .replace(/^(评审委员会|评委|评审组)?(重点|主要)?(考察|关注|根据|依据)/, '')
        .trim(),
    )
    .filter((token) => token.length >= 3)
}

/** 在作品说明书中找出包含信号的句子（用于展示判定依据，忽略空白差异） */
function findMatchedSentences(workText: string, signals: string[]): string[] {
  const matched: string[] = []
  const normalize = (value: string) => value.replace(/\s+/g, '')
  const normalizedSignals = signals.map(normalize).filter((s) => s.length > 0)
  for (const paragraph of workText.split(/\r?\n/)) {
    for (const sentence of splitSentences(paragraph)) {
      const flat = normalize(sentence)
      if (normalizedSignals.some((signal) => flat.includes(signal))) {
        if (!matched.includes(sentence)) matched.push(sentence)
      }
    }
  }
  return matched.slice(0, 3)
}

interface Judgement {
  status: ComplianceStatus
  matched: string[]
  reason: string
}

/** 按规则库 + 关键词兜底判定单条要求是否被作品说明书覆盖 */
function judge(requirement: string, workText: string): Judgement {
  const groups = SIGNAL_RULES.filter((rule) => rule.match.test(requirement))

  if (groups.length > 0) {
    const satisfied: string[] = []
    const missingLabels: string[] = []
    const matched: string[] = []

    for (const group of groups) {
      const hit = group.signals.filter((signal) => workText.includes(signal))
      if (hit.length > 0) {
        satisfied.push(group.label)
        matched.push(...findMatchedSentences(workText, hit))
      } else {
        missingLabels.push(group.label)
      }
    }

    if (missingLabels.length === 0) {
      return {
        status: 'pass',
        matched: matched.slice(0, 3),
        reason: `作品说明书已覆盖：${satisfied.join('、')}`,
      }
    }
    if (satisfied.length > 0) {
      return {
        status: 'partial',
        matched: matched.slice(0, 3),
        reason: `已覆盖 ${satisfied.join('、')}；未覆盖 ${missingLabels.join('、')}`,
      }
    }
    return {
      status: 'missing',
      matched: [],
      reason: `未检索到：${missingLabels.join('、')}`,
    }
  }

  // 规则库未覆盖时，退化为关键词重合度比对（保守判定）
  const tokens = significantTokens(requirement)
  const hitTokens = tokens.filter((token) => workText.includes(token))
  const matched = findMatchedSentences(workText, hitTokens)

  if (tokens.length === 0) {
    return {
      status: 'partial',
      matched: [],
      reason: '该要求无法自动判定，请人工核对',
    }
  }
  if (hitTokens.length >= 2 && hitTokens.length / tokens.length >= 0.4) {
    return {
      status: 'pass',
      matched,
      reason: `作品说明书出现相关表述：${hitTokens.slice(0, 3).join('、')}`,
    }
  }
  if (hitTokens.length > 0) {
    return {
      status: 'partial',
      matched,
      reason: `仅部分相关表述：${hitTokens.slice(0, 3).join('、')}，请人工核对`,
    }
  }
  return {
    status: 'missing',
    matched: [],
    reason: '作品说明书中未检索到相关表述',
  }
}

function buildSuggestion(status: ComplianceStatus, requirement: string): string {
  const short = requirement.length > 40 ? `${requirement.slice(0, 40)}…` : requirement
  if (status === 'pass') {
    return '当前表述已覆盖该要求，提交前建议再对照原文确认细节（如格式、命名、签章）。'
  }
  if (status === 'partial') {
    return `请补全该要求中尚未覆盖的部分：${short}`
  }
  return `作品说明书缺少该项内容，请按通知要求补充：${short}`
}

interface DraftItem {
  dimension: string
  requirement: string
  basis: NoticeEvidence[]
  judgement: Judgement
}

/** 参赛对象与组队规则：按「成员 / 分工 / 指导教师」三组信号判定 */
function judgeAudience(workText: string): Judgement {
  const groups: { label: string; signals: string[] }[] = [
    { label: '团队成员', signals: ['队员', '成员', '团队', '小组', '队长'] },
    { label: '角色分工', signals: ['分工', '负责', '承担'] },
    { label: '指导教师', signals: ['指导教师', '指导老师'] },
  ]
  const satisfied: string[] = []
  const missing: string[] = []
  const matched: string[] = []

  for (const group of groups) {
    const hit = group.signals.filter((signal) => workText.includes(signal))
    if (hit.length > 0) {
      satisfied.push(group.label)
      matched.push(...findMatchedSentences(workText, hit))
    } else {
      missing.push(group.label)
    }
  }

  if (missing.length === 0) {
    return {
      status: 'pass',
      matched: matched.slice(0, 3),
      reason: `已写明：${satisfied.join('、')}`,
    }
  }
  if (satisfied.length > 0) {
    return {
      status: 'partial',
      matched: matched.slice(0, 3),
      reason: `已写明 ${satisfied.join('、')}；未写明 ${missing.join('、')}`,
    }
  }
  return {
    status: 'missing',
    matched: [],
    reason: '作品说明书未写明团队成员、分工与指导教师',
  }
}

/** 主题方向：优先比对通知中的引号主题，其次看是否写明选题方向 */
function judgeTheme(field: NoticeField, workText: string): Judgement {
  const requirement = field.items.join(' ')
  const quoted = requirement.match(/「([^」]+)」|《([^》]+)》/)
  const themeText = quoted?.[1] ?? quoted?.[2]

  if (themeText && workText.includes(themeText)) {
    return {
      status: 'pass',
      matched: findMatchedSentences(workText, [themeText]),
      reason: `作品说明书已写明主题「${themeText}」`,
    }
  }

  const topicSignals = ['选题', '主题', '方向', '围绕', '针对']
  const hit = topicSignals.filter((signal) => workText.includes(signal))
  if (hit.length > 0) {
    return {
      status: themeText ? 'partial' : 'pass',
      matched: findMatchedSentences(workText, hit),
      reason: themeText
        ? `已写明选题方向，但未出现通知主题「${themeText}」，请人工确认是否契合`
        : '已写明选题方向',
    }
  }
  return {
    status: 'missing',
    matched: [],
    reason: '作品说明书未写明选题方向与主题',
  }
}

interface DateValue {
  year: number
  month: number
  day: number
  raw: string
}

/** 解析原文日期（只解析原文写明的日期，不做推测） */
function parseDateValue(raw: string): DateValue | null {
  const full = raw.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/)
  if (full) {
    return {
      year: Number(full[1]),
      month: Number(full[2]),
      day: Number(full[3]),
      raw,
    }
  }
  const iso = raw.match(/(\d{4})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})/)
  if (iso) {
    return {
      year: Number(iso[1]),
      month: Number(iso[2]),
      day: Number(iso[3]),
      raw,
    }
  }
  return null
}

/** 截止时间：比对作品说明书中写明的计划日期与通知截止日期 */
function judgeDeadline(field: NoticeField, workText: string): Judgement {
  const noticeDates = extractDates(field.items.join(' '))
  const workDates = extractDates(workText)
  const deadline = noticeDates.map(parseDateValue).find((d): d is DateValue => d !== null)
  const plan = workDates.map(parseDateValue).find((d): d is DateValue => d !== null)

  if (!deadline) {
    return {
      status: 'partial',
      matched: [],
      reason: `通知中的时间表达（${noticeDates.join('、') || '无'}）未写明年份，无法自动比对，请人工核对`,
    }
  }
  if (!plan) {
    return {
      status: 'missing',
      matched: [],
      reason: '作品说明书未写明计划提交时间',
    }
  }

  const toNumber = (d: DateValue) => d.year * 10000 + d.month * 100 + d.day
  const matched = findMatchedSentences(workText, workDates)

  if (toNumber(plan) <= toNumber(deadline)) {
    return {
      status: 'pass',
      matched,
      reason: `计划时间 ${plan.raw} 不晚于通知截止时间 ${deadline.raw}`,
    }
  }
  return {
    status: 'partial',
    matched,
    reason: `计划时间 ${plan.raw} 晚于通知截止时间 ${deadline.raw}，请确认是否需要提前`,
  }
}

export interface ComplianceCheckInput {
  notice: ParsedNotice
  workText: string
  workTitle: string
}

/** 生成合规检查项与汇总（纯规则，同步） */
export function runComplianceCheck(input: ComplianceCheckInput): {
  items: ComplianceItem[]
  skipped: string[]
  summary: ComplianceSummary
} {
  const { notice, workText } = input
  const drafts: DraftItem[] = []
  const skipped: string[] = []

  const fieldOf = (key: NoticeField['key']) =>
    notice.fields.find((field) => field.key === key)

  // 主题方向
  const theme = fieldOf('theme')
  if (theme?.found) {
    drafts.push({
      dimension: '主题方向',
      requirement: theme.items.join('；'),
      basis: theme.evidence,
      judgement: judgeTheme(theme, workText),
    })
  } else {
    skipped.push('主题方向（通知未明确提及，未纳入检查）')
  }

  // 参赛对象与组队规则
  const audience = fieldOf('audience')
  if (audience?.found) {
    drafts.push({
      dimension: '团队成员与分工',
      requirement: audience.items.join('；'),
      basis: audience.evidence,
      judgement: judgeAudience(workText),
    })
  } else {
    skipped.push('团队成员与分工（通知未明确提及，未纳入检查）')
  }

  // 作品形式与要求（逐句检查）
  const workForm = fieldOf('workForm')
  if (workForm?.found) {
    for (const item of workForm.items) {
      drafts.push({
        dimension: '作品形式与要求',
        requirement: item,
        basis: workForm.evidence.filter((e) => e.quote === item),
        judgement: judge(item, workText),
      })
    }
  } else {
    skipped.push('作品形式与要求（通知未明确提及，未纳入检查）')
  }

  // 提交材料清单（逐条检查）
  const materials = fieldOf('materials')
  if (materials?.found) {
    for (const item of materials.items) {
      drafts.push({
        dimension: '提交材料',
        requirement: item,
        basis: materials.evidence.filter((e) => e.quote === item),
        judgement: judge(item, workText),
      })
    }
  } else {
    skipped.push('提交材料清单（通知未明确提及，未纳入检查）')
  }

  // 截止时间
  const deadline = fieldOf('deadline')
  if (deadline?.found) {
    drafts.push({
      dimension: '提交时间安排',
      requirement: deadline.items.join('；'),
      basis: deadline.evidence,
      judgement: judgeDeadline(deadline, workText),
    })
  } else {
    skipped.push('提交时间安排（通知未明确提及，未纳入检查）')
  }

  // 评审关注点
  const review = fieldOf('review')
  if (review?.found) {
    drafts.push({
      dimension: '评审关注点回应',
      requirement: review.items.join('；'),
      basis: review.evidence,
      judgement: judge(review.items.join(' '), workText),
    })
  } else {
    skipped.push('评审关注点回应（通知未明确提及，未纳入检查）')
  }

  // 特别注意事项
  const notes = fieldOf('notes')
  if (notes?.found) {
    for (const item of notes.items) {
      // 流程性条款（如「逾期视为自动放弃」）无法从作品说明书判定，归入未纳入检查的维度
      const isProcedural =
        /取消(参赛)?资格|自动放弃|不予受理|视为|逾期/.test(item) &&
        !/原创|抄袭|查重|签字|盖章|命名|格式|字数|页/.test(item)
      if (isProcedural) {
        skipped.push(`流程性条款（无需在作品说明书中体现，请人工知悉）：${item}`)
        continue
      }
      drafts.push({
        dimension: '特别注意事项',
        requirement: item,
        basis: notes.evidence.filter((e) => e.quote === item),
        judgement: judge(item, workText),
      })
    }
  } else {
    skipped.push('特别注意事项（通知未明确提及，未纳入检查）')
  }

  const items: ComplianceItem[] = drafts.map((draft, index) => ({
    id: `ci-${index + 1}`,
    dimension: draft.dimension,
    status: draft.judgement.status,
    requirement: draft.requirement,
    basis: draft.basis,
    matched: draft.judgement.matched,
    suggestion: buildSuggestion(draft.judgement.status, draft.requirement),
  }))

  const pass = items.filter((item) => item.status === 'pass').length
  const partial = items.filter((item) => item.status === 'partial').length
  const missing = items.filter((item) => item.status === 'missing').length
  const total = items.length

  return {
    items,
    skipped,
    summary: {
      pass,
      partial,
      missing,
      total,
      rate: total === 0 ? 0 : Math.round(((pass + partial * 0.5) / total) * 100),
    },
  }
}
