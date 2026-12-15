import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * className 合并工具（shadcn/ui 约定）。
 * clsx 负责条件拼接，tailwind-merge 负责消除冲突的原子类。
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
