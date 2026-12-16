import {
  ArrowRight,
  Bot,
  CheckCircle2,
  FileSearch,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { AdvisorPanel } from '@/components/assistant/AdvisorPanel'
import { ParserPanel } from '@/components/assistant/ParserPanel'
import { PipelineRunner } from '@/components/assistant/PipelineRunner'
import { ReviewerPanel } from '@/components/assistant/ReviewerPanel'
import type { ImportItem } from '@/components/assistant/TaskImportPanel'
import { Badge } from '@/components/ui/badge'
import { useAssistant } from '@/hooks/useAssistant'
import { usePlanning } from '@/hooks/usePlanning'
import { getTodayISO } from '@/lib/date'
import { useEngineStatus } from '@/lib/engineStatus'
import { cn } from '@/lib/cn'
import type { AgentId, ParsedNotice, PlanStageKey } from '@/types'

interface AgentMeta {
  id: AgentId
  name: string
  role: string
  summary: string
  icon: typeof FileSearch
}

const AGENTS: AgentMeta[] = [
  {
    id: 'parser',
    name: '文档解析 Agent',
    role: '竞赛通知智能解析',
    summary: '抽取结构化字段 + 原文溯源',
    icon: FileSearch,
  },
  {
    id: 'reviewer',
    name: '作品评估 Agent',
    role: '作品合规性检查',
    summary: '逐项对照竞赛要求',
    icon: ShieldCheck,
  },
  {
    id: 'advisor',
    name: '备赛顾问 Agent',
    role: '上下文问答与资料整理',
    summary: '基于画像 / 计划 / 通知',
    icon: Bot,
  },
]

/**
 * 模块 2.3：AI 备赛助手 —— 多智能体协作工作台。
 * 三个智能体共享同一份工作台数据（解析历史 / 检查记录 / 对话记录 / 备赛规划），
 * 统一通过 AgentProvider 异步接口调用：已配置密钥时走真实大模型，
 * 未配置 / 离线 / 请求失败时自动降级规则引擎。
 */
export default function AssistantPage() {
  const [activeAgent, setActiveAgent] = useState<AgentId>('parser')
  const [broughtNoticeId, setBroughtNoticeId] = useState<string | null>(null)
  const [today] = useState(() => getTodayISO())

  const engine = useEngineStatus()

  const {
    notices,
    checks,
    messages,
    saveNotice,
    removeNotice,
    clearNotices,
    saveCheck,
    removeCheck,
    clearChecks,
    appendMessages,
    clearMessages,
  } = useAssistant()

  const { profile, plans, addTask } = usePlanning()

  /** 智能体 1 → 智能体 2：带入通知并切换视图 */
  const handleBringToReview = (notice: ParsedNotice) => {
    setBroughtNoticeId(notice.id)
    setActiveAgent('reviewer')
  }

  /** 把条目导入备赛规划（按标题去重） */
  const handleImportTasks = (
    competitionId: string,
    items: ImportItem[],
    stage: PlanStageKey,
  ) => {
    const plan = plans[competitionId]
    if (!plan) return { added: 0, skipped: 0 }
    const existing = new Set(plan.tasks.map((task) => task.title))
    let added = 0
    let skipped = 0

    for (const item of items) {
      if (existing.has(item.title)) {
        skipped += 1
        continue
      }
      addTask(competitionId, {
        stage,
        title: item.title,
        detail: item.detail,
        dueDate: plan.targetDate,
        status: 'todo',
        source: 'assistant',
      })
      existing.add(item.title)
      added += 1
    }

    return { added, skipped }
  }

  const planList = Object.values(plans)

  /** 各智能体是否已有产出（用于点亮完成状态徽标） */
  const completion: Record<AgentId, { done: boolean; label: string }> = {
    parser: {
      done: notices.length > 0,
      label: notices.length > 0 ? `已解析 ${notices.length} 份` : '待解析',
    },
    reviewer: {
      done: checks.length > 0,
      label: checks.length > 0 ? `已检查 ${checks.length} 次` : '待检查',
    },
    advisor: {
      done: messages.length > 0,
      label:
        messages.length > 0
          ? `已对话 ${Math.ceil(messages.length / 2)} 轮`
          : '待提问',
    },
  }

  return (
    <div className="space-y-6">
      {/* 工作台头部 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-slate-900">
            多智能体协作工作台
          </h2>
          <Badge variant={engine.engineTone === 'llm' ? 'default' : 'neutral'}>
            {engine.engineTone === 'llm' && <Sparkles className="h-3 w-3" />}
            {engine.engineLabel}
          </Badge>
          <Badge variant="outline">{engine.persistLabel}</Badge>
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          三个智能体接力协作：<strong className="font-semibold text-slate-900">文档解析</strong>
          把竞赛通知变成结构化字段并保留原文溯源，
          <strong className="font-semibold text-slate-900">作品评估</strong>
          逐项对照通知要求给出合规诊断，
          <strong className="font-semibold text-slate-900">备赛顾问</strong>
          结合画像与备赛计划回答问题。解析结果、检查结论都可一键联动到备赛规划。
        </p>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          所有解析与检查均为辅助工具：未提及的字段如实标注「原文未明确提及，请人工核实」，
          检查结论不代表官方评审结论；通知原文与作品说明书按「{engine.persistLabel}」保存。
        </p>

        {/* v1.2：一键多智能体全自动接力（Auto-Pipeline） */}
        <PipelineRunner
          profile={profile}
          plans={planList}
          notices={notices}
          today={today}
          onSaveNotice={saveNotice}
          onSaveCheck={saveCheck}
          onAppendMessages={appendMessages}
          onSwitchAgent={setActiveAgent}
          onImportTasks={handleImportTasks}
        />

        {/* 智能体切换：桌面端带接力箭头，点亮已完成状态 */}
        <div
          className="mt-5 grid gap-3 sm:grid-cols-3 lg:flex lg:items-stretch lg:gap-2"
          role="tablist"
          aria-label="智能体切换"
        >
          {AGENTS.map((agent, index) => {
            const Icon = agent.icon
            const active = agent.id === activeAgent
            const status = completion[agent.id]
            return (
              <div
                key={agent.id}
                className="contents lg:flex lg:min-w-0 lg:flex-1 lg:items-stretch lg:gap-2"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveAgent(agent.id)}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all lg:min-w-0 lg:flex-1',
                    active
                      ? 'border-brand-300 bg-brand-50/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-brand-200 hover:bg-slate-50',
                  )}
                >
                  <span
                    className={cn(
                      'grid h-9 w-9 shrink-0 place-items-center rounded-lg',
                      active
                        ? 'bg-brand-gradient text-white'
                        : 'bg-slate-100 text-slate-500',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'text-sm font-semibold',
                          active ? 'text-brand-800' : 'text-slate-900',
                        )}
                      >
                        {index + 1}. {agent.name}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-xs font-medium text-slate-600">
                      {agent.role}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500">
                      {agent.summary}
                    </span>
                    <span
                      className={cn(
                        'mt-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium',
                        status.done
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500',
                      )}
                    >
                      {status.done && <CheckCircle2 className="h-3 w-3" />}
                      {status.label}
                    </span>
                  </span>
                </button>

                {/* 桌面端接力箭头：1 → 2 → 3 */}
                {index < AGENTS.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="hidden lg:flex lg:items-center lg:justify-center lg:px-0.5"
                  >
                    <span
                      className={cn(
                        'grid h-7 w-7 place-items-center rounded-full border transition-colors',
                        completion[agent.id].done
                          ? 'border-brand-200 bg-brand-50 text-brand-600'
                          : 'border-slate-200 bg-white text-slate-300',
                      )}
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* 当前智能体视图 */}
      {activeAgent === 'parser' && (
        <ParserPanel
          notices={notices}
          onSaveNotice={saveNotice}
          onRemoveNotice={removeNotice}
          onClearNotices={clearNotices}
          onBringToReview={handleBringToReview}
          plans={planList}
          onImportTasks={handleImportTasks}
        />
      )}

      {activeAgent === 'reviewer' && (
        <ReviewerPanel
          notices={notices}
          checks={checks}
          broughtNoticeId={broughtNoticeId}
          onSaveCheck={saveCheck}
          onRemoveCheck={removeCheck}
          onClearChecks={clearChecks}
          plans={planList}
          onImportTasks={handleImportTasks}
        />
      )}

      {activeAgent === 'advisor' && (
        <AdvisorPanel
          profile={profile}
          plans={planList}
          notices={notices}
          messages={messages}
          today={today}
          onAppendMessages={appendMessages}
          onClearMessages={clearMessages}
        />
      )}
    </div>
  )
}
