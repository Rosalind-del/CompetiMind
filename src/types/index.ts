/**
 * 全局类型定义。
 * 约定：所有面向展示的数据结构都集中在此，便于后续接入后端 API 时对齐字段。
 */

/** 竞赛分类（取自竞赛目录的官方分类口径） */
export type CompetitionCategory =
  | '综合类'
  | '计算机类'
  | '电子信息类'
  | '机器人类'
  | '理学类'
  | '其他工学类'
  | '经管类'
  | '艺术类'
  | '语言类'
  | '医学类'

/**
 * 竞赛基础信息。
 * 注意：当前阶段只收录可核实的字段（名称、分类、官网），
 * 难度、时间节点、能力要求等字段将在第二阶段依据主办方官方公告录入，不做推测。
 */
export interface Competition {
  /** 稳定主键，后续入库时保持不变 */
  id: string
  /** 竞赛全称 */
  name: string
  /** 竞赛分类 */
  category: CompetitionCategory
  /** 赛事官方网站（2026-12-14 实测可访问） */
  officialSite: string
  /** 在 84 项竞赛目录中的序号 */
  catalogIndex: number
}

/** 平台六大功能模块 */
export interface ModuleInfo {
  id: string
  /** 路由片段，如 /app/recommend */
  path: string
  name: string
  shortName: string
  tagline: string
  description: string
  /** 计划实现的能力点 */
  features: string[]
  /** 面向的用户价值 */
  value: string
  /** 当前开发阶段状态 */
  stage: '第一阶段' | '第二阶段' | '第三阶段' | '第四阶段'
}

export interface FaqItem {
  question: string
  answer: string
}
