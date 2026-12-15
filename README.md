# 竞智通 CompetiMind

> 让竞赛选择更精准，让项目规划更高效，让每一次努力都有迹可循。

面向大学生的 AI 竞赛服务平台，解决竞赛信息分散、选赛困难、备赛规划不清晰、竞赛过程难以管理等问题。

当前进度：**第一阶段（基础架构 + 设计系统 + 首页）已完成**，六大模块页面为规划骨架，业务数据与 AI 能力在后续阶段接入。

## 技术栈

| 层次 | 选型 |
| --- | --- |
| 前端 | React 19 + TypeScript + Vite 8 |
| UI | Tailwind CSS 4 + 自建设计令牌（蓝紫主色），图标使用 lucide-react（ISC 许可证） |
| 路由 | react-router-dom 7 |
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
├── tsconfig*.json             # TypeScript 配置（严格模式）
├── public/favicon.svg         # 品牌图标
├── docs/DEVLOG.md             # 开发记录（设计协作记录素材）
└── src/
    ├── main.tsx               # 应用挂载
    ├── App.tsx                # 路由表 + 滚动管理
    ├── index.css              # Tailwind 入口 + 设计令牌（品牌色、渐变、字体）
    ├── types/                 # 全局类型定义
    ├── config/site.ts         # 站点常量：品牌、导航、路线图
    ├── data/                  # 数据层：竞赛目录、六大模块、FAQ
    ├── lib/                   # 通用工具
    ├── components/
    │   ├── ui/                # 通用 UI 原子组件
    │   ├── layout/            # 导航栏、侧边栏、页脚、两种布局
    │   └── home/              # 首页各区块
    └── pages/                 # 页面：首页、工作台概览、模块骨架页、404
```

## 页面与路由

| 路由 | 说明 | 状态 |
| --- | --- | --- |
| `/` | 首页：主张、六大模块、竞赛目录、流程、数据来源、路线图、FAQ | 第一阶段已完成 |
| `/app` | 工作台概览 | 骨架 |
| `/app/recommend` | 智能竞赛推荐 | 骨架，第二阶段实现 |
| `/app/planning` | AI 竞赛规划 | 骨架，第二阶段实现 |
| `/app/calendar` | 竞赛日历 | 骨架，第二阶段实现 |
| `/app/profile` | 个人竞赛档案 | 骨架，第二阶段实现 |
| `/app/assistant` | AI 备赛助手 | 骨架，第二阶段实现 |
| `/app/projects` | 竞赛项目管理 | 骨架，第二阶段实现 |

## 数据真实性约定

- 收录范围以中国高等教育学会《2023 全国普通高校大学生竞赛分析报告》发布的 84 项竞赛目录为基准；
- 分类字段沿用目录整理口径，官网链接逐条实测可访问（实测日期见 `src/data/competitions.ts`）；
- 报名/比赛时间、难度、能力要求、获奖数据等字段在核实主办方官方公告前不展示、不推测。

## 开发记录

见 [docs/DEVLOG.md](./docs/DEVLOG.md)，包含环境、决策、验证结果与下一阶段计划。

## 第三方组件与许可证

| 组件 | 用途 | 许可证 |
| --- | --- | --- |
| react / react-dom | 视图层 | MIT |
| react-router-dom | 路由 | MIT |
| tailwindcss | 样式 | MIT |
| lucide-react | 图标 | ISC |
| vite / @vitejs/plugin-react | 构建 | MIT |

未直接复制任何第三方项目源码；后续如引入开源组件，需先核对许可证并记录在本文档。
