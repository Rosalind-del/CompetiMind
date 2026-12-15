import { Database, HardDrive } from 'lucide-react'
import { useBackendStatus } from '@/lib/api'
import { cn } from '@/lib/cn'

interface BackendStatusBadgeProps {
  className?: string
}

/**
 * 运行状态徽标：
 * - 后端在线：绿色「后端已连接 · SQLite」
 * - 后端未启动：灰色「本地离线模式」（纯 localStorage，界面不报错）
 */
export function BackendStatusBadge({ className }: BackendStatusBadgeProps) {
  const status = useBackendStatus()
  const online = status === 'online'
  const checking = status === 'checking'

  const label = online
    ? '后端已连接 · SQLite'
    : checking
      ? '正在检测后端…'
      : '本地离线模式'

  const title = online
    ? '数据已与后端 SQLite 同步'
    : checking
      ? '正在探测后端服务状态'
      : '后端未启动：数据仅保存在本机浏览器，功能不受影响'

  const Icon = online ? Database : HardDrive

  return (
    <span
      title={title}
      aria-label={`运行状态：${label}`}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        online
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-slate-200 bg-slate-100 text-slate-500',
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span
        className={cn(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          online ? 'bg-emerald-500' : 'bg-slate-400',
        )}
      />
      {label}
    </span>
  )
}
