import { Link } from 'react-router-dom'
import { SITE } from '@/config/site'
import { MODULES } from '@/data/modules'
import { BrandLogo } from './BrandLogo'

/** 版权年份在模块加载时计算一次，避免在渲染过程中调用 Date */
const CURRENT_YEAR = new Date().getFullYear()

/** 公共页脚：品牌、模块入口、阶段说明与数据真实性声明 */
export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <BrandLogo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-600">
              {SITE.slogan}
            </p>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-slate-500">
              {SITE.positioning}
            </p>
          </div>

          <div className="md:col-span-4">
            <h2 className="text-sm font-semibold text-slate-900">功能模块</h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5">
              {MODULES.map((m) => (
                <li key={m.id}>
                  <Link
                    to={m.path}
                    className="text-sm text-slate-600 transition-colors hover:text-brand-600"
                  >
                    {m.shortName}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <h2 className="text-sm font-semibold text-slate-900">当前版本</h2>
            <p className="mt-4 text-sm text-slate-600">{SITE.stage}</p>
            <p className="mt-1 text-xs text-slate-500">版本号 v{SITE.version}</p>
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              平台展示的竞赛信息均标注来源，不含未经核实的赛事时间、难度与获奖数据。
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {CURRENT_YEAR} {SITE.name} {SITE.nameEn} · 大学生竞赛全生命周期 AI 智能体平台</p>
          <p>v1.0 正式版 · 多智能体全流程 + SQLite 持久化与防幻觉校验</p>
        </div>
      </div>
    </footer>
  )
}
