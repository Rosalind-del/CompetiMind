/** 站点级常量：品牌信息、导航、联系方式等。集中管理，避免散落在组件里。 */

export const SITE = {
  name: '竞智通',
  nameEn: 'CompetiMind',
  slogan: '让竞赛选择更精准，让项目规划更高效，让每一次努力都有迹可循。',
  positioning:
    '面向大学生的 AI 竞赛服务平台，利用人工智能帮助大学生解决竞赛信息分散、选赛困难、备赛规划不清晰、竞赛过程难以管理等问题。',
  version: '1.2.0',
  stage: 'v1.2 · 多智能体正式版',
} as const

/** 顶部导航（首页锚点 + 工作台入口） */
export const HOME_NAV = [
  { label: '功能模块', href: '#modules' },
  { label: '竞赛目录', href: '#competitions' },
  { label: '使用流程', href: '#workflow' },
  { label: '数据来源', href: '#data-source' },
  { label: '常见问题', href: '#faq' },
] as const

/** 开发阶段路线图，用于首页与开发记录展示 */
export const ROADMAP = [
  {
    phase: '第一阶段',
    title: '基础架构与首页',
    status: '已完成',
    summary: '搭建工程结构、设计系统、导航与首页，确立视觉与交互规范。',
  },
  {
    phase: '第二阶段',
    title: '六大模块页面与基础交互',
    status: '已完成',
    summary:
      '模块 2.1 智能竞赛推荐、2.2 AI 竞赛规划与竞赛日历、2.3 AI 备赛助手、2.4 个人竞赛档案与竞赛项目管理均已实现，六大核心模块全部可用。',
  },
  {
    phase: '第三阶段',
    title: '后端与数据库',
    status: '已完成',
    summary:
      'FastAPI + SQLite 落地工作台数据持久化，PDF / Word 文档解析接口打通，前端支持离线自动降级。',
  },
  {
    phase: '第四阶段',
    title: '接入 AI 能力',
    status: '已完成',
    summary:
      '接入 DeepSeek / OpenAI 兼容大模型：文档解析、作品评估、备赛顾问、项目规划四个智能体接口 + 防幻觉二次校验，未配置密钥或请求失败时自动降级规则引擎。',
  },
  {
    phase: '第五阶段',
    title: '成品化打磨与优化',
    status: '已完成',
    summary:
      '全站文案成品化、路由级代码拆分与性能优化、工作台一键加载 / 清空脱敏演示数据、AI 接口限流防刷与云平台单端口部署预备。',
  },
  {
    phase: '第六阶段',
    title: '部署与参赛材料',
    status: '已完成',
    summary:
      '已完成公网 HTTPS 部署、多用户匿名空间隔离、同学内测反馈打磨与多智能体一键接力升级。',
  },
] as const
