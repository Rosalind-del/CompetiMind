# 竞智通 CompetiMind

> 让竞赛选择更精准，让项目规划更高效，让每一次努力都有迹可循。

面向大学生的 AI 竞赛服务平台，解决竞赛信息分散、选赛困难、备赛规划不清晰、竞赛过程难以管理等问题。

当前进度：**v1.0 正式版 · 第五阶段完成（成品化打磨 / 性能优化 / 部署预备）**
- 第一阶段（基础架构 + 设计系统 + 首页）：已完成
- 模块 2.1（84 项竞赛目录 + 工作台概览 + 智能竞赛推荐）：已完成
- 模块 2.2（AI 竞赛规划 + 竞赛日历）：已完成
- 模块 2.3（AI 备赛助手 · 多智能体协作工作台）：已完成
- 模块 2.4（个人竞赛档案 + 竞赛项目管理）：已完成
- 第三阶段（FastAPI + SQLite 后端 + PDF/Word 文档解析）：已完成
- 第四阶段（接入 DeepSeek / OpenAI 兼容大模型 + 防幻觉校验 + 规则引擎自动降级）：已完成
- 第五阶段（全站文案成品化 + 一键演示数据 + 路由懒加载分包 + AI 接口限流 + 部署预备）：已完成

## 技术栈

| 层次 | 选型 |
| --- | --- |
| 前端 | React 19 + TypeScript + Vite 8 |
| UI | Tailwind CSS 4 + 自建设计令牌（蓝紫主色）；按 shadcn/ui 组件结构落地 Button / Badge / Dialog；图标 lucide-react |
| 路由 | react-router-dom 7 |
| 本地持久化 | localStorage（本地缓存 + 离线兜底） |
| 后端 | Python 3.13 + FastAPI + Uvicorn（第三阶段） |
| 数据库 | SQLite（第三阶段，`backend/data/competimind.db`） |
| 文档解析 | pypdf（PDF）+ python-docx（Word），均为纯 Python 轮子 |
| AI | DeepSeek / OpenAI 兼容 `/chat/completions`（第四阶段，httpx 调用）+ 本地规则引擎保底 |
| 性能 | 路由级代码拆分（第五阶段，React.lazy + Suspense） |

## 快速开始

环境要求：Node.js ≥ 20（开发环境实测 v22.23.4）、npm ≥ 10、Python ≥ 3.13。

```bash
# 1. 进入项目目录
cd Desktop/CompetiMind

# 2. 安装前端依赖
npm install

# 3. 启动前端开发服务器
npm run dev
# 浏览器访问 http://localhost:5173
```

后端（第三阶段新增，首次需创建虚拟环境并安装依赖）：

```bash
# 1. 进入后端目录并创建虚拟环境
cd backend
python -m venv .venv
.venv/Scripts/python.exe -m pip install -i https://mirrors.cloud.tencent.com/pypi/simple -r requirements.txt   # Windows
# .venv/bin/python -m pip install -r requirements.txt         # macOS / Linux

# 2. （第四阶段，可选）配置大模型密钥
#    复制 backend/.env.example 为 backend/.env，填写 LLM_API_KEY 后重启后端
#    不配置也能完整演示：智能体自动降级为本地规则引擎

# 3. 启动后端（http://127.0.0.1:8000，接口文档见 /docs）
.venv/Scripts/python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Windows 一键启动（第四阶段新增）：双击项目根目录的 `start-app.bat`，同时拉起后端 8000 与前端 5173。

- 前端开发服务器已配置代理：`/api` 自动转发到 `http://127.0.0.1:8000`。
- **后端未启动时前端不会报错**：自动降级为纯浏览器 localStorage 模式，工作台顶栏与侧边栏底部显示「本地离线模式」；后端在线时显示「SQLite · DeepSeek 就绪」（已配置密钥）或「SQLite · 规则保底模式」（未配置密钥）。
- **大模型不可用时不会崩溃**：未配置密钥、超时或接口异常时，四个智能体自动无缝降级回本地规则引擎，并在结果卡片上给出温和提示。
- 首次连接后端时，若 SQLite 为空而浏览器已有数据，会自动把本地数据迁移写入 SQLite，不丢失已有演示数据。
- 单端口运行（为第六阶段部署铺路）：执行 `npm run build` 生成 `dist/` 后，后端会同时托管前端静态资源并做 SPA 路由回退，直接访问 `http://127.0.0.1:8000/` 即可。

