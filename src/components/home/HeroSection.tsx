import { ArrowRight, Bot, ExternalLink, ShieldCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SITE } from '@/config/site'
import {
  CATALOG_STATS,
  COMPETITIONS,
  COMPETITION_SOURCE,
} from '@/data/competitions'
import type { Competition } from '@/types'

/** 首页首屏：价值主张 + 真实竞赛目录预览 */
export function HeroSection() {
  // 只展示官网已核验的条目，避免首屏出现不可点击的卡片
  const preview = COMPETITIONS.filter(
    (c): c is Competition & { officialSite: string } =>
      c.linkStatus === 'verified' && c.officialSite !== null,
  ).slice(0, 4)

  return (
    <section className="bg-hero-mesh relative overflow-hidden border-b border-slate-200/70">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* 左侧：主张 */}
          <div className="min-w-0 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-white/80 px-3 py-1 text-xs font-medium text-brand-700">
              <Sparkles className="h-3.5 w-3.5" />
              大学生竞赛全生命周期 AI 智能体平台
            </span>

            <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl lg:leading-[1.15]">
              让竞赛选择更精准，
              <br className="hidden sm:inline" />
              让项目规划更高效，
              <br className="hidden sm:inline" />
              <span className="text-brand-gradient">让每一次努力都有迹可循。</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
              {SITE.positioning}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                to="/app"
                className="bg-brand-gradient inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
              >
                进入工作台
                <ArrowRight className="h-4 w-4" />
              </Link>
              {/* v1.1：核心智能体直达入口，3 秒进入最核心的多智能体功能 */}
              <Link
                to="/app/assistant"
                className="group inline-flex items-center justify-center gap-2 rounded-xl border border-brand-300 bg-brand-50/80 px-6 py-3 text-sm font-semibold text-brand-700 shadow-xs transition-all hover:-translate-y-0.5 hover:border-brand-400 hover:bg-brand-50"
              >
                <Bot className="h-4 w-4 text-brand-600" />
                体验 AI 通知解析
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <a
                href="#competitions"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-brand-300 hover:text-brand-700"
              >
                浏览竞赛目录
              </a>
            </div>

            <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                竞赛数据以中国高等教育学会竞赛目录为基准，官网链接于{' '}
                {COMPETITION_SOURCE.linkCheckedAt} 逐条实测；未核实的时间、难度与获奖数据一律不展示。
              </span>
            </p>
          </div>

          {/* 右侧：真实目录预览卡片 */}
          <div className="min-w-0 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-brand-500/5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    已核实竞赛目录
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    目录 {CATALOG_STATS.total}/{CATALOG_STATS.catalogTotal} 项 · 官网已核验{' '}
                    {CATALOG_STATS.verified} 项
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                  来源可追溯
                </span>
              </div>

              <ul className="mt-4 space-y-2.5">
                {preview.map((item) => (
                  <li key={item.id}>
                    <a
                      href={item.officialSite}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="group flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-800 group-hover:text-brand-700">
                          {item.name}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.category} · 目录序号 {item.catalogIndex}
                        </p>
                      </div>
                      <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 group-hover:text-brand-600" />
                    </a>
                  </li>
                ))}
              </ul>

              <a
                href="#competitions"
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-50 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-brand-700"
              >
                查看全部并按分类筛选
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
