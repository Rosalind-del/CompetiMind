import type {
  DocKind,
  DocStatus,
  ProjectPhase,
  ProjectTaskStatus,
} from '@/types'

/**
 * 竞赛项目管理的展示常量（模块 2.4）。
 * 说明：阶段与材料清单为平台整理的通用协作约定，页面标注「可按团队习惯调整」。
 */

export const PROJECT_PHASES: {
  value: ProjectPhase
  label: string
  hint: string
}[] = [
  { value: 'kickoff', label: '备赛启动', hint: '组队、读规则、确定选题' },
  { value: 'design', label: '方案设计', hint: '确定方案与技术路线' },
  { value: 'build', label: '开发实现', hint: '把方案做出来，跑通主流程' },
  { value: 'polish', label: '文档打磨', hint: '整理成果、撰写并修改材料' },
  { value: 'defense', label: '答辩提交', hint: '演练展示、核对提交要求' },
  { value: 'archived', label: '已结项', hint: '比赛结束，成果已归档' },
]

export const PROJECT_PHASE_LABELS: Record<ProjectPhase, string> = {
  kickoff: '备赛启动',
  design: '方案设计',
  build: '开发实现',
  polish: '文档打磨',
  defense: '答辩提交',
  archived: '已结项',
}

export const TASK_STATUS_LABELS: Record<ProjectTaskStatus, string> = {
  todo: '待开始',
  doing: '进行中',
  done: '已完成',
}

export const TASK_STATUS_OPTIONS: ProjectTaskStatus[] = [
  'todo',
  'doing',
  'done',
]

export const DOC_KIND_LABELS: Record<DocKind, string> = {
  requirement: '需求说明',
  tech: '技术方案',
  manual: '作品说明书',
  demo: '演示地址',
  collab: '协作记录',
  other: '其他材料',
}

export const DOC_KIND_OPTIONS: DocKind[] = [
  'requirement',
  'tech',
  'manual',
  'demo',
  'collab',
  'other',
]

export const DOC_STATUS_LABELS: Record<DocStatus, string> = {
  todo: '未开始',
  writing: '撰写中',
  final: '已定稿',
}

export const DOC_STATUS_OPTIONS: DocStatus[] = ['todo', 'writing', 'final']

export const DOC_STATUS_STYLES: Record<DocStatus, string> = {
  todo: 'bg-slate-100 text-slate-600',
  writing: 'bg-amber-50 text-amber-700',
  final: 'bg-emerald-50 text-emerald-700',
}

/** 新建项目时默认生成的材料清单骨架 */
export const DEFAULT_DOC_TEMPLATES: { kind: DocKind; title: string }[] = [
  { kind: 'requirement', title: '需求说明' },
  { kind: 'tech', title: '技术方案' },
  { kind: 'manual', title: '作品说明书' },
  { kind: 'demo', title: '演示地址' },
  { kind: 'collab', title: '协作记录' },
]

/** 成员角色建议（仅作输入联想） */
export const MEMBER_ROLE_SUGGESTIONS = [
  '队长',
  '技术负责人',
  '建模负责人',
  '文档与答辩',
  '调研与数据',
  '队员',
]
