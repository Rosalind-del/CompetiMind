import { Check, Circle, Loader2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { AgentStep } from '@/types'

interface AgentTraceProps {
  /** 全部步骤标签 */
  labels: readonly string[]
  /** 已完成的步骤（含详情） */
  done: AgentStep[]
  running: boolean
  className?: string
}

/** 智能体分步执行轨迹：已完成 / 执行中 / 待执行 */
export function AgentTrace({ labels, done, running, className }: AgentTraceProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-200 bg-white p-4 sm:p-5',
        className,
      )}
    >
      <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
        智能体执行轨迹
      </p>
      <ol className="mt-3 space-y-2.5">
        {labels.map((label, index) => {
          const step = done[index]
          const isRunning = running && index === done.length
          return (
            <li key={label} className="flex items-start gap-2.5">
              <span className="mt-0.5 shrink-0">
                {step ? (
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                ) : isRunning ? (
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-brand-50 text-brand-600">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  </span>
                ) : (
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-slate-100 text-slate-400">
                    <Circle className="h-3 w-3" />
                  </span>
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    'text-sm font-medium',
                    step
                      ? 'text-slate-900'
                      : isRunning
                        ? 'text-brand-700'
                        : 'text-slate-400',
                  )}
                >
                  {index + 1}. {label}
                </p>
                {step?.detail && (
                  <p className="mt-0.5 text-xs leading-relaxed break-words text-slate-500">
                    {step.detail}
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
