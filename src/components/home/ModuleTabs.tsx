import { ArrowRight, CircleCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MODULES } from '@/data/modules'
import { cn } from '@/lib/cn'
import { SectionHeading } from '@/components/ui/SectionHeading'

/** 六大核心模块：左侧切换，右侧展示该模块的规划能力与入口 */
export function ModuleTabs() {
  const [activeId, setActiveId] = useState(MODULES[0].id)
  const active = MODULES.find((m) => m.id === activeId) ?? MODULES[0]
  const ActiveIcon = active.icon

  return (
    <section id="modules" className="scroll-mt-16 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Core Modules"
          title="六大核心模块，覆盖竞赛全生命周期"
          description="从选赛、规划、备赛到成果沉淀，每个模块解决一个明确的痛点。点击左侧模块查看核心能力。"
        />

        <div className="mt-12 grid gap-6 lg:grid-cols-12">
          {/* 模块切换 */}
          <div
            className="flex min-w-0 gap-2 overflow-x-auto pb-2 lg:col-span-4 lg:flex-col lg:overflow-visible lg:pb-0"
            role="tablist"
            aria-label="功能模块"
          >
            {MODULES.map((m, index) => {
              const Icon = m.icon
              const isActive = m.id === active.id
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  id={`module-tab-${m.id}`}
                  aria-selected={isActive}
                  aria-controls={`module-panel-${m.id}`}
                  onClick={() => setActiveId(m.id)}
                  className={cn(
                    'flex shrink-0 items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all lg:w-full',
                    isActive
                      ? 'border-brand-200 bg-brand-50/70 text-brand-700 shadow-xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900',
                  )}
                >
                  <span
                    className={cn(
                      'grid h-9 w-9 shrink-0 place-items-center rounded-lg',
                      isActive
                        ? 'bg-brand-gradient text-white'
                        : 'bg-slate-100 text-slate-500',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold whitespace-nowrap lg:whitespace-normal">
                      {m.name}
                    </span>
                    <span className="hidden text-xs text-slate-500 lg:block">
                      {m.tagline}
                    </span>
                  </span>
                  <span className="ml-auto hidden text-xs font-medium text-slate-400 lg:inline">
                    0{index + 1}
                  </span>
                </button>
              )
            })}
          </div>

          {/* 模块详情 */}
          <div
            className="min-w-0 lg:col-span-8"
            role="tabpanel"
            id={`module-panel-${active.id}`}
            aria-labelledby={`module-tab-${active.id}`}
          >
            <div className="h-full rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
              <div className="flex flex-wrap items-center gap-3">
                <span className="bg-brand-gradient grid h-11 w-11 place-items-center rounded-xl text-white">
                  <ActiveIcon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 sm:text-xl">
                    {active.name}
                  </h3>
                  <p className="text-sm text-slate-500">{active.tagline}</p>
                </div>
                <span
                  className={cn(
                    'ml-auto rounded-full px-3 py-1 text-xs font-medium',
                    active.ready
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border border-amber-200 bg-amber-50 text-amber-700',
                  )}
                >
                  {active.ready ? '已实现' : `${active.stage}实现`}
                </span>
              </div>

              <p className="mt-5 text-sm leading-relaxed text-slate-600 sm:text-base">
                {active.description}
              </p>

              <div className="mt-6">
                <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                  核心能力
                </p>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {active.features.map((f) => (
                    <li
                      key={f}
                      className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3"
                    >
                      <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                      <span className="text-sm text-slate-700">{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 flex flex-col gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-600">
                  <span className="font-medium text-slate-900">用户价值：</span>
                  {active.value}
                </p>
                <Link
                  to={active.path}
                  className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
                >
                  {active.ready ? '进入模块' : '查看模块骨架'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
