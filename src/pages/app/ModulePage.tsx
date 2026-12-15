import { ArrowRight, CircleCheck, Info } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getModuleById } from '@/data/modules'

interface ModulePageProps {
  moduleId: string
}

/** 模块骨架页：展示该模块的规划能力与后续实现计划（第一阶段不含业务数据） */
export default function ModulePage({ moduleId }: ModulePageProps) {
  const module = getModuleById(moduleId)

  if (!module) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-medium text-slate-700">未找到该模块</p>
        <Link
          to="/app"
          className="mt-3 inline-block text-sm font-semibold text-brand-600 hover:text-brand-700"
        >
          返回工作台概览
        </Link>
      </div>
    )
  }

  const Icon = module.icon

  return (
    <div className="space-y-6">
      {/* 模块头部 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start gap-4">
          <span className="bg-brand-gradient grid h-12 w-12 shrink-0 place-items-center rounded-xl text-white">
            <Icon className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">{module.name}</h2>
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                {module.stage}实现
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">{module.tagline}</p>
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-slate-600 sm:text-base">
          {module.description}
        </p>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              规划能力
            </h3>
            <ul className="mt-3 space-y-2.5">
              {module.features.map((f) => (
                <li key={f} className="flex items-start gap-2.5">
                  <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  <span className="text-sm text-slate-700">{f}</span>
                </li>
              ))}
            </ul>
            <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
              <span className="font-medium text-slate-900">用户价值：</span>
              {module.value}
            </p>
          </div>

          {/* 界面示意骨架：明确标注非真实数据 */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
              <p className="text-xs font-medium text-slate-500">
                界面示意 · 第二阶段实现
              </p>
              <div className="mt-3 space-y-2.5" aria-hidden="true">
                <div className="h-9 rounded-lg bg-slate-200/70" />
                <div className="grid grid-cols-3 gap-2">
                  <div className="h-16 rounded-lg bg-slate-200/60" />
                  <div className="h-16 rounded-lg bg-slate-200/60" />
                  <div className="h-16 rounded-lg bg-slate-200/60" />
                </div>
                <div className="h-24 rounded-lg bg-slate-200/50" />
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                此处为布局占位，不代表任何真实数据。业务数据将在后端与数据库就绪后接入。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 阶段说明 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h3 className="text-sm font-semibold text-slate-900">当前阶段说明</h3>
        <p className="mt-2 flex items-start gap-2 text-sm leading-relaxed text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <span>
            第一阶段只完成基础架构、设计系统与首页。本模块的页面交互在第二阶段实现，
            数据持久化在第三阶段完成，AI 能力在第四阶段接入。
          </span>
        </p>
        <div className="mt-4">
          <Link
            to="/app"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
          >
            返回工作台概览
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  )
}
