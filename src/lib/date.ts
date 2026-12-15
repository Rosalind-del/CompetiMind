/**
 * 本地日期工具。
 * 统一使用 YYYY-MM-DD 字符串传递日期，避免 UTC 偏移导致的「差一天」问题。
 * 注意：不要在组件渲染过程中直接调用 new Date()，统一经由 getTodayISO()。
 */

export function toISODate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y || 1970, (m || 1) - 1, d || 1)
}

export function isValidISODate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false
  return toISODate(parseISODate(iso)) === iso
}

export function getTodayISO(): string {
  return toISODate(new Date())
}

export function addDays(iso: string, days: number): string {
  const date = parseISODate(iso)
  date.setDate(date.getDate() + days)
  return toISODate(date)
}

/** from 到 to 的天数差（to 更晚为正） */
export function diffDays(from: string, to: string): number {
  const a = parseISODate(from).getTime()
  const b = parseISODate(to).getTime()
  return Math.round((b - a) / 86_400_000)
}

export function formatMonthDay(iso: string): string {
  const date = parseISODate(iso)
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

export function formatFullDate(iso: string): string {
  const date = parseISODate(iso)
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

export function weekdayLabel(iso: string): string {
  return WEEKDAYS[parseISODate(iso).getDay()] ?? ''
}

export function getYear(iso: string): number {
  return parseISODate(iso).getFullYear()
}

export function getMonth(iso: string): number {
  return parseISODate(iso).getMonth() + 1
}

export function getDayOfMonth(iso: string): number {
  return parseISODate(iso).getDate()
}

export interface MonthCell {
  date: string
  inMonth: boolean
}

/** 生成月历网格：周一起始，补齐前后月日期，固定 6 行 × 7 列 */
export function getMonthGrid(year: number, month: number): MonthCell[] {
  const first = new Date(year, month - 1, 1)
  const offset = (first.getDay() + 6) % 7 // 周一 = 0
  const start = new Date(year, month - 1, 1 - offset)

  const cells: MonthCell[] = []
  for (let i = 0; i < 42; i += 1) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    cells.push({
      date: toISODate(date),
      inMonth: date.getMonth() === month - 1 && date.getFullYear() === year,
    })
  }
  return cells
}

/** 相对今天的自然语言描述 */
export function describeDistance(today: string, date: string): string {
  const diff = diffDays(today, date)
  if (diff === 0) return '今天'
  if (diff === 1) return '明天'
  if (diff === -1) return '昨天'
  return diff > 0 ? `还有 ${diff} 天` : `已过 ${Math.abs(diff)} 天`
}
