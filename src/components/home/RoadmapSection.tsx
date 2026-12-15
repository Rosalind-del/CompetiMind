import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROADMAP } from '@/config/site'
import { cn } from '@/lib/cn'
import { SectionHeading } from '@/components/ui/SectionHeading'

/** 开发路线图：六个阶段，已完成与下一阶段高亮 */
export function RoadmapSection() {
  /** 第一个尚未完成的阶段视为「下一阶段」 */
  const nextPhase = ROADMAP.find((item) => item.status !== '已完成')?.phase

  return (
    <section className="border-t border-slate-200/70 bg-slate-50 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Roadmap"
          title="分阶段推进，先跑通再扩展"
          description="每个阶段都有明确交付物与验证方式，避免一次性堆叠未经验证的代码。"
        />

        <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ROADMAP.map((item) => {
            const done = item.status === '已完成'
            const active = item.phase === nextPhase
            return (
              <li
                key={item.phase}
                className={cn(
                  'rounded-2xl border p-5 transition-colors',
                  active
                    ? 'border-brand-300 bg-white shadow-sm shadow-brand-500/5'
                    : 'border-slate-200 bg-white/60',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'text-xs font-semibold tracking-wider uppercase',
                      active ? 'text-brand-600' : 'text-slate-400',
                    )}
                  >
                    {item.phase}
                  </span>
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-xs font-medium',
                      done
                        ? 'bg-emerald-50 text-emerald-700'
                        : active
                          ? 'bg-brand-50 text-brand-700'
                          : 'bg-slate-100 text-slate-500',
                    )}
                  >
                    {active ? '下一阶段' : item.status}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.summary}
                </p>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}

/** 首页底部行动区 */
export function CtaSection() {
  return (
    <section className="py-16 sm:py-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="bg-brand-gradient relative overflow-hidden rounded-3xl px-6 py-12 text-center text-white shadow-lg sm:px-12 sm:py-16">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            从一次清晰的选赛开始
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
            现在可以浏览已核实的竞赛目录，并进入工作台体验已全部实现的六大核心模块。
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/app"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-brand-700 shadow-sm transition-colors hover:bg-brand-50"
            >
              进入工作台
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#competitions"
              className="inline-flex items-center gap-2 rounded-xl border border-white/40 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              浏览竞赛目录
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
