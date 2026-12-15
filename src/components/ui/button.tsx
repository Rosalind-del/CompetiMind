import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

/**
 * 按钮原语（按 shadcn/ui 组件结构实现，样式映射到 CompetiMind 的 brand 令牌）。
 * 依赖：class-variance-authority + @radix-ui/react-slot。
 */
const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-brand-gradient text-white shadow-sm hover:opacity-95',
        secondary: 'bg-brand-50 text-brand-700 hover:bg-brand-100',
        outline:
          'border border-slate-300 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700',
        ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
        danger: 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        default: 'h-10 px-4 text-sm',
        lg: 'h-11 px-6 text-sm',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** 渲染为子元素（如 Link），保留按钮样式 */
  asChild?: boolean
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}
