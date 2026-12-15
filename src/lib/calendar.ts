import type {
  CalendarNode,
  CalendarNodeSource,
  CalendarNodeType,
  PlanTask,
} from '@/types'

/**
 * 竞赛日历工具（模块 2.2）。
 * 节点日期一律来自用户自定义或规划任务的建议日期，
 * 平台不录入、不推测主办方官方报名或比赛时间。
 */

export const NODE_TYPE_LABELS: Record<CalendarNodeType, string> = {
  signup: '报名提醒',
  submit: '材料提交',
  task: '阶段任务',
  mock: '模拟答辩',
}

export const NODE_TYPE_OPTIONS: CalendarNodeType[] = [
  'signup',
  'submit',
  'task',
  'mock',
]

export const NODE_SOURCE_LABELS: Record<CalendarNodeSource, string> = {
  plan: '规划同步',
  user: '用户自定义',
  sample: '脱敏示例',
}

export const NODE_TYPE_STYLES: Record<CalendarNodeType, string> = {
  signup: 'bg-amber-50 text-amber-700 border-amber-200',
  submit: 'bg-rose-50 text-rose-700 border-rose-200',
  task: 'bg-brand-50 text-brand-700 border-brand-200',
  mock: 'bg-violet-50 text-violet-700 border-violet-200',
}

/** 规划任务 → 日历节点类型（模拟答辩类任务单独归类） */
export function nodeTypeForTask(task: PlanTask): CalendarNodeType {
  return task.stage === 'defense' && task.title.includes('模拟答辩')
    ? 'mock'
    : 'task'
}

export function sortNodes(nodes: CalendarNode[]): CalendarNode[] {
  return [...nodes].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1
    if (a.done !== b.done) return a.done ? 1 : -1
    return a.title.localeCompare(b.title, 'zh-CN')
  })
}

function escapeICS(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

/** RFC 5545 要求每行不超过 75 字节，超出部分折行续写 */
function foldLine(line: string): string {
  if (line.length <= 70) return line
  const parts: string[] = []
  let rest = line
  parts.push(rest.slice(0, 70))
  rest = rest.slice(70)
  while (rest.length > 0) {
    parts.push(` ${rest.slice(0, 69)}`)
    rest = rest.slice(69)
  }
  return parts.join('\r\n')
}

function toICSDate(iso: string): string {
  return iso.replace(/-/g, '')
}

function toUTCStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  )
}

function nextDay(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y || 1970, (m || 1) - 1, (d || 1) + 1)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 生成标准 iCalendar（RFC 5545）文件内容，节点按全天事件导出 */
export function buildICS(nodes: CalendarNode[], stamp: Date): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CompetiMind//竞赛日历//CN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:CompetiMind 竞赛日历',
  ]

  const stampText = toUTCStamp(stamp)

  for (const node of sortNodes(nodes)) {
    const description = [
      `竞赛：${node.competitionName}`,
      `类型：${NODE_TYPE_LABELS[node.type]}`,
      `来源：${NODE_SOURCE_LABELS[node.source]}`,
      node.note ? `备注：${node.note}` : '',
      '日期为用户自定义或规划建议日期，非主办方官方时间。',
    ]
      .filter(Boolean)
      .join('\n')

    lines.push(
      'BEGIN:VEVENT',
      `UID:${node.id}@competimind.local`,
      `DTSTAMP:${stampText}`,
      `DTSTART;VALUE=DATE:${toICSDate(node.date)}`,
      `DTEND;VALUE=DATE:${toICSDate(nextDay(node.date))}`,
      `SUMMARY:${escapeICS(`${node.title}（${node.competitionName}）`)}`,
      `DESCRIPTION:${escapeICS(description)}`,
      `CATEGORIES:${escapeICS(NODE_TYPE_LABELS[node.type])}`,
      `STATUS:${node.done ? 'CONFIRMED' : 'TENTATIVE'}`,
      'END:VEVENT',
    )
  }

  lines.push('END:VCALENDAR')
  return `${lines.map(foldLine).join('\r\n')}\r\n`
}

/** 纯前端触发浏览器下载 */
export function downloadICS(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}
