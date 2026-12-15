import type { Competition, CompetitionCategory } from '@/types'

/**
 * 竞赛目录数据（真实数据，非示例数据）。
 *
 * 数据来源：
 * 1. 中国高等教育学会高校竞赛评估与管理体系研究专家工作组《2023 全国普通高校大学生竞赛分析报告》
 *    发布的 84 项全国普通高校大学生竞赛目录（2024-03-22 发布）——决定"收录哪些竞赛"与目录序号；
 * 2. 昆明学院教务处依据上述目录整理的《2025 年全国大学生学科竞赛 A 类竞赛目录清单（按月份整理）》
 *    https://jwc.kmu.edu.cn/info/1020/2683.htm ——提供"竞赛分类"字段与官网链接汇总；
 * 3. 各赛事官方网站 —— 链接于 2026-12-14 逐条实测可访问。
 *
 * 真实性约束：
 * - 本阶段只收录可核实的字段：名称、分类、官网、目录序号；
 * - 报名时间、比赛时间、难度、能力要求、获奖数据一律不在此臆造，
 *   将在第二/三阶段依据主办方当年官方公告录入，并保留来源链接与更新时间。
 */

export const COMPETITION_SOURCE = {
  catalogName:
    '中国高等教育学会《2023 全国普通高校大学生竞赛分析报告》84 项全国普通高校大学生竞赛目录',
  catalogPublisher: '中国高等教育学会高校竞赛评估与管理体系研究专家工作组',
  catalogPublishedAt: '2024-03-22',
  catalogTotal: 84,
  catalogOrgSite: 'https://www.cahe.edu.cn/',
  compiledListTitle:
    '昆明学院教务处《2025 年全国大学生学科竞赛 A 类竞赛目录清单（按月份整理）》',
  compiledListUrl: 'https://jwc.kmu.edu.cn/info/1020/2683.htm',
  linkCheckedAt: '2026-12-14',
} as const

/** 已收录条目的分类（用于筛选器） */
export const COMPETITION_CATEGORIES: CompetitionCategory[] = [
  '综合类',
  '计算机类',
  '电子信息类',
  '机器人类',
  '理学类',
  '其他工学类',
  '经管类',
  '艺术类',
  '语言类',
  '医学类',
]

/**
 * 已核实的竞赛条目（目录子集，覆盖全部 10 个分类）。
 * 完整 84 项将在第二阶段按同一口径补全。
 */