单端口生产运行（第五阶段新增，适配云平台）：

```bash
# 1. 构建前端产物（生成 dist/）
npm run build

# 2. 启动后端并托管整站（监听 0.0.0.0，端口可用环境变量 PORT 覆盖，默认 8000）
cd backend
.venv/Scripts/python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000
# 或：.venv/Scripts/python.exe main.py            # 自动读取 PORT 环境变量
```

访问 `http://127.0.0.1:8000/`（首页）、`http://127.0.0.1:8000/app`（工作台）、`http://127.0.0.1:8000/api/health`（健康检查）均返回 200。

```bash
# 类型检查 + 生产构建
npm run build

# 代码检查
npm run lint
```

## 云端部署（Render / Docker）（第六阶段）

项目根目录提供多阶段 `Dockerfile`，单镜像、单端口跑完整站点：

- 第一阶段 `node:22-alpine`：`npm ci` → `npm run build` 生成前端 `dist/`；
- 第二阶段 `python:3.12-slim`：安装 `backend/requirements.txt`，后端代码置于 `/app/backend`、前端产物置于 `/app/dist`（与 `DIST_DIR = ROOT_DIR / "dist"` 一致）；
- 容器启动后执行 `python main.py`，读取环境变量 `PORT`（默认 8000）、监听 `0.0.0.0`，由 FastAPI 同时托管 API 与前端（含 SPA 回退）。

`.dockerignore` 已排除 `backend/.env`、`.venv`、`data/*.db`、`node_modules`、`dist` 与 `.git`，**镜像内不含任何密钥**；密钥一律通过环境变量注入（`llm.py` 使用 `load_dotenv(..., override=False)`，系统环境变量优先）。

### Render 部署步骤

1. 新建 **Web Service**，连接本仓库；Runtime 选择 **Docker**，Branch 选主分支，其余构建命令留空（由 Dockerfile 接管）。
2. Health Check Path 填 `/api/health`；`PORT` 由 Render 自动注入，无需手动配置。
3. 在 Environment 中添加可选变量：`LLM_API_KEY`、`LLM_BASE_URL`、`LLM_MODEL`、`LLM_TIMEOUT_SECONDS`、`AI_RATE_LIMIT_PER_MIN`。不配也能完整演示（自动降级本地规则引擎）。
4. 部署完成后访问服务地址：`/` 首页、`/app` 工作台、`/docs` 接口文档。

> 注意：默认容器文件系统是临时的，SQLite 数据（`backend/data/competimind.db`）会在重启/重新部署后丢失；需要持久化请在 Render 挂载 Persistent Disk，或改用外部数据库。

### 本地用 Docker 验证

```bash
docker build -t competimind .
docker run --rm -p 8000:8000 \
  -e LLM_API_KEY=你的密钥 \
  competimind
# 浏览器访问 http://127.0.0.1:8000/ 与 /api/health
```

推送 GitHub 前可用 `git ls-files` 复核敏感文件未被跟踪（详见 `docs/DEVLOG.md` 第六阶段记录）。

## 后端接口（第三 / 四阶段）

| 方法与路径 | 说明 |
| --- | --- |
| `GET /api/health` | 后端状态、SQLite 就绪状态、PDF/Word 解析支持状态、`llmConfigured`、`llmModel`、`llmBaseUrlHost`（仅域名） |
| `GET /api/workspace` | 一次汇总拉取全部模块数据 |
| `GET /api/workspace/{section}` | 读取单个模块数据（profile / plan / planning / calendar / assistant / archives / projects） |
| `PUT /api/workspace/{section}` | 整体保存单个模块数据（事务内整段替换，记录 `updated_at`） |
| `POST /api/documents/extract` | 上传 `.pdf` / `.docx` / `.txt` / `.md`，返回提取后的纯文本、字符数、页数/段落数与文件类型（单文件 ≤ 10MB） |
| `POST /api/ai/parse-notice` | 智能体 1 · 文档解析：8 个核心字段 + 段落编号 + 原文逐字摘录（后端二次防幻觉校验） |
| `POST /api/ai/check-compliance` | 智能体 2 · 作品评估：逐项 pass / partial / missing + 原文依据、命中片段与修改建议 |
| `POST /api/ai/advisor` | 智能体 3 · 备赛顾问：结合画像 / 计划 / 通知上下文回答自由提问，返回分点建议与参考依据 |
| `POST /api/ai/generate-plan` | 智能体 4 · 项目规划：四阶段个性化任务清单与建议截止日期（严格基于用户目标日期推算） |

