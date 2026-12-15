import type { FoundationLevel } from '@/types'

/**
 * 脱敏虚构示例备赛计划（模块 2.2）。
 *
 * 真实性说明：
 * - 竞赛名称来自真实目录，但「目标完成日期、每周投入、当前基础」均为虚构演示参数；
 * - 任务由规则引擎按上述参数生成，页面统一标注「虚构演示数据」；
 * - 示例中的日期不是任何主办方的官方报名或比赛时间。
 */

export const SAMPLE_PLAN_NOTE =
  '以下为脱敏虚构示例备赛计划：竞赛名称来自真实目录，目标日期、每周投入与当前基础均为虚构演示参数，日期不是任何主办方的官方时间。'

export interface SamplePlanParam {
  competitionId: string
  /** 目标完成日期 = 今天 + days（虚构演示参数） */
  days: number
  weeklyHours: number
  level: FoundationLevel
}

export const SAMPLE_PLAN_PARAMS: SamplePlanParam[] = [
  { competitionId: 'cm-5', days: 60, weeklyHours: 8, level: 'basic' },
  { competitionId: 'cm-12', days: 90, weeklyHours: 6, level: 'zero' },
]