export const COMPETITIONS: Competition[] = [
  {
    id: 'ncss-cy',
    name: '中国国际大学生创新大赛',
    category: '综合类',
    officialSite: 'https://cy.ncss.cn/',
    catalogIndex: 1,
  },
  {
    id: 'tiaozhanbei-keji',
    name: '“挑战杯”全国大学生课外学术科技作品竞赛',
    category: '综合类',
    officialSite: 'http://www.tiaozhanbei.net/',
    catalogIndex: 2,
  },
  {
    id: 'tiaozhanbei-chuangye',
    name: '“挑战杯”中国大学生创业计划竞赛',
    category: '综合类',
    officialSite: 'http://www.tiaozhanbei.net/',
    catalogIndex: 3,
  },
  {
    id: 'ican',
    name: 'iCAN 大学生创新创业大赛',
    category: '综合类',
    officialSite: 'http://www.g-ican.com/home/index',
    catalogIndex: 54,
  },
  {
    id: 'icpc',
    name: 'ACM-ICPC 国际大学生程序设计竞赛',
    category: '计算机类',
    officialSite: 'https://icpc.global/',
    catalogIndex: 4,
  },
  {
    id: 'jsjds',
    name: '中国大学生计算机设计大赛',
    category: '计算机类',
    officialSite: 'http://jsjds.blcu.edu.cn/',
    catalogIndex: 25,
  },
  {
    id: 'c4best',
    name: '中国高校计算机大赛',
    category: '计算机类',
    officialSite: 'http://www.c4best.cn/',
    catalogIndex: 26,
  },
  {
    id: 'lanqiao',
    name: '蓝桥杯全国软件和信息技术专业人才大赛',
    category: '计算机类',
    officialSite: 'https://dasai.lanqiao.cn/',
    catalogIndex: 27,
  },
  {
    id: 'cnsoftbei',
    name: '“中国软件杯”大学生软件设计大赛',
    category: '计算机类',
    officialSite: 'http://www.cnsoftbei.com/',
    catalogIndex: 38,
  },
  {
    id: 'nuedc',
    name: '全国大学生电子设计竞赛',
    category: '电子信息类',
    officialSite: 'http://www.nuedcchina.com/',
    catalogIndex: 6,
  },
  {
    id: 'siemens-cup',
    name: '“西门子杯”中国智能制造挑战赛',
    category: '电子信息类',
    officialSite: 'http://www.siemenscup-cimc.org.cn/',
    catalogIndex: 23,
  },
  {
    id: 'fwwb',
    name: '中国大学生服务外包创新创业大赛',
    category: '电子信息类',
    officialSite: 'http://www.fwwb.org.cn/',
    catalogIndex: 24,
  },
  {
    id: 'socchina',
    name: '全国大学生嵌入式芯片与系统设计竞赛',
    category: '电子信息类',
    officialSite: 'http://www.socchina.net/',
    catalogIndex: 43,
  },
  {
    id: 'ciciec',
    name: '全国大学生集成电路创新创业大赛',
    category: '电子信息类',
    officialSite: 'http://univ.ciciec.com/',
    catalogIndex: 31,
  },
  {
    id: 'ciscn',
    name: '全国大学生信息安全竞赛',
    category: '电子信息类',
    officialSite: 'http://www.ciscn.cn/',
    catalogIndex: 33,
  },
  {
    id: '3dds',
    name: '全国三维数字化创新设计大赛',
    category: '电子信息类',
    officialSite: 'https://3dds.3ddl.net/',
    catalogIndex: 22,
  },
  {
    id: 'robotcontest',
    name: '中国高校智能机器人创意大赛',
    category: '机器人类',
    officialSite: 'http://www.robotcontest.cn/',
    catalogIndex: 49,
  },
  {
    id: 'mcm',
    name: '全国大学生数学建模竞赛',
    category: '理学类',
    officialSite: 'http://www.mcm.edu.cn/',
    catalogIndex: 5,
  },
  {
    id: 'zpy',
    name: '全国周培源大学生力学竞赛',
    category: '理学类',
    officialSite: 'http://zpy.cstam.org.cn/index.aspx',
    catalogIndex: 35,
  },
  {
    id: 'culsc',
    name: '全国大学生生命科学竞赛（CULSC）',
    category: '理学类',
    officialSite: 'https://www.culsc.cn/',
    catalogIndex: 44,
  },
  {
    id: 'wlsycx',
    name: '全国大学生物理实验竞赛',
    category: '理学类',
    officialSite: 'http://wlsycx.moocollege.com/',
    catalogIndex: 45,
  },
  {
    id: 'tjjmds',
    name: '全国大学生统计建模大赛',
    category: '理学类',
    officialSite: 'http://tjjmds.ai-learning.net',
    catalogIndex: 68,
  },
  {
    id: 'structurecontest',
    name: '全国大学生结构设计竞赛',
    category: '其他工学类',
    officialSite: 'http://www.structurecontest.com/',
    catalogIndex: 9,
  },
  {
    id: 'chengtudasai',
    name: '全国大学生先进成图技术与产品信息建模创新大赛',
    category: '其他工学类',
    officialSite: 'http://www.chengtudasai.com/',
    catalogIndex: 21,
  },
  {
    id: 'gczbds',
    name: '中国大学生机械工程创新创意大赛',
    category: '其他工学类',
    officialSite: 'http://www.gczbds.org',
    catalogIndex: 36,
  },
  {
    id: 'jienengjianpai',
    name: '全国大学生节能减排社会实践与科技竞赛',
    category: '其他工学类',
    officialSite: 'http://www.jienengjianpai.org/',
    catalogIndex: 52,
  },
  {
    id: 'smt-whu',
    name: '全国大学生测绘学科创新创业智能大赛',
    category: '其他工学类',
    officialSite: 'http://smt.whu.edu.cn/index.htm',
    catalogIndex: 67,
  },
  {
    id: '3chuang',
    name: '全国大学生电子商务“创新、创意及创业”挑战赛',
    category: '经管类',
    officialSite: 'http://www.3chuang.net/',
    catalogIndex: 12,
  },
  {
    id: 'clpp',
    name: '全国大学生物流设计大赛',
    category: '经管类',
    officialSite: 'http://www.clpp.org.cn/',
    catalogIndex: 14,
  },
  {
    id: 'china-cssc',
    name: '全国大学生市场调查与分析大赛',
    category: '经管类',
    officialSite: 'http://www.china-cssc.org/list-56-1.html',
    catalogIndex: 20,
  },
  {
    id: 'bster',
    name: '“学创杯”全国大学生创业综合模拟大赛',
    category: '经管类',
    officialSite: 'http://www.bster.cn/cyds/index',
    catalogIndex: 48,
  },
  {
    id: 'ibizsim',
    name: '全国企业竞争模拟大赛',
    category: '经管类',
    officialSite: 'http://www.ibizsim.cn/',
    catalogIndex: 73,
  },
  {
    id: 'sun-ada',
    name: '全国大学生广告艺术大赛',
    category: '艺术类',
    officialSite: 'https://www.sun-ada.net/',
    catalogIndex: 10,
  },
  {
    id: 'ncda',
    name: '未来设计师·全国高校数字艺术设计大赛',
    category: '艺术类',
    officialSite: 'https://www.ncda.org.cn/',
    catalogIndex: 34,
  },
  {
    id: 'i21st',
    name: '“21 世纪杯”全国英语演讲比赛',
    category: '语言类',
    officialSite: 'https://contest.i21st.cn/',
    catalogIndex: 53,
  },
  {
    id: 'sflep-ict',
    name: '“外教社杯”全国高校学生跨文化能力大赛',
    category: '语言类',
    officialSite: 'https://ict.sflep.com/',
    catalogIndex: 57,
  },
  {
    id: 'jcyxds',
    name: '全国大学生基础医学创新研究暨实验设计论坛（大赛）',
    category: '医学类',
    officialSite: 'http://www.jcyxds.com/',
    catalogIndex: 70,
  },
]
