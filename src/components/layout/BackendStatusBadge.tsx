import { Database, HardDrive, Sparkles } from 'lucide-react'
import {
  getBackendHealth,
  useBackendStatus,
  useLlmModel,
  useLlmReady,
} from '@/lib/api'
import { cn } from '@/lib/cn'

interface BackendStatusBadgeProps {
  className?: string
}

/** 把模型名 / 接口域名映射为可读的品牌名（未识别时直接展示模型名） */
function modelLabel(model: string | null, host: string | null): string {
  const source = `${model ?? ''} ${host ?? ''}`.toLowerCase()
  if (source.includes('deepseek')) return 'DeepSeek'
  if (source.includes('openai')) return 'OpenAI'
  if (source.includes('moonshot') || source.includes('kimi')) return 'Moonshot'
  if (source.includes('qwen') || source.includes('dashscope')) return '通义千问'
  if (source.includes('glm') || source.includes('zhipu')) return '智谱 GLM'
  return model ?? '大模型'
}

/**
 * 运行状态徽标（第四阶段升级）：
 * - 后端在线 + 已配置密钥：绿色「SQLite · DeepSeek 就绪」（或对应模型名）
 * - 后端在线 + 未配置密钥：琥珀色「SQLite · 规则保底模式」
 * - 后端未启动：灰色「本地离线模式」（纯 localStorage + 规则引擎，界面不报错）
 */
export function BackendStatusBadge({ className }: BackendStatusBadgeProps) {
  const status = useBackendStatus()
  const llmReady = useLlmReady()
  const llmModel = useLlmModel()

  const online = status === 'online'
  const checking = status === 'checking'
  const host = getBackendHealth()?.llmBaseUrlHost ?? null

  const label = online
    ? llmReady
      ? `SQLite · ${modelLabel(llmModel, host)} 就绪`
      : 'SQLite · 规则保底模式'
    : checking
      ? '正在检测后端…'
      : '本地离线模式'

  const title = online
    ? llmReady
      ? `数据已与后端 SQLite 同步；大模型 ${llmModel ?? ''} 已配置，智能体优先走真实大模型，失败自动降级规则引擎`
      : '数据已与后端 SQLite 同步；未配置 LLM_API_KEY，智能体使用本地规则引擎保底（可在 backend/.env 中配置）'
    : checking
      ? '正在探测后端服务状态'
      : '后端未启动：数据仅保存在本机浏览器，智能体使用本地规则引擎，功能不受影响'

  const Icon = online ? (llmReady ? Sparkles : Database) : HardDrive

  return (
    <span
      title={title}
      aria-label={`运行状态：${label}`}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        online
          ? llmReady
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
            : 'border-amber-200 bg-amber-50 text-amber-700'
          : 'border-slate-200 bg-slate-100 text-slate-500',
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span
        className={cn(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          online ? (llmReady ? 'bg-emerald-500' : 'bg-amber-500') : 'bg-slate-400',
        )}
      />
      {label}
    </span>
  )
}