大模型接口约定：成功返回 `{"ok": true, "generator": "llm", ...}`；未配置密钥 / 超时 / 接口异常 / 输出不合法时返回 HTTP 503 与 `{"ok": false, "error": {"code", "message"}}`，前端据此自动降级。任何情况下都不会返回或记录 `LLM_API_KEY`。

AI 防刷（第五阶段）：4 个 `/api/ai/*` 接口按客户端 IP 做内存滑动窗口限流，每分钟上限由环境变量 `AI_RATE_LIMIT_PER_MIN` 配置（默认 20，设为 0 表示不限流）；超限返回 HTTP 429 与 `{"ok": false, "error": {"code": "rate_limited", "message": "..."}}`，前端同样自动平滑降级到规则引擎，不报错。

完整接口文档与在线调试：http://127.0.0.1:8000/docs

## 目录结构

```
CompetiMind/
├── index.html                 # 页面入口与 SEO 信息
├── vite.config.ts             # Vite + Tailwind 插件、@ 路径别名、/api 开发代理
├── components.json            # shadcn/ui 组件配置
├── tsconfig*.json             # TypeScript 配置（严格模式）
├── public/favicon.svg         # 品牌图标
├── docs/DEVLOG.md             # 开发记录（设计协作记录素材）
├── start-app.bat              # 第四阶段：Windows 一键启动（后端 8000 + 前端 5173）
├── backend/                   # 第三阶段：FastAPI + SQLite 后端
│   ├── main.py                # 接口定义、文档解析、大模型接口、生产静态托管与 SPA 回退
│   ├── llm.py                 # 第四阶段：大模型引擎（httpx /chat/completions + 防幻觉校验）
│   ├── db.py                  # SQLite 建表与各模块读写（backend/data/competimind.db）
│   ├── requirements.txt       # 后端依赖（纯 Python 轮子）
│   ├── .env.example           # 第四阶段：大模型配置模板（复制为 .env 后填写密钥）
│   └── .venv/                 # 虚拟环境（已加入 .gitignore，不提交）
└── src/
    ├── main.tsx               # 应用挂载
    ├── App.tsx                # 路由表 + 滚动管理 + 路由级懒加载（第五阶段）
    ├── index.css              # Tailwind 入口 + 设计令牌（品牌色、渐变、字体）
    ├── types/                 # 全局类型定义
    ├── config/site.ts         # 站点常量：品牌、导航、路线图
    ├── data/                  # 数据层：竞赛目录(84)、选项与映射、六大模块、FAQ
    ├── lib/                   # 推荐引擎、规划引擎、日历工具、日期工具、本地存储、智能体接口、解析/合规/顾问规则引擎、档案与项目规则、演示数据加载（demoData）
    ├── hooks/                 # 持久化状态、备赛计划、规划与日历数据层、备赛助手数据层、档案与项目数据层、拖拽上传 hook
    ├── components/
    │   ├── ui/                # 通用原语：Button、Badge、Dialog、SectionHeading
    │   ├── layout/            # 导航栏、侧边栏（桌面端固定）、页脚、两种布局
    │   ├── home/              # 首页各区块
    │   ├── recommend/         # 智能竞赛推荐：画像表单、结果卡片、详情弹窗、计划面板
    │   ├── planning/          # AI 竞赛规划：目录选择、参数表单、四阶段任务面板
    │   ├── calendar/          # 竞赛日历：月历网格、节点编辑弹窗
    │   ├── assistant/         # AI 备赛助手：执行轨迹、原文溯源、三个智能体面板、任务导入
    │   ├── profile/           # 个人竞赛档案：可视化、记录编辑、记录列表、归档导入
    │   └── projects/          # 竞赛项目管理：项目编辑、成员、任务看板、材料清单、阶段成果
    └── pages/                 # 首页、工作台概览、推荐页、规划页、日历页、备赛助手、档案页、项目页、404
```

## 页面与路由

