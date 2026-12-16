import { ArrowRight, Bot, CalendarDays, Compass, Trophy } from 'lucide-react'
import { cn } from '@/lib/cn'

const STEPS = [
  {
    icon: Compass,
    title: '建立个人画像',
    description: '填写专业、年级、技能与竞赛经历，形成后续推荐与规划的依据。',
    highlight: '画像一次填写，全站复用',
  },
  {
    icon: Bot,
    title: '智能选赛与规划',
    description: 'AI 结合画像与竞赛要求推荐适合的赛事，并生成阶段性的备赛任务。',
    highlight: '多智能体接力生成',
  },
  {
    icon: CalendarDays,
    title: '按节点推进',
    description: '报名、提交、比赛时间统一进入日历，重要节点提前提醒。',
    highlight: '规划与日历双向同步',
  },
  {
    icon: Trophy,
    title: '沉淀成长档案',
    description: '成果与获奖记录归档，形成可复盘、可展示的个人能力档案。',
    highlight: '可导出个人成长档案',
  },
]

/**
 * 使用流程：四步闭环（v1.1 升级为深蓝黑科技对比展示带）。
 *
 * 设计判断：同学内测反馈「全站白底灰框卡片较多、排版略显单一」，
 * 因此本页作为首页中段的「明暗节奏高光」——深色背景 + 浅色文字 + 蓝紫微光卡片，
 * 与前后的浅色区块形成「亮 → 浅 → 深色高光 → 亮 → 渐变行动卡」的清晰层次。
 */
export function WorkflowSection() {
  return (
    <section
      id="workflow"
      className="relative scroll-mt-16 overflow-hidden bg-slate-950 py-16 text-slate-100 sm:py-20"
    >
      {/* 柔和蓝紫微光背景装饰 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-brand-500/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 -bottom-24 h-72 w-96 rounded-full bg-violet-500/15 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-widest text-brand-300 uppercase">
            How It Works
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            四步闭环，贯穿一次参赛的完整过程
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
            平台不是赛事信息聚合页，而是把选赛、规划、推进、沉淀串成一条可追溯的链路。
          </p>
        </div>

        <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => {
            const Icon = step.icon
            const isLast = index === STEPS.length - 1
            return (
              <li key={step.title} className="relative">
                <div className="group h-full rounded-2xl border border-brand-400/25 bg-slate-900/70 p-6 shadow-lg shadow-brand-950/40 ring-1 ring-white/5 transition-all hover:-translate-y-0.5 hover:border-brand-400/50 hover:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <span className="bg-brand-gradient grid h-10 w-10 place-items-center rounded-xl text-white shadow-sm shadow-brand-500/30">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-2xl font-bold text-slate-700 transition-colors group-hover:text-brand-400/70">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-white">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    {step.description}
                  </p>
                  <p className="mt-4 inline-flex items-center rounded-md border border-brand-400/25 bg-brand-500/10 px-2 py-0.5 text-[11px] font-medium text-brand-200">
                    {step.highlight}
                  </p>
                </div>

                {/* 桌面端步骤间连接箭头 */}
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute top-1/2 -right-4 z-10 hidden -translate-y-1/2 lg:grid',
                      'h-7 w-7 place-items-center rounded-full border border-brand-400/40 bg-slate-950 text-brand-300',
                    )}
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                )}
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
