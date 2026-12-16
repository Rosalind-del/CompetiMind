/**
 * v1.1：智能体运行状态文案（集中管理，避免各页面硬编码过时表述）。
 *
 * 页面通过 useEngineStatus() 订阅后端连接状态（/api/health）与大模型配置状态，
 * 动态展示：
 * - 已配置密钥：「DeepSeek 多智能体已就绪 · 原文防幻觉校验」
 * - 未配置密钥 / 后端离线：「规则引擎保底模式」
 * - 持久化口径：「SQLite 独立空间持久化 · 离线本地保底」
 *
 * 不再出现「本地规则解析引擎」「第四阶段接入大模型」「仅保存在本机浏览器」等开发期文案。
 */

import {
  getBackendHealth,
  useBackendStatus,
  useLlmModel,
  useLlmReady,
  type BackendStatus,
} from '@/lib/api'

export interface EngineStatus {
  /** 后端连接状态：checking / online / offline */
  backendStatus: BackendStatus
  /** 后端在线且已配置非空 LLM_API_KEY */
  llmReady: boolean
  /** 当前大模型名称（如 deepseek-chat），未就绪时为 null */
  llmModel: string | null
  /** 可读的品牌名（如 DeepSeek） */
  brand: string
  /** 引擎主文案：已就绪时带品牌名，未就绪时为「规则引擎保底模式」 */
  engineLabel: string
  /** 持久化口径文案 */
  persistLabel: string
  /** 引擎徽标建议样式：llm = 品牌色；rule = 中性 */
  engineTone: 'llm' | 'rule'
}

/** 把模型名 / 接口域名映射为可读的品牌名（未识别时直接展示模型名） */
export function modelBrandLabel(model: string | null, host: string | null): string {
  const source = `${model ?? ''} ${host ?? ''}`.toLowerCase()
  if (source.includes('deepseek')) return 'DeepSeek'
  if (source.includes('openai')) return 'OpenAI'
  if (source.includes('moonshot') || source.includes('kimi')) return 'Moonshot'
  if (source.includes('qwen') || source.includes('dashscope')) return '通义千问'
  if (source.includes('glm') || source.includes('zhipu')) return '智谱 GLM'
  return model ?? '大模型'
}

/** 持久化口径：后端在线写 SQLite（按匿名工作区隔离），离线回退浏览器本地 */
export const PERSIST_LABEL = 'SQLite 独立空间持久化 · 离线本地保底'

/** 订阅当前后端与大模型状态，返回可直接用于展示的文案 */
export function useEngineStatus(): EngineStatus {
  const backendStatus = useBackendStatus()
  const llmReady = useLlmReady()
  const llmModel = useLlmModel()
  const host = getBackendHealth()?.llmBaseUrlHost ?? null
  const brand = modelBrandLabel(llmModel, host)

  return {
    backendStatus,
    llmReady,
    llmModel,
    brand,
    engineLabel: llmReady
      ? `${brand} 多智能体已就绪 · 原文防幻觉校验`
      : '规则引擎保底模式',
    persistLabel: PERSIST_LABEL,
    engineTone: llmReady ? 'llm' : 'rule',
  }
}
