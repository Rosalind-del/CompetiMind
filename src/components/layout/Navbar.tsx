import { ArrowRight, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { HOME_NAV, SITE } from '@/config/site'
import { cn } from '@/lib/cn'
import { BrandLogo } from './BrandLogo'

/** 顶部导航栏：首页锚点导航 + 工作台入口，移动端折叠为抽屉菜单 */
export function Navbar() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const onHome = location.pathname === '/'

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" aria-label={`${SITE.name} 首页`}>
          <BrandLogo />
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="主导航">
          {HOME_NAV.map((item) => (
            <a
              key={item.href}
              href={onHome ? item.href : `/${item.href}`}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <span className="hidden rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 lg:inline-flex">
            {SITE.stage}
          </span>
          <Link
            to="/app"
            className="bg-brand-gradient inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
          >
            进入工作台
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 md:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? '关闭菜单' : '打开菜单'}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* 移动端菜单 */}
      <div
        id="mobile-nav"
        className={cn(
          'overflow-hidden border-t border-slate-200 bg-white transition-all md:hidden',
          open ? 'max-h-96 opacity-100' : 'max-h-0 border-t-0 opacity-0',
        )}
      >
        <nav className="space-y-1 px-4 py-3" aria-label="移动端导航">
          {HOME_NAV.map((item) => (
            <a
              key={item.href}
              href={onHome ? item.href : `/${item.href}`}
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              {item.label}
            </a>
          ))}
          <div className="pt-2">
            <Link
              to="/app"
              onClick={() => setOpen(false)}
              className="bg-brand-gradient flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold text-white"
            >
              进入工作台
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </nav>
      </div>
    </header>
  )
}
