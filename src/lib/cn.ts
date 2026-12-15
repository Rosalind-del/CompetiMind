/**
 * 轻量 className 合并工具。
 * 仅做条件过滤与拼接，避免在第一阶段引入额外依赖。
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ')
}
