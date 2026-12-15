import { SITE } from '@/config/site'
import { cn } from '@/lib/cn'

interface BrandLogoProps {
  className?: string
  /** 只显示图标，不显示文字 */
  compact?: boolean
}

/** 品牌标识：渐变徽标 + 中英文名称 */
export function BrandLogo({ className, compact = false }: BrandLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span className="bg-brand-gradient grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white shadow-sm">
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3.5l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.9l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8L12 3.5z" />
          <path d="M9 20.5h6" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-tight">
          <span className="text-base font-semibold tracking-tight text-slate-900">
            {SITE.name}
          </span>
          <span className="text-[11px] tracking-wide text-slate-500">
            {SITE.nameEn}
          </span>
        </span>
      )}
    </span>
  )
}
