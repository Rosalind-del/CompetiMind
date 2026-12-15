import { ArrowLeft, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { SITE } from '@/config/site'
import { getModuleById } from '@/data/modules'
import { cn } from '@/lib/cn'
import { BackendStatusBadge } from './BackendStatusBadge'
import { Sidebar } from './Sidebar'

/** 工作台布局：侧边栏 + 顶栏 + 内容区，适配桌面与手机 */
export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  const currentModuleId = location.pathname.split('/')[2] ?? ''
  const currentModule = getModuleById(currentModuleId)
  const title = currentModule ? currentModule.name : '工作台概览'

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* 桌面端固定侧边栏：粘性定位，主内容区滚动时导航始终可见，菜单区独立滚动 */}
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((v) => !v)}
        className={cn(
          'hidden shrink-0 transition-[width] duration-200 lg:sticky lg:top-0 lg:flex lg:h-screen',
          collapsed ? 'w-20' : 'w-64',
        )}
      />

      {/* 移动端抽屉侧边栏 */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative flex h-full w-72 max-w-[82vw] flex-col bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="关闭侧边栏"
            >
              <X className="h-4 w-4" />
            </button>
            <Sidebar
              collapsed={false}
              onToggleCollapse={() => setCollapsed((v) => !v)}
              onNavigate={() => setMobileOpen(false)}
              className="w-full"
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="打开侧边栏"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
              {title}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <BackendStatusBadge className="hidden md:inline-flex" />
            <span className="hidden rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 sm:inline-flex">
              {SITE.stage}
            </span>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">返回首页</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
