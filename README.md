# 竞智通 CompetiMind

> 让竞赛选择更精准，让项目规划更高效，让每一次努力都有迹可循。

面向大学生的 AI 竞赛服务平台，解决竞赛信息分散、选赛困难、备赛规划不清晰、竞赛过程难以管理等问题。

当前进度：**第二阶段进行中**
- 第一阶段（基础架构 + 设计系统 + 首页）：已完成
- 模块 2.1（84 项竞赛目录 + 工作台概览 + 智能竞赛推荐）：已完成
- 模块 2.2–2.4：按序推进，当前为规划骨架

## 技术栈

| 层次 | 选型 |
| --- | --- |
| 前端 | React 19 + TypeScript + Vite 8 |
| UI | Tailwind CSS 4 + 自建设计令牌（蓝紫主色）；按 shadcn/ui 组件结构落地 Button / Badge / Dialog；图标 lucide-react |
| 路由 | react-router-dom 7 |
| 本地持久化 | localStorage（第三阶段迁移到后端） |
| 后端 | Python FastAPI（第三阶段） |
| 数据库 | SQLite（第三阶段） |
| AI | 大语言模型 API（第四阶段，待选型） |

## 快速开始

环境要求：Node.js ≥ 20（开发环境实测 v22.23.4）、npm ≥ 10。

```bash
# 1. 进入项目目录
cd Desktop/CompetiMind

# 2. 安装依赖
npm install

# 3. 启动开发服务器
npm run dev
# 浏览器访问 http://localhost:5173

# 类型检查 + 生产构建
npm run build

# 代码检查
npm run lint
```

## 目录结构

```
CompetiMind/
├── index.html                 # 页面入口与 SEO 信息
├── vite.config.ts             # Vite + Tailwind 插件、@ 路径别名
├── components.json            # shadcn/ui 组件配置
├── tsconfig*.json             # TypeScript 配置（严格模式）
├── public/favicon.svg         # 品牌图标
├── docs/DEVLOG.md             # 开发记录（设计协作记录素材）
└── src/
    ├── main.tsx               # 应用挂载
    ├── App.tsx                # 路由表 + 滚动管理
    ├── index.css              # Tailwind 入口 + 设计令牌（品牌色、渐变、字体）
    ├── types/                 # 全局类型定义
    ├── config/site.ts         # 站点常量：品牌、导航、路线图
    ├── data/                  # 数据层：竞赛目录(84)、选项与映射、六大模块、FAQ
    ├── lib/                   # 推荐引擎、本地存储、className 工具
    ├── hooks/                 # 持久化状态、备赛计划
    ├── components/
    │   ├── ui/                # 通用原语：Button、Badge、Dialog、SectionHeading
    │   ├── layout/            # 导航栏、侧边栏、页脚、两种布局
    │   ├── home/              # 首页各区块
    │   └── recommend/         # 智能竞赛推荐：画像表单、结果卡片、详情弹窗、计划面板
    └── pages/                 # 首页、工作台概览、推荐页、模块骨架页、404
```

## 页面与路由

| 路由 | 说明 | 状态 |
| --- | --- | --- |
| `/` | 首页：主张、六大模块、竞赛目录、流程、数据来源、路线图、FAQ | 已完成 |
| `/app` | 工作台概览：目录统计、模块状态、重点赛事分布 | 已完成 |
| `/app/recommend` | 智能竞赛推荐：画像、规则匹配、可解释理由、详情、备赛计划 | 已完成（模块 2.1） |
| `/app/planning` | AI 竞赛规划 | 骨架，模块 2.2 |
| `/app/calendar` | 竞赛日历 | 骨架，模块 2.2 |
| `/app/assistant` | AI 备赛助手 | 骨架，模块 2.3 |
| `/app/profile` | 个人竞赛档案 | 骨架，模块 2.4 |
| `/app/projects` | 竞赛项目管理 | 骨架，模块 2.4 |

## 智能竞赛推荐（模块 2.1）

- **画像**：专业名称、专业方向、年级、每周可投入时间、技能标签、兴趣标签；可一键加载**虚构示例画像**（虚构人物，仅用于演示）。
- **匹配度**：规则算法，五个维度加权求和，满分 100 —— 专业方向 30、兴趣方向 25、技能匹配 20、年级适配 10、时间投入 15；每个维度都给出可读理由。
- **深度与基础**：15 项重点赛事使用深度字段（标记"深度匹配"），其余赛事用分类默认技能估算（标记"基础匹配"）。
- **备赛计划**：加入/移除/清空，保存在本机浏览器。

## 数据真实性约定

- 收录范围：中国高等教育学会《2023 全国普通高校大学生竞赛分析报告》发布的 84 项竞赛目录，序号 1–84 完整覆盖；
- 官网链接逐条实测（实测日期见 `src/data/competitions.ts`）：已核验 75 项，待核验 9 项；
  待核验条目保留在目录中，页面如实标注"收录自高教学会目录，官网链接待核验"，不编造或替换链接；
- 学科标签与重点赛事的备赛建议为平台整理，页面标注"仅供参考"；
- 报名/比赛时间、难度、能力要求、获奖数据在核实主办方官方公告前不展示、不推测。

## 开发记录

见 [docs/DEVLOG.md](./docs/DEVLOG.md)，包含每个阶段的环境、决策、数据来源、验证结果与下一步计划。

## 第三方组件与许可证

| 组件 | 用途 | 许可证 |
| --- | --- | --- |
| react / react-dom | 视图层 | MIT |
| react-router-dom | 路由 | MIT |
| tailwindcss | 样式 | MIT |
| lucide-react | 图标 | ISC |
| @radix-ui/react-dialog、@radix-ui/react-slot | 无障碍原语 | MIT |
| class-variance-authority | 组件变体 | Apache-2.0 |
| clsx、tailwind-merge | className 工具 | MIT |
| shadcn/ui（组件结构与设计约定） | UI 原语参考 | MIT |
| vite / @vitejs/plugin-react | 构建 | MIT |

未直接复制任何第三方项目源码；后续如引入开源组件，需先核对许可证并记录在本文档。
