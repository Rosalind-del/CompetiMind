import type { ProfileRecord } from '@/types'

/**
 * 模块 2.4：脱敏虚构示例个人竞赛档案。
 *
 * 安全与真实性约束：
 * - 「林小智」为虚构人物，不对应任何真实学生；
 * - 竞赛名称取自真实竞赛目录，但项目名称、角色、成果、复盘与时间全部为虚构演示内容；
 * - 严禁使用真实师生信息；示例记录不含任何真实获奖结果。
 */

/** 示例档案统一标注（页面必须展示） */
export const SAMPLE_PROFILE_NOTE =
  '脱敏虚构示例数据，严禁使用真实师生信息：「林小智」为虚构人物，竞赛名称取自真实目录，项目名称、角色、阶段成果、复盘与参赛时间均为虚构演示内容，不对应任何真实参赛经历或获奖结果。'

const SAMPLE_CREATED_AT = '2026-12-01T09:00:00.000Z'

export const SAMPLE_RECORDS: ProfileRecord[] = [
  {
    id: 'sample-record-1',
    competitionId: 'cm-5',
    competitionName: '全国大学生数学建模竞赛',
    category: '理学类',
    projectName: '校园共享单车调度优化模型（虚构示例）',
    role: '队员',
    status: 'finished',
    date: '2026-05-18',
    responsibility:
      '负责问题二、问题三的模型假设与求解代码编写，并参与论文第三、四节撰写。',
    abilityTags: ['数学建模', '编程开发', '数据分析', '文档写作'],
    stageResult:
      '完成模型推导与一套可复现的求解代码，输出论文 1 篇（虚构示例成果）。',
    reflection:
      '选题阶段耗时过长，模型假设没有第一时间与队友对齐，导致后期返工；下次应在第一天就确定问题边界与评价指标。',
    resultNote: '脱敏虚构示例，未对应任何真实赛事结果。',
    source: 'sample',
    sourceKey: 'sample:1',
    isSample: true,
    createdAt: SAMPLE_CREATED_AT,
    updatedAt: SAMPLE_CREATED_AT,
  },
  {
    id: 'sample-record-2',
    competitionId: 'cm-1',
    competitionName: '中国国际大学生创新大赛',
    category: '综合类',
    projectName: '校园二手书循环小程序（虚构示例）',
    role: '队长',
    status: 'submitted',
    date: '2026-09-20',
    responsibility:
      '负责需求调研、产品原型与路演材料，统筹三人分工与进度对齐。',
    abilityTags: ['项目管理', '商业策划', '市场调研', '演讲表达'],
    stageResult: '完成商业计划书与路演 PPT 各 1 份，完成 3 次内部试讲。',
    reflection:
      '路演时间控制不足，核心数据讲解被压缩；需要在演练阶段固定「一句话价值主张」。',
    resultNote: '脱敏虚构示例，未对应任何真实赛事结果。',
    source: 'sample',
    sourceKey: 'sample:2',
    isSample: true,
    createdAt: SAMPLE_CREATED_AT,
    updatedAt: SAMPLE_CREATED_AT,
  },
  {
    id: 'sample-record-3',
    competitionId: 'cm-4',
    competitionName: 'ACM-ICPC 国际大学生程序设计竞赛',
    category: '计算机类',
    projectName: '算法训练小队（虚构示例）',
    role: '队员',
    status: 'preparing',
    date: '2026-11-08',
    responsibility: '负责图论与动态规划专题训练，整理题解模板。',
    abilityTags: ['算法与数据结构', '编程开发', '团队协作'],
    stageResult: '完成 12 场训练赛，整理题解模板 8 份（虚构示例成果）。',
    reflection: '读题速度与边界条件检查仍是短板，需要在训练中固定检查清单。',
    source: 'sample',
    sourceKey: 'sample:3',
    isSample: true,
    createdAt: SAMPLE_CREATED_AT,
    updatedAt: SAMPLE_CREATED_AT,
  },
]
