/**
 * 第四阶段：双引擎状态提示文案（独立模块，避免 agent.ts 与 planning.ts 循环依赖）。
 */

/** 未配置密钥时的配置提示（展示在结果卡片上） */
export const LLM_NOT_CONFIGURED_NOTE =
  '当前未配置大模型密钥，结果由本地规则引擎生成。如需真实大模型效果，请复制 backend/.env.example 为 backend/.env 并填写 LLM_API_KEY 后重启后端。'

/** 大模型调用失败时的温和降级提示 */
export function degradeNote(reason: string): string {
  return `大模型暂不可用（${reason}），已自动降级为本地规则引擎生成，功能不受影响。`
}

/** 提取错误原因（不暴露任何密钥） */
export function errorReason(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return '请求失败'
}