| 路由 | 说明 | 状态 |
| --- | --- | --- |
| `/` | 首页：主张、六大模块、竞赛目录、流程、数据来源、路线图、FAQ | 已完成 |
| `/app` | 工作台概览：目录统计、模块状态、重点赛事分布 | 已完成 |
| `/app/recommend` | 智能竞赛推荐：画像、规则匹配、可解释理由、详情、备赛计划 | 已完成（模块 2.1） |
| `/app/planning` | AI 竞赛规划：四阶段任务清单、进度、同步日历 | 已完成（模块 2.2） |
| `/app/calendar` | 竞赛日历：月历 + 节点清单、自定义节点、导出 .ics | 已完成（模块 2.2） |
| `/app/assistant` | AI 备赛助手：文档解析 / 作品评估 / 备赛顾问三个智能体协作 | 已完成（模块 2.3） |
| `/app/profile` | 个人竞赛档案：成长概览、可视化、参赛记录管理、归档导入、Markdown 导出 | 已完成（模块 2.4） |
| `/app/projects` | 竞赛项目管理：项目切换、成员分工、任务看板、材料清单、阶段成果归档 | 已完成（模块 2.4） |

## 智能竞赛推荐（模块 2.1）

- **画像**：专业名称、专业方向、年级、每周可投入时间、技能标签、兴趣标签；可一键加载**虚构示例画像**（虚构人物，仅用于演示）。
- **匹配度**：规则算法，五个维度加权求和，满分 100 —— 专业方向 30、兴趣方向 25、技能匹配 20、年级适配 10、时间投入 15；每个维度都给出可读理由。
- **深度与基础**：15 项重点赛事使用深度字段（标记"深度匹配"），其余赛事用分类默认技能估算（标记"基础匹配"）。
- **备赛计划**：加入/移除/清空，保存在本机浏览器。

## AI 竞赛规划 + 竞赛日历（模块 2.2）

- **规划**：读取「我的备赛计划」与「学生画像」，按目标完成日期（用户自定义）、每周投入与当前基础，生成四阶段任务清单（前期准备与选题 → 核心方案与实现 → 成果打磨与文档 → 答辩演练与提交检查），支持改状态、改日期、删除、新增，持久化到 localStorage。
- **生成器接口**：`PlanGenerator` 统一签名；第四阶段已实现双引擎——已配置密钥时调用 `/api/ai/generate-plan`（结果标记「大模型生成」），未配置或失败时自动降级规则引擎。
- **日历**：月历 + 近期节点清单双视图联动；节点来源标注为规划同步 / 用户自定义 / 脱敏示例；支持筛选、勾选完成（与规划任务双向同步）、自定义节点增删改与导出 `.ics`。
- **时间口径**：所有日期均为用户自定义或规划建议日期，平台不录入、不推测主办方官方报名或比赛时间。

## AI 备赛助手（模块 2.3）

定位为「多智能体协作工作台」，而非普通 AI 聊天框。三个智能体共享同一份本地数据，并统一通过异步 `AgentProvider` 接口调用：

- **文档解析 Agent**：粘贴通知文本或上传 `.pdf` / `.docx` / `.txt` / `.md`（`.pdf` / `.docx` 由第三阶段后端提取文本并提示页数/字数），也可直接把文件**拖拽**到输入框；可一键加载 2 份脱敏虚构示例通知；分步执行轨迹 + 8 个字段的结构化解析报告，每项结果附原文摘录与段落序号，可在「原文溯源」中高亮定位；通知未提及的字段固定显示「原文未明确提及，请人工核实」。
- **作品评估 Agent**：竞赛要求基准与作品说明书双栏对照（两侧均支持上传 `.pdf` / `.docx` / `.txt` / `.md`），逐项输出合规诊断（符合 / 部分符合 / 缺失 + 完成度进度条），每条含原文依据与修改建议；可一键将缺失/待完善项生成修改任务加入备赛规划。页面标注「本检查为辅助核查工具，不代表官方评审结论」。
- **备赛顾问 Agent**：自动感知学生画像、备赛计划与已解析通知，提供 5 个快捷提问卡片与自由提问，返回结构化分点建议并标注参考依据。
- **双引擎（第四阶段）**：`src/lib/agent.ts` 的 `getAgentProvider()` 返回双引擎实现——后端在线且 `llmConfigured === true` 时优先调用 `/api/ai/*` 真实大模型（结果标记 `generator: 'llm'`）；后端离线、未配置密钥、请求失败或超时时自动无缝降级回本地规则引擎（`generator: 'rule'`），并在结果卡片上给出温和提示，演示永不崩溃。
- **持久化**：解析历史、检查记录、对话记录保存在本机浏览器，并在后端在线时自动同步到 SQLite，支持清空。

## 个人竞赛档案 + 竞赛项目管理（模块 2.4）

