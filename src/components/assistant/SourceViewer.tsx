import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface SourceViewerProps {
  /** 原文段落（序号从 1 开始） */
  paragraphs: string[]
  /** 需要高亮的原文摘录 */
  quotes: string[]
  /** 聚焦段落序号 */
  focusParagraph?: number | null
  className?: string
}

interface Segment {
  text: string
  hit: boolean
}

/** 把段落拆成「普通 / 命中」片段，用于高亮原文摘录 */
function splitByQuotes(text: string, quotes: string[]): Segment[] {
  const valid = quotes
    .filter((quote) => quote.length > 0 && text.includes(quote))
    .sort((a, b) => b.length - a.length)

  if (valid.length === 0) return [{ text, hit: false }]

  const segments: Segment[] = []
  let rest = text

  while (rest.length > 0) {
    let earliest = -1
    let earliestQuote = ''
    for (const quote of valid) {
      const index = rest.indexOf(quote)
      if (index >= 0 && (earliest === -1 || index < earliest)) {
        earliest = index
        earliestQuote = quote
      }
    }
    if (earliest === -1) {
      segments.push({ text: rest, hit: false })
      break
    }
    if (earliest > 0) {
      segments.push({ text: rest.slice(0, earliest), hit: false })
    }
    segments.push({ text: earliestQuote, hit: true })
    rest = rest.slice(earliest + earliestQuote.length)
  }

  return segments
}

function renderHighlighted(text: string, quotes: string[]): ReactNode {
  return splitByQuotes(text, quotes).map((segment, index) =>
    segment.hit ? (
      <mark
        key={index}
        className="rounded bg-amber-100 px-0.5 text-slate-900 ring-1 ring-amber-200"
      >
        {segment.text}
      </mark>
    ) : (
      <span key={index}>{segment.text}</span>
    ),
  )
}

/** 原文溯源查看器：按段落编号展示通知原文，并高亮被引用的片段 */
export function SourceViewer({
  paragraphs,
  quotes,
  focusParagraph,
  className,
}: SourceViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Map<number, HTMLLIElement>>(new Map())

  // v1.1：聚焦段落变化时，仅在查看器内部滚动到该段（不滚动整页），
  // 配合桌面端 sticky 固定面板实现「点击定位原文 → 右侧直接高亮」。
  useEffect(() => {
    if (!focusParagraph) return
    const container = containerRef.current
    const target = itemRefs.current.get(focusParagraph)
    if (!container || !target) return
    const offset = target.offsetTop - container.offsetTop - 24
    container.scrollTo({ top: Math.max(0, offset), behavior: 'smooth' })
  }, [focusParagraph, paragraphs])

  return (
    <div
      ref={containerRef}
      className={cn(
        'max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-3',
        className,
      )}
    >
      <ol className="space-y-2">
        {paragraphs.map((paragraph, index) => {
          const number = index + 1
          const focused = focusParagraph === number
          return (
            <li
              key={number}
              ref={(node) => {
                if (node) itemRefs.current.set(number, node)
                else itemRefs.current.delete(number)
              }}
              className={cn(
                'flex gap-2.5 rounded-lg px-2 py-1.5 transition-colors',
                focused ? 'bg-amber-50/80 ring-1 ring-amber-200' : '',
              )}
            >
              <span className="mt-0.5 h-5 w-6 shrink-0 rounded bg-slate-200/70 text-center text-[11px] leading-5 font-medium text-slate-600">
                {number}
              </span>
              <p className="min-w-0 flex-1 text-xs leading-relaxed break-words text-slate-700">
                {renderHighlighted(paragraph, quotes)}
              </p>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
