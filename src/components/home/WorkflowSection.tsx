import { Bot, CalendarDays, Compass, Trophy } from 'lucide-react'
import { SectionHeading } from '@/components/ui/SectionHeading'

const STEPS = [
  {
    icon: Compass,
    title: '建立个人画像',
    description: '填写专业、年级、技能与竞赛经历，形成后续推荐与规划的依据。',
  },
  {
    icon: Bot,
    title: '智能选赛与规划',
    description: 'AI 结合画像与竞赛要求推荐适合的赛事，并生成阶段性的备赛任务。',
  },
  {
    icon: CalendarDays,
    title: '按节点推进',
    description: '报名、提交、比赛时间统一进入日历，重要节点提前提醒。',
  },
  {
    icon: Trophy,
    title: '沉淀成长档案',
    description: '成果与获奖记录归档，形成可复盘、可展示的个人能力档案。',
  },
]

/** 使用流程：四步闭环 */
export function WorkflowSection() {
  return (
    <section id="workflow" className="scroll-mt-16 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="How It Works"
          title="四步闭环，贯穿一次参赛的完整过程"
          description="平台不是赛事信息聚合页，而是把选赛、规划、推进、沉淀串成一条可追溯的链路。"
        />

        <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => {
            const Icon = step.icon
            return (
              <li
                key={step.title}
                className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="bg-brand-gradient grid h-10 w-10 place-items-center rounded-xl text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-2xl font-bold text-slate-200">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {step.description}
                </p>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
