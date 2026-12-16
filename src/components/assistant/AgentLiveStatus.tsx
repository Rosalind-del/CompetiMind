import { Check, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/cn'

interface AgentLiveStatusProps {
  /** 步骤文案，按顺序展示 */
  steps: string[]
  /** 卡片标题 */
  title?: string
  /** 补充说明（如「大模型响应通常需要数秒」） */
  hint?: string
  /** 每步的模拟停留时长（毫秒），仅用于等待期视觉推进 */
  stepIntervalMs?: number
  className?: string
}

/**
 * v1.1：大模型思考等待的实时反馈卡片。
 *
 * 触发智能体后不等接口返回，立即挂载并平滑滚动到可视区；
 * 步骤按预估节奏逐个推进（最后一步保持执行中），消除调用大模型 5–15 秒的静止感。
 *
 * 用法：由父组件在 running 期间条件渲染（`{running && <AgentLiveStatus … />}`），
 * 每次重新执行都会重新挂载，步骤从头开始。
 * 说明：步骤推进为等待期的视觉反馈，真实执行轨迹以完成后的「智能体执行轨迹」为准。
 */
export function AgentLiveStatus({
  steps,
  title = '智能体正在执行步骤',
  hint,
  stepIntervalMs = 1600,
  className,
}: AgentLiveStatusProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)

  // 挂载时自动平滑滚动到可视区
  useEffect(() => {
    containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [])

  // 按预估节奏推进当前步骤；最后一步保持执行中直到接口返回
  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev < steps.length - 1 ? prev + 1 : prev))
    }, stepIntervalMs)
    return () => window.clearInterval(timer)
  }, [steps.length, stepIntervalMs])

  return (
    <div
      ref={containerRef}
      role="status"
      aria-live="polite"
      className={cn(
        'scroll-mt-24 rounded-2xl border border-brand-200 bg-gradient-to-r from-brand-50/80 via-white to-violet-50/70 p-4 sm:p-5',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="relative grid h-6 w-6 place-items-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-brand-300/50" />
          <Loader2 className="relative h-4 w-4 animate-spin text-brand-600" />
        </span>
        <p className="text-sm font-semibold text-brand-800">{title}</p>
        <span className="text-[11px] text-brand-600">
          第 {Math.min(index + 1, steps.length)} / {steps.length} 步
        </span>
      </div>

      <ol className="mt-3 space-y-2">
        {steps.map((label, stepIndex) => {
          const done = stepIndex < index
          const current = stepIndex === index
          return (
            <li key={label} className="flex items-start gap-2.5">
              <span className="mt-0.5 shrink-0">
                {done ? (
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                ) : current ? (
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-brand-50 text-brand-600">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  </span>
                ) : (
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-slate-100">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                  </span>
                )}
              </span>
              <span
                className={cn(
                  'text-xs leading-relaxed',
                  done
                    ? 'text-slate-600'
                    : current
                      ? 'font-medium text-brand-800'
                      : 'text-slate-400',
                )}
              >
                {stepIndex + 1}. {label}
              </span>
            </li>
          )
        })}
      </ol>

      {/* 柔和进度条：等待期持续流动 */}
      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-brand-100">
        <div className="bg-brand-gradient h-full w-1/3 animate-pulse rounded-full" />
      </div>

      {hint && (
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">{hint}</p>
      )}
    </div>
  )
}