### 个人竞赛档案（/app/profile）

- **成长概览**：累计参赛记录数、已结项/已完成数、来自规划页的累计已完成任务数、沉淀能力标签数。
- **轻量化可视化**（纯 Tailwind / SVG，不引入图表库）：参赛类别分布条形图 + 状态构成环形图；个人能力成长标签分布（自动汇总参赛记录能力标签与学生画像技能标签）。
- **参赛记录管理**：时间线 / 卡片列表两种视图，支持新增、编辑、删除与按状态筛选；可从 84 项竞赛目录快速选择赛事，填写项目名称、担任角色、状态（备赛中 / 已提交 / 已结项）、个人负责内容、能力标签、阶段成果、复盘总结与可选结果备注。
- **一键归档导入**：从「我的备赛计划」与「竞赛项目管理」导入，按 `sourceKey` 去重，重复导入不会产生重复记录。
- **脱敏合规**：提供「一键加载脱敏虚构示例档案」（虚构人物「林小智」的 3 条虚构记录），页面与每条示例均标注「脱敏虚构示例数据，严禁使用真实师生信息」。
- **导出**：纯前端生成并下载个人成长档案 Markdown（`.md`）。

### 竞赛项目管理（/app/projects）

- **项目切换与创建**：新建项目可关联 84 项目录赛事或直接从「我的备赛计划」导入；支持多项目切换、编辑简介/当前阶段、删除项目；空列表提供引导与「一键加载脱敏虚构示例项目」（2 个虚构项目，成员一律使用代称）。
- **成员与分工**：成员代称、角色、主要职责、负责模块，支持增删改；成员仅记录代称，不收集真实师生信息。
- **项目任务看板**：待开始 / 进行中 / 已完成三列，支持一键流转状态、指派成员、新增/删除任务，以及「从 AI 竞赛规划同步任务」（按规划任务 id 去重）。
- **文档与材料清单**：需求说明、技术方案、作品说明书、演示地址、协作记录等材料，支持切换状态（未开始 / 撰写中 / 已定稿）与填写链接、备注。
- **阶段成果与归档**：记录里程碑成果与复盘要点，提供「一键归档到个人竞赛档案」（按项目去重，自动联动 /app/profile）。

## 一键演示数据与性能优化（第五阶段）

### 一键加载 / 清空脱敏演示数据

工作台概览页（`/app`）欢迎卡片提供两个入口：

- **一键加载全套脱敏演示数据**：一次性填充六大模块的完整虚构演示数据——虚构学生「林小智」画像、备赛计划、两项竞赛的四阶段规划任务、日历节点、1 份已解析示例通知、1 份作品合规检查报告、1 轮备赛顾问问答、3 条个人竞赛档案记录与 2 个示例竞赛项目；写入后自动同步到 SQLite（后端在线时）并给出友好反馈提示。
- **清空工作台数据**：带二次确认（点击后出现「确认清空全部工作台数据」与「取消」），一键恢复干净状态，方便同学试用后或自己重新录入。

页面明确标注：**全部为脱敏虚构演示数据，严禁使用真实师生信息**。加载逻辑集中在 `src/lib/demoData.ts`，固定使用本地规则引擎生成，保证演示数据可复现且不触发大模型调用；重复点击不会产生重复记录（按 id / sourceKey 去重，且不覆盖用户自己生成的规划）。

### 路由级代码拆分

`src/App.tsx` 使用 `React.lazy + Suspense` 对工作台 7 个页面（概览、推荐、规划、日历、备赛助手、档案、项目）做路由级拆分，加载时侧边栏与顶栏保持可见，仅内容区展示轻量骨架占位。构建产物由单个大包拆为「首屏主包 + 按需页面包」，不再出现超大单文件警告。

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
| fastapi / uvicorn | 后端框架与 ASGI 服务器 | MIT / BSD-3-Clause |
| pydantic | 数据校验 | MIT |
| python-multipart | 文件上传解析 | Apache-2.0 |
| pypdf | PDF 文本提取 | BSD-3-Clause |
| python-docx | Word 文本提取 | MIT |
| httpx | 第四阶段：调用 OpenAI 兼容大模型接口 | BSD-3-Clause |
| python-dotenv | 第四阶段：加载 `backend/.env` 配置 | BSD-3-Clause |

未直接复制任何第三方项目源码；后续如引入开源组件，需先核对许可证并记录在本文档。
