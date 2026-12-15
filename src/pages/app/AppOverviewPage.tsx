import { ArrowRight, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SITE } from '@/config/site'
import { COMPETITIONS, COMPETITION_SOURCE } from '@/data/competitions'
import { MODULES } from '@/data/modules'

/** 工作台概览：六大模块入口 + 当前阶段状态 */
export default function AppOverviewPage() {
  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <p className="text-xs font-semibold tracking-widest text-brand-600 uppercase">
          {SITE.nameEn} Workspace
        </p>
        <h2 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
          欢迎来到{SITE.name}工作台
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
          {SITE.slogan}
        </p>
        <div className="mt-5 flex flex-wrap gap-3 text-xs text-slate-500">
          <span className="rounded-full bg-slate-100 px-3 py-1">
            已收录竞赛 {COMPETITIONS.length} 项
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1">
            目录基准 {COMPETITION_SOURCE.catalogTotal} 项
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1">
            当前：{SITE.stage}
          </span>
        </div>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-slate-900">核心模块</h3>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m) => {
            const Icon = m.icon
            return (
              <li key={m.id}>
                <Link
                  to={m.path}
                  className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md hover:shadow-brand-500/5"
                >
                  <span className="bg-brand-gradient grid h-10 w-10 place-items-center rounded-xl text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h4 className="mt-4 text-base font-semibold text-slate-900 group-hover:text-brand-700">
                    {m.name}
                  </h4>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {m.tagline}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand-600">
                    查看模块骨架
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          数据真实性约定
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          竞赛收录范围以中国高等教育学会竞赛目录为基准；时间、难度、获奖等字段在核实官方公告前不展示。
          工作台内的模块页面目前为规划骨架，不含任何业务数据。
        </p>
      </section>
    </div>
  )
}
