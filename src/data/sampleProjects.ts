import type { CompetitionProject } from '@/types'

/**
 * 模块 2.4：脱敏虚构示例竞赛项目。
 *
 * 安全与真实性约束：
 * - 项目名称、成员、任务、材料与里程碑全部为虚构演示内容；
 * - 成员一律使用代称（如「成员甲（虚构代称）」），严禁使用真实师生信息；
 * - 竞赛名称取自真实竞赛目录，日期均为虚构演示日期，不是任何主办方的官方时间。
 */

/** 示例项目统一标注（页面必须展示） */
export const SAMPLE_PROJECT_NOTE =
  '脱敏虚构示例项目：项目名称、成员代称、任务、材料与阶段成果均为虚构演示内容，严禁使用真实师生信息；成员一律使用代称，不对应任何真实个人。'

const SAMPLE_CREATED_AT = '2026-12-01T09:00:00.000Z'

export const SAMPLE_PROJECTS: CompetitionProject[] = [
  {
    id: 'sample-project-1',
    name: '校园二手书循环小程序（虚构示例项目）',
    competitionId: 'cm-12',
    competitionName: '全国大学生电子商务“创新、创意及创业”挑战赛',
    summary:
      '面向校内二手教材流转的小程序方案，验证「发布—匹配—自提」闭环（虚构示例项目）。',
    phase: 'build',
    isSample: true,
    createdAt: SAMPLE_CREATED_AT,
    updatedAt: SAMPLE_CREATED_AT,
    members: [
      {
        id: 'sample-member-1',
        alias: '队长·小智（虚构代称）',
        role: '队长',
        duties: '需求调研、方案设计与进度统筹',
        module: '产品与商业方案',
      },
      {
        id: 'sample-member-2',
        alias: '成员甲（虚构代称）',
        role: '技术负责人',
        duties: '小程序前端与接口联调',
        module: '功能实现',
      },
      {
        id: 'sample-member-3',
        alias: '成员乙（虚构代称）',
        role: '文档与答辩',
        duties: '作品说明书撰写与路演材料',
        module: '文档与展示',
      },
    ],
    tasks: [
      {
        id: 'sample-task-1',
        title: '完成用户访谈与需求清单',
        detail: '访谈 10 位同学，整理发布、匹配、自提三类需求。',
        status: 'done',
        assigneeId: 'sample-member-1',
        source: 'sample',
        dueDate: '2026-12-05',
      },
      {
        id: 'sample-task-2',
        title: '搭建小程序主流程原型',
        detail: '跑通发布—匹配—自提主流程，暂不接入支付。',
        status: 'doing',
        assigneeId: 'sample-member-2',
        source: 'sample',
        dueDate: '2026-12-18',
      },
      {
        id: 'sample-task-3',
        title: '撰写作品说明书初稿',
        detail: '按「问题—方案—实现—验证」结构撰写。',
        status: 'doing',
        assigneeId: 'sample-member-3',
        source: 'sample',
        dueDate: '2026-12-22',
      },
      {
        id: 'sample-task-4',
        title: '准备路演与答辩演练',
        detail: '准备 5 分钟演示脚本与 3 个高频问题。',
        status: 'todo',
        assigneeId: null,
        source: 'sample',
        dueDate: '2026-12-28',
      },
    ],
    docs: [
      {
        id: 'sample-doc-1',
        kind: 'requirement',
        title: '需求说明',
        status: 'final',
        link: '',
        note: '已包含用户角色与核心场景（虚构示例）。',
      },
      {
        id: 'sample-doc-2',
        kind: 'tech',
        title: '技术方案',
        status: 'writing',
        link: '',
        note: '接口设计已完成，部署方案待补充。',
      },
      {
        id: 'sample-doc-3',
        kind: 'manual',
        title: '作品说明书',
        status: 'writing',
        link: '',
        note: '初稿完成第三节。',
      },
      {
        id: 'sample-doc-4',
        kind: 'demo',
        title: '演示地址',
        status: 'todo',
        link: '',
        note: '待主流程跑通后部署。',
      },
      {
        id: 'sample-doc-5',
        kind: 'collab',
        title: '协作记录',
        status: 'writing',
        link: '',
        note: '每周例会纪要。',
      },
    ],
    milestones: [
      {
        id: 'sample-milestone-1',
        title: '需求调研完成',
        date: '2026-12-05',
        result: '完成 10 位同学访谈，输出需求清单 1 份。',
        reflection: '访谈问题偏开放，回收信息发散；下次先固定 5 个核心问题。',
      },
      {
        id: 'sample-milestone-2',
        title: '主流程原型跑通',
        date: '2026-12-18',
        result: '发布与匹配流程可演示（虚构示例成果）。',
        reflection: '匹配规则需要更简洁，演示时更容易讲清。',
      },
    ],
  },
  {
    id: 'sample-project-2',
    name: '校园食堂排队仿真模型（虚构示例项目）',
    competitionId: 'cm-5',
    competitionName: '全国大学生数学建模竞赛',
    summary: '用排队论与仿真评估窗口数量对排队时长的影响（虚构示例项目）。',
    phase: 'design',
    isSample: true,
    createdAt: SAMPLE_CREATED_AT,
    updatedAt: SAMPLE_CREATED_AT,
    members: [
      {
        id: 'sample-member-4',
        alias: '成员丙（虚构代称）',
        role: '建模负责人',
        duties: '模型假设与求解',
        module: '模型与求解',
      },
      {
        id: 'sample-member-5',
        alias: '成员丁（虚构代称）',
        role: '论文负责人',
        duties: '论文撰写与图表整理',
        module: '论文与图表',
      },
    ],
    tasks: [
      {
        id: 'sample-task-5',
        title: '整理数据口径与假设',
        detail: '明确就餐高峰时段与窗口服务效率的假设。',
        status: 'done',
        assigneeId: 'sample-member-4',
        source: 'sample',
        dueDate: '2026-12-06',
      },
      {
        id: 'sample-task-6',
        title: '完成仿真代码与灵敏度分析',
        detail: '输出不同窗口数量下的平均排队时长。',
        status: 'todo',
        assigneeId: 'sample-member-4',
        source: 'sample',
        dueDate: '2026-12-20',
      },
      {
        id: 'sample-task-7',
        title: '撰写论文初稿',
        detail: '完成问题重述、模型建立与结果分析。',
        status: 'todo',
        assigneeId: 'sample-member-5',
        source: 'sample',
        dueDate: '2026-12-24',
      },
    ],
    docs: [
      {
        id: 'sample-doc-6',
        kind: 'requirement',
        title: '需求说明',
        status: 'final',
        link: '',
        note: '已明确三个问题与评价指标。',
      },
      {
        id: 'sample-doc-7',
        kind: 'manual',
        title: '作品说明书',
        status: 'todo',
        link: '',
        note: '待模型跑通后撰写。',
      },
    ],
    milestones: [
      {
        id: 'sample-milestone-3',
        title: '完成选题与问题拆解',
        date: '2026-12-06',
        result: '确定三个问题与评价指标（虚构示例成果）。',
        reflection: '选题范围偏大，需要在建模阶段进一步收窄。',
      },
    ],
  },
]
