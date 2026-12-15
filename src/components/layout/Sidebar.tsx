import { LayoutDashboard, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { MODULES } from '@/data/modules'
import { cn } from '@/lib/cn'
import { BackendStatusBadge } from './BackendStatusBadge'
import { BrandLogo } from './BrandLogo'

interface SidebarProps {
  /** 桌面端是否收起为图标模式 */
  collapsed: boolean
  onToggleCollapse: () => void
  /** 点击导航项后的回调（移动端用于关闭抽屉） */
  onNavigate?: () => void
  className?: string
}

/** 工作台侧边栏：概览 + 六大核心模块入口 */
export function Sidebar({
  collapsed,
  onToggleCollapse,
  onNavigate,
  className,
}: SidebarProps) {
  const itemClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
      isActive
        ? 'bg-brand-50 text-brand-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
      collapsed && 'justify-center px-0',
    )

  return (
    <aside
      className={cn(
        'flex h-full flex-col border-r border-slate-200 bg-white',
        className,
      )}
      aria-label="工作台侧边栏"
    >
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-slate-100 px-4',
          collapsed ? 'justify-center' : 'justify-between',
        )}
      >
        <Link to="/" onClick={onNavigate} aria-label="返回首页">
          <BrandLogo compact={collapsed} />
        </Link>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:inline-flex"
          aria-label={collapsed ? '展开侧边栏' : '收起侧边栏'}
          title={collapsed ? '展开侧边栏' : '收起侧边栏'}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        <div>
          {!collapsed && (
            <p className="px-3 pb-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
              工作台
            </p>
          )}
          <NavLink to="/app" end onClick={onNavigate} className={itemClass}>
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            {!collapsed && <span>概览</span>}
          </NavLink>
        </div>

        <div>
          {!collapsed && (
            <p className="px-3 pb-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
              核心模块
            </p>
          )}
          <ul className="space-y-1">
            {MODULES.map((m) => {
              const Icon = m.icon
              return (
                <li key={m.id}>
                  <NavLink to={m.path} onClick={onNavigate} className={itemClass}>
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && (
                      <>
                        <span className="truncate">{m.shortName}</span>
                        {m.ready && (
                          <span
                            className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                            title="已实现"
                            aria-label="已实现"
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </div>
      </nav>

      {!collapsed && (
        <div className="space-y-3 border-t border-slate-100 p-4">
          <BackendStatusBadge />
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-700">
              第三阶段已完成
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              前后端与文档解析已打通：数据同步到 SQLite，支持 .pdf / .docx 提取；后端未启动时自动离线。
            </p>
          </div>
        </div>
      )}
    </aside>
  )
}
