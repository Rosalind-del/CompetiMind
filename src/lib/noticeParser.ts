import type {
  NoticeEvidence,
  NoticeField,
  NoticeFieldKey,
} from '@/types'

/**
 * 竞赛通知解析规则引擎（模块 2.3 · 智能体 1）。
 *
 * 设计目标：可解释、零臆造。
 * - 只做「原文里写了什么」的抽取，不推测、不补全；
 * - 每个字段都带原文摘录与段落序号，便于溯源定位；
 * - 通知未提及的字段固定返回「原文未明确提及，请人工核实」；
 * - 第四阶段接入大模型时，由 src/lib/agent.ts 的 AgentProvider 替换本实现，页面无需改动。
 */

export const MISSING_HINT = '原文未明确提及，请人工核实'

/** 章节标题行：一、二、三…（括号编号视为清单条目，不作为章节标题） */
const HEADING_RE = /^\s*[一二三四五六七八九十]+[、.．]/

interface FieldRule {
  key: NoticeFieldKey
  label: string
  /** 命中关键词（出现在标题行或正文行即视为候选） */
  keywords: string[]
  /** 句子级过滤：只有命中该正则的句子才计入 */
  sentenceFilter?: RegExp
  /** 句子级排除：命中该正则的句子归属其他字段，不计入本字段 */
  avoid?: RegExp
}

const FIELD_RULES: FieldRule[] = [
  {
    key: 'name',
    label: '比赛名称',
    keywords: ['竞赛', '大赛', '比赛', '邀请赛', '挑战赛', '杯'],
  },
  {
    key: 'theme',
    label: '主题方向',
    keywords: ['主题', '选题', '议题', '方向', '围绕'],
  },
  {
    key: 'audience',
    label: '参赛对象与组队规则',
    keywords: [
      '参赛对象',
      '参赛资格',
      '参赛队',
      '组队',
      '队员',
      '在校生',
      '年级',
      '指导教师',
      '个人或',
      '小队',
    ],
  },
  {
    key: 'deadline',
    label: '截止时间',
    keywords: ['截止', '提交时间', '报名时间', '前提交', '之前', '逾期'],
    sentenceFilter:
      /(\d{4}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日|\d{1,2}\s*月\s*\d{1,2}\s*日|\d{4}[-/.]\d{1,2}[-/.]\d{1,2})/,
  },
  {
    key: 'workForm',
    label: '作品形式与要求',
    keywords: [
      '作品形式',
      '作品要求',
      '作品',
      '报告',
      '格式',
      '页',
      '字数',
      '原型',
      '演示',
      '说明文档',
    ],
    // 「提交材料：…」「评审方式：…」这类带标签的句子归属其他字段，避免重复计入
    avoid: /^\s*(提交材料|材料清单|报送材料|需提交材料|评审方式|评分方式|评审标准)[：:]/,
  },
  {
    key: 'materials',
    label: '提交材料清单',
    keywords: ['提交材料', '材料清单', '需提交', '须提交', '报送', '附件'],
  },
  {
    key: 'review',
    label: '评审关注点',
    keywords: ['评审', '评分', '打分', '考察', '评判', '关注点'],
  },
  {
    key: 'notes',
    label: '特别注意事项',
    keywords: ['注意', '不得', '严禁', '取消资格', '原创', '逾期', '视为'],
  },
]

/** 按行切分段落（保留原文顺序，段落序号从 1 开始） */
export function splitParagraphs(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}

/** 把段落切成句子（保留句末标点） */
export function splitSentences(paragraph: string): string[] {
  const matched = paragraph.match(/[^。；！？!?;]+[。；！？!?;]?/g)
  if (!matched) return [paragraph]
  return matched.map((s) => s.trim()).filter((s) => s.length > 0)
}

/** 提取文本中出现的日期表达（只做原文抽取，不做换算或推测） */
export function extractDates(text: string): string[] {
  const patterns = [
    /\d{4}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日(?:\s*\d{1,2}\s*[:：]\s*\d{2})?/g,
    /\d{4}\s*[-/.]\s*\d{1,2}\s*[-/.]\s*\d{1,2}/g,
    /\d{1,2}\s*月\s*\d{1,2}\s*日/g,
  ]
  const found: string[] = []
  for (const pattern of patterns) {
    for (const item of text.match(pattern) ?? []) {
      const value = item.replace(/\s+/g, '')
      if (!found.includes(value)) found.push(value)
    }
  }
  return found
}

/** 清洗比赛名称：去掉「关于举办」「的通知」「【活动预告】」等外壳 */
function cleanName(raw: string): string {
  return raw
    .replace(/^【[^】]*】\s*/, '')
    .replace(/^关于(举办|开展|组织)?/, '')
    .replace(/的(通知|通知函|公告|预告)$/, '')
    .replace(/（[^）]*示例[^）]*）/g, '')
    .replace(/《|》/g, '')
    .trim()
}

interface Unit {
  /** 段落序号（从 1 开始） */
  paragraph: number
  text: string
}

interface Section {
  heading: string
  headingParagraph: number | null
  units: Unit[]
}

/** 按章节标题分组，便于「标题命中 → 整节入选」 */
function buildSections(paragraphs: string[]): Section[] {
  const sections: Section[] = []
  let current: Section = { heading: '', headingParagraph: null, units: [] }

  paragraphs.forEach((text, index) => {
    if (HEADING_RE.test(text) && text.length <= 40) {
      sections.push(current)
      current = { heading: text, headingParagraph: index + 1, units: [] }
      return
    }
    current.units.push({ paragraph: index + 1, text })
  })
  sections.push(current)
  return sections.filter(
    (section) => section.heading !== '' || section.units.length > 0,
  )
}

