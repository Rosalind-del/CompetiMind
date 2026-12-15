import { Database, ShieldCheck, Clock } from 'lucide-react'
import { COMPETITION_SOURCE } from '@/data/competitions'
import { SectionHeading } from '@/components/ui/SectionHeading'

const PRINCIPLES = [
  {
    icon: Database,
    title: '收录范围有依据',
    description:
      '以中国高等教育学会竞赛目录为基准决定收录哪些竞赛，不自行增删"看起来热门"的赛事。',
  },
  {
    icon: ShieldCheck,
    title: '字段口径可追溯',
    description:
      '每条记录保留来源页面与官网链接；分类沿用目录口径，不做主观改写。',
  },
  {
    icon: Clock,
    title: '时效信息不臆造',
    description:
      '时间、难度、获奖等时效性或主观性字段，只在核实官方公告后录入，并附来源与更新时间。',
  },
]

/** 数据来源与真实性声明 */
export function DataSourceSection() {
  return (
    <section
      id="data-source"
      className="scroll-mt-16 border-y border-slate-200/70 bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Data Integrity"
          title="数据从哪来，怎么保证不编造"
          description="竞赛信息是平台的立身之本。这里写明当前的来源口径与后续的更新机制。"
        />

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {PRINCIPLES.map((p) => {
            const Icon = p.icon
            return (
              <div
                key={p.title}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-brand-600 shadow-xs">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-slate-900">
                  {p.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {p.description}
                </p>
              </div>
            )
          })}
        </div>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="text-sm font-semibold text-slate-900">当前来源清单</h3>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">竞赛目录（收录范围）</dt>
              <dd className="mt-1 text-slate-700">
                {COMPETITION_SOURCE.catalogName}
                <span className="block text-xs text-slate-500">
                  发布单位：{COMPETITION_SOURCE.catalogPublisher} ·{' '}
                  {COMPETITION_SOURCE.catalogPublishedAt}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">分类与官网汇总</dt>
              <dd className="mt-1 text-slate-700">
                <a
                  href={COMPETITION_SOURCE.compiledListUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-brand-600 underline-offset-2 hover:underline"
                >
                  {COMPETITION_SOURCE.compiledListTitle}
                </a>
                <span className="block text-xs text-slate-500">
                  官网链接实测日期：{COMPETITION_SOURCE.linkCheckedAt}
                </span>
              </dd>
            </div>
          </dl>
          <p className="mt-4 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
            后续计划：第二阶段录入主办方官方公告中的时间节点，并为每条记录建立来源链接、更新时间与版本字段，支持按年份回溯；第三阶段将目录迁移到数据库并支持后台维护。
          </p>
        </div>
      </div>
    </section>
  )
}
