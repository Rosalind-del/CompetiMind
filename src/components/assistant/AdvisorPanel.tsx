import {
  Bot,
  BookOpen,
  CalendarCheck,
  FileText,
  Lightbulb,
  Send,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getCompetitionById } from '@/data/competitions'
import { getAgentProvider } from '@/lib/agent'
import {
  isTopicQuestion,
  QUICK_QUESTIONS,
  TOPIC_QUESTION,
  type AdvisorContext,
} from '@/lib/advisor'
import { formatFullDate } from '@/lib/date'
import { useEngineStatus } from '@/lib/engineStatus'
import { LLM_NOT_CONFIGURED_NOTE } from '@/lib/llmStatus'
import { cn } from '@/lib/cn'
import type { AdvisorMessage, CompetitionPlan, ParsedNotice, StudentProfile } from '@/types'

interface AdvisorPanelProps {
  profile: StudentProfile
  plans: CompetitionPlan[]
  notices: ParsedNotice[]
  messages: AdvisorMessage[]
  today: string
  onAppendMessages: (items: AdvisorMessage[]) => void
  onClearMessages: () => void
}

function createMessageId(): string {
  return `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** 智能体 3：备赛顾问 Agent —— 上下文问答与资料整理 */
export function AdvisorPanel({
  profile,
  plans,
  notices,
  messages,
  today,
  onAppendMessages,
  onClearMessages,
}: AdvisorPanelProps) {
  const [input, setInput] = useState('')
  const [running, setRunning] = useState(false)
  const engine = useEngineStatus()
  /** 新回答落库后，需要滚动到最新一轮提问的起点 */
  const pendingScrollRef = useRef(false)
  const turnRef = useRef<HTMLLIElement | null>(null)

  // messages 更新说明新的一问一答已经渲染，此时再滚动才能定位到正确位置
  useEffect(() => {
    if (!pendingScrollRef.current) return
    pendingScrollRef.current = false
    turnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [messages])

  const context = useMemo<AdvisorContext>(
    () => ({ profile, plans, notices, today }),
    [profile, plans, notices, today],
  )

  const hasProfile =
    profile.majorName.trim().length > 0 ||
    profile.skills.length > 0 ||
    profile.interests.length > 0

  const latestNotice = notices[0] ?? null

  /** 最新一轮「提问 + 回答」中用户提问的下标，作为平滑滚动的起点 */
  const latestTurnStart = useMemo(() => {
    for (let i = messages.length - 2; i >= 0; i -= 1) {
      if (messages[i].role === 'user' && messages[i + 1]?.role === 'assistant') return i
    }
    return Math.max(0, messages.length - 1)
  }, [messages])

  /** 每条顾问回答对应的用户提问（用于判断是否附「新建项目」跳转） */
  const questionOf = useMemo(() => {
    const map = new Map<string, string>()
    for (let i = 1; i < messages.length; i += 1) {
      if (messages[i].role === 'assistant' && messages[i - 1].role === 'user') {
        map.set(messages[i].id, messages[i - 1].content)
      }
    }
    return map
  }, [messages])

  const handleAsk = async (question: string) => {
    const trimmed = question.trim()
    if (trimmed.length === 0 || running) return
    setRunning(true)
    const userMessage: AdvisorMessage = {
      id: createMessageId(),
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    }
    try {
      const provider = getAgentProvider()
      const answer = await provider.askAdvisor({ question: trimmed, context })
      const reply: AdvisorMessage = {
        id: createMessageId(),
        role: 'assistant',
        content:
          answer.generator === 'llm'
            ? '已基于你的画像、备赛计划与已解析通知，由大模型生成建议：'
            : '已基于你的画像、备赛计划与已解析通知生成建议：',
        sections: answer.sections,
        basis: answer.basis,
        createdAt: new Date().toISOString(),
        generator: answer.generator,
        fallbackNote: answer.fallbackNote,
      }
      pendingScrollRef.current = true
      onAppendMessages([userMessage, reply])
      setInput('')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* 上下文感知 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold text-slate-900">
            当前上下文
          </h3>
          <Badge variant="neutral">智能体 3 · 备赛顾问</Badge>
          <Badge variant={engine.engineTone === 'llm' ? 'default' : 'outline'}>
            {engine.engineTone === 'llm' && <Sparkles className="h-3 w-3" />}
            {engine.engineLabel}
          </Badge>
          <Badge variant="outline">{engine.persistLabel}</Badge>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          顾问会自动读取以下工作台数据生成建议；{engine.llmReady
            ? `后端已配置大模型密钥，优先调用 ${engine.brand} 生成，`
            : '当前未配置大模型密钥，'}
          请求失败或超时时会自动降级为本地规则引擎，演示不会中断。
        </p>
        {engine.backendStatus === 'online' && !engine.llmReady && (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
            {LLM_NOT_CONFIGURED_NOTE}
          </p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <ContextCard
            icon={<UserRound className="h-4 w-4" />}
            label="学生画像"
            ready={hasProfile}
            summary={
              hasProfile
                ? `${profile.majorName || profile.major} · ${profile.grade} · 每周 ${profile.weeklyHours} 小时`
                : '尚未填写'
            }
            action={{ to: '/app/recommend', text: '去填写' }}
          />
          <ContextCard
            icon={<CalendarCheck className="h-4 w-4" />}
            label="我的备赛计划"
            ready={plans.length > 0}
            summary={
              plans.length > 0
                ? `${plans.length} 项竞赛 · ${plans
                    .map((plan) => getCompetitionById(plan.competitionId)?.name ?? '未命名')
                    .slice(0, 2)
                    .join('、')}${plans.length > 2 ? ' 等' : ''}`
                : '尚未生成规划'
            }
            action={{ to: '/app/planning', text: '去生成' }}
          />
          <ContextCard
            icon={<FileText className="h-4 w-4" />}
            label="当前已解析通知"
            ready={Boolean(latestNotice)}
            summary={
              latestNotice
                ? `${latestNotice.title}${latestNotice.isSample ? '（虚构示例）' : ''}`
                : '尚未解析通知'
            }
          />
        </div>
      </section>

      {/* 快捷提问 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h3 className="text-base font-semibold text-slate-900">快捷提问</h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          点击卡片即可提问，也可以在对话记录下方自由输入问题。
        </p>

        {/* v1.1：AI 竞赛选题推荐专属卡片 */}
        <button
          type="button"
          disabled={running}
          onClick={() => void handleAsk(TOPIC_QUESTION.question)}
          className="group mt-4 flex w-full items-start gap-3 rounded-2xl border border-brand-200 bg-gradient-to-r from-brand-50/80 via-white to-violet-50/70 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-sm disabled:opacity-50"
        >
          <span className="bg-brand-gradient grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white">
            <Lightbulb className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-900 group-hover:text-brand-700">
                {TOPIC_QUESTION.label}
              </span>
              <Badge variant="default">3 个选题 + 可行性要点</Badge>
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-slate-600">
              {TOPIC_QUESTION.hint}
            </span>
          </span>
        </button>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_QUESTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={running}
              onClick={() => void handleAsk(item.question)}
              className="group rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-sm disabled:opacity-50"
            >
              <p className="text-sm font-semibold text-slate-900 group-hover:text-brand-700">
                {item.label}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                {item.hint}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* 对话记录 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-900">对话记录</h3>
          {messages.length > 0 && (
            <Button type="button" variant="ghost" size="sm" onClick={onClearMessages}>
              <Trash2 className="h-3.5 w-3.5" />
              清空对话
            </Button>
          )}
        </div>

        {messages.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center">
            <Bot className="mx-auto h-6 w-6 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              还没有对话记录
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              点击上方快捷提问卡片，或在下方输入你的问题。对话记录按「{engine.persistLabel}」保存。
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-4">
            {messages.map((message, index) => (
              <li
                key={message.id}
                ref={index === latestTurnStart ? turnRef : undefined}
                className="scroll-mt-20"
              >
                {message.role === 'user' ? (
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl bg-brand-50 px-3.5 py-2.5">
                      <p className="text-sm leading-relaxed break-words text-brand-900">
                        {message.content}
                      </p>
                      <p className="mt-1 text-[11px] text-brand-600">
                        {formatFullDate(message.createdAt.slice(0, 10))}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-brand-gradient grid h-6 w-6 place-items-center rounded-lg text-white">
                        <Bot className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-xs font-semibold text-slate-900">
                        备赛顾问
                      </span>
                      <Badge
                        variant={message.generator === 'llm' ? 'default' : 'outline'}
                      >
                        {message.generator === 'llm' ? '大模型生成' : '规则引擎生成'}
                      </Badge>
                    </div>

                    <p className="mt-2 text-sm leading-relaxed text-slate-700">
                      {message.content}
                    </p>

                    {message.fallbackNote && (
                      <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-800">
                        {message.fallbackNote}
                      </p>
                    )}

                    {message.sections?.map((section) => (
                      <div key={section.title} className="mt-3">
                        <h4 className="text-sm font-semibold text-slate-900">
                          {section.title}
                        </h4>
                        <ul className="mt-1.5 space-y-1.5">
                          {section.points.map((point, index) => (
                            <li
                              key={index}
                              className="flex items-start gap-2 text-xs leading-relaxed break-words text-slate-700"
                            >
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}

                    {message.basis && message.basis.length > 0 && (
                      <div className="mt-3 rounded-xl border border-slate-200 bg-white p-2.5">
                        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                          <BookOpen className="h-3 w-3 text-brand-600" />
                          参考依据
                        </p>
                        <ul className="mt-1 space-y-0.5">
                          {message.basis.map((item) => (
                            <li
                              key={item}
                              className="text-[11px] leading-relaxed text-slate-500"
                            >
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* 选题推荐类回答：附「前往项目管理新建项目」快捷跳转 */}
                    {isTopicQuestion(questionOf.get(message.id) ?? '') && (
                      <Link
                        to="/app/projects"
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50/70 px-3 py-1.5 text-xs font-semibold text-brand-700 transition-colors hover:border-brand-300 hover:bg-brand-50"
                      >
                        前往项目管理新建项目 →
                      </Link>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {/* 自由输入：放在对话记录底部，方便看完回答后直接追问 */}
        <form
          className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4"
          onSubmit={(e) => {
            e.preventDefault()
            void handleAsk(input)
          }}
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="继续追问，例如：现在该先做哪一步？"
            aria-label="向备赛顾问提问"
            className="h-10 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500"
          />
          <Button type="submit" disabled={running || input.trim().length === 0}>
            <Send className="h-4 w-4" />
            {running ? '生成中…' : '提问'}
          </Button>
        </form>
      </section>
    </div>
  )
}

interface ContextCardProps {
  icon: React.ReactNode
  label: string
  ready: boolean
  summary: string
  action?: { to: string; text: string }
}

function ContextCard({ icon, label, ready, summary, action }: ContextCardProps) {
  return (
    <div
      className={cn(
        'rounded-xl border p-3.5',
        ready ? 'border-slate-200 bg-white' : 'border-dashed border-slate-300 bg-slate-50/70',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <span className="text-brand-600">{icon}</span>
          {label}
        </span>
        <Badge variant={ready ? 'success' : 'neutral'}>
          {ready ? '已读取' : '未就绪'}
        </Badge>
      </div>
      <p className="mt-2 text-xs leading-relaxed break-words text-slate-600">
        {summary}
      </p>
      {!ready && action && (
        <Link
          to={action.to}
          className="mt-2 inline-block text-[11px] font-semibold text-brand-600 hover:text-brand-700"
        >
          {action.text} →
        </Link>
      )}
    </div>
  )
}