function hits(text: string, keywords: string[]): boolean {
  return keywords.some((keyword) => text.includes(keyword))
}

function pushUnique(list: string[], value: string): void {
  const trimmed = value.trim()
  if (trimmed.length === 0) return
  if (!list.includes(trimmed)) list.push(trimmed)
}

/** 抽取比赛名称 */
function extractName(paragraphs: string[]): NoticeField {
  const field: NoticeField = {
    key: 'name',
    label: '比赛名称',
    items: [],
    found: false,
    evidence: [],
    missingHint: MISSING_HINT,
  }

  // 优先取书名号/引号中的名称
  for (let i = 0; i < Math.min(paragraphs.length, 6); i += 1) {
    const paragraph = paragraphs[i]
    const quoted = paragraph.match(/《([^》]{4,60})》|「([^」]{4,60})」/)
    if (quoted && /赛|杯|挑战|邀请/.test(quoted[0])) {
      const name = cleanName(quoted[1] ?? quoted[2] ?? quoted[0])
      field.items.push(name)
      field.evidence.push({ paragraph: i + 1, quote: paragraph })
      field.found = true
      return field
    }
  }

  // 否则取首个同时含「赛事词 + 通知/举办/预告」的段落
  for (let i = 0; i < Math.min(paragraphs.length, 6); i += 1) {
    const paragraph = paragraphs[i]
    if (
      /赛|杯|挑战/.test(paragraph) &&
      /(通知|举办|开展|预告|公告)/.test(paragraph) &&
      paragraph.length <= 60
    ) {
      field.items.push(cleanName(paragraph))
      field.evidence.push({ paragraph: i + 1, quote: paragraph })
      field.found = true
      return field
    }
  }

  return field
}

/** 把材料清单句子拆成逐条材料（如「提交材料：A、B、C」） */
function splitMaterialSentence(sentence: string): string[] {
  const withoutLabel = sentence.replace(/^[^：:]{0,12}[：:]/, '')
  const parts = withoutLabel
    .split(/[、，,]/)
    .map((part) => part.replace(/[。；;]+$/, '').trim())
    .filter((part) => part.length >= 2)
  return parts.length >= 2 ? parts : [sentence.trim()]
}

/** 按规则抽取单个字段：优先按章节标题归属，其次按关键词扫描 */
function extractField(rule: FieldRule, sections: Section[]): NoticeField {
  const field: NoticeField = {
    key: rule.key,
    label: rule.label,
    items: [],
    found: false,
    evidence: [],
    missingHint: MISSING_HINT,
  }

  const evidence: NoticeEvidence[] = []

  const collect = (requireKeyword: boolean) => {
    for (const section of sections) {
      const headingHit = section.heading !== '' && hits(section.heading, rule.keywords)
      for (const unit of section.units) {
        const unitHit = hits(unit.text, rule.keywords)
        if (requireKeyword && !unitHit) continue
        for (const sentence of splitSentences(unit.text)) {
          // 章节标题命中时整节入选；否则只取命中关键词的句子
          if (requireKeyword && !headingHit && !hits(sentence, rule.keywords)) continue
          if (rule.avoid?.test(sentence)) continue
          if (rule.sentenceFilter && !rule.sentenceFilter.test(sentence)) continue

          const pieces =
            rule.key === 'materials' ? splitMaterialSentence(sentence) : [sentence]
          for (const piece of pieces) {
            pushUnique(field.items, piece)
            if (
              !evidence.some((e) => e.paragraph === unit.paragraph && e.quote === piece)
            ) {
              evidence.push({ paragraph: unit.paragraph, quote: piece })
            }
          }
        }
      }
    }
  }

  // 先看是否有章节标题命中（如「四、作品形式与要求」），命中则只取这些章节，避免跨字段串味
  const hasHeadingHit = sections.some(
    (section) => section.heading !== '' && hits(section.heading, rule.keywords),
  )
  if (hasHeadingHit) {
    for (const section of sections) {
      if (section.heading === '' || !hits(section.heading, rule.keywords)) continue
      for (const unit of section.units) {
        for (const sentence of splitSentences(unit.text)) {
          if (rule.avoid?.test(sentence)) continue
          if (rule.sentenceFilter && !rule.sentenceFilter.test(sentence)) continue
          const pieces =
            rule.key === 'materials' ? splitMaterialSentence(sentence) : [sentence]
          for (const piece of pieces) {
            pushUnique(field.items, piece)
            if (
              !evidence.some((e) => e.paragraph === unit.paragraph && e.quote === piece)
            ) {
              evidence.push({ paragraph: unit.paragraph, quote: piece })
            }
          }
        }
      }
    }
  } else {
    collect(true)
  }

  field.items = field.items.slice(0, 8)
  field.evidence = evidence.slice(0, 8)
  field.found = field.items.length > 0
  return field
}

export interface NoticeParseOutput {
  title: string
  paragraphs: string[]
  fields: NoticeField[]
}

/** 解析竞赛通知文本（纯规则，同步） */
export function parseNoticeText(text: string): NoticeParseOutput {
  const paragraphs = splitParagraphs(text)
  const sections = buildSections(paragraphs)

  const fields: NoticeField[] = FIELD_RULES.map((rule) =>
    rule.key === 'name' ? extractName(paragraphs) : extractField(rule, sections),
  )

  const nameField = fields.find((field) => field.key === 'name')
  const title = nameField?.found ? nameField.items[0] : '未识别比赛名称'

  return { title, paragraphs, fields }
}

/** 统计解析结果的完整度（用于页面提示） */
export function countFoundFields(fields: NoticeField[]): {
  found: number
  total: number
} {
  return {
    found: fields.filter((field) => field.found).length,
    total: fields.length,
  }
}
