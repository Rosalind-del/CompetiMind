# 开发记录（DEVLOG）

本文件用于沉淀每个阶段的决策、过程与验证结果，作为比赛材料中"设计协作记录"的原始素材。
记录原则：只写事实与依据，不写未验证的结论。

---

## 2026-12-14 · 第一阶段：基础架构、设计系统与首页

### 1. 环境检查

| 项目 | 实测结果 |
| --- | --- |
| Node.js | v22.23.4 |
| npm | 10.9.9 |
| Python | 3.13.14（第三阶段 FastAPI 使用） |
| Git | 2.55.0.windows.3 |
| 操作系统 | Windows（bash shell） |

结论：环境满足前端开发要求，无需额外安装。

### 2. 项目创建

- 位置：`C:\Users\LIN\Desktop\CompetiMind`（按要求在桌面创建）
- 脚手架：`npm create vite@latest . -- --template react-ts`（create-vite v9.4.1）
- 生成版本：React 19.3、TypeScript 7.0、Vite 8.4
- 清理：删除脚手架自带的示例资源（`App.css`、`assets/*`、`public/icons.svg`），替换默认 favicon 为品牌图标

### 3. 技术决策

| 决策 | 选择 | 理由 |
| --- | --- | --- |
| 样式方案 | Tailwind CSS 4 + `@tailwindcss/vite` | 与 Vite 8 集成最简，无需 PostCSS 配置；设计令牌通过 `@theme` 集中定义 |
| UI 组件库 | 第一阶段不引入 | 首页以展示为主，自建组件更轻；后续若引入需先核对许可证 |
| 图标 | lucide-react（ISC） | 体积小、风格统一，许可证宽松 |
| 路由 | react-router-dom 7 | 六大模块天然是多路由结构，提前搭好可避免第二阶段重构 |
| 布局 | 公共布局（导航栏+页脚）+ 工作台布局（侧边栏+顶栏） | 首页是对外展示页，工作台是功能区，两者视觉诉求不同 |
| 状态管理 | 暂不引入 | 第一阶段只有本地交互状态，`useState` 足够 |
| 路径别名 | `@/*` → `src/*` | 深层目录引用更清晰 |

### 4. 数据来源核实（重点）

要求：使用真实可靠的数据来源，不得编造竞赛信息。

核实过程：

1. 检索"中国高等教育学会 全国普通高校大学生竞赛分析报告 竞赛目录"，确认权威口径为
   《2023 全国普通高校大学生竞赛分析报告》发布的 **84 项**竞赛目录（2024-03-22 发布）；
2. 抓取昆明学院教务处依据该目录整理的《2025 年全国大学生学科竞赛 A 类竞赛目录清单（按月份整理）》
   （https://jwc.kmu.edu.cn/info/1020/2683.htm），获得每项赛事的**分类**与**官网链接**；
3. 对候选官网链接逐条 `curl` 实测（2026-12-14），**剔除不可访问的链接**
   （睿抗 RAICOM、全国大学生机器人大赛、RoboCup 中国赛、机械创新设计大赛等站点无响应或返回异常）；
4. 最终收录 **37 项**，覆盖 10 个分类（综合类、计算机类、电子信息类、机器人类、理学类、其他工学类、经管类、艺术类、语言类、医学类）。

字段口径（写入 `src/data/competitions.ts` 顶部注释）：

- 收录：名称、分类、官网、目录序号 —— 均可追溯来源；
- **不收录**：报名时间、比赛时间、难度、能力要求、获奖数据 —— 每年由主办方发布或属主观评估，
  本阶段不做推测，第二/三阶段依据官方公告录入并附来源与更新时间；
- 高校整理的"报名月份"仅作参考，未采纳进数据结构。

### 5. 完成内容

- 工程结构：`types / config / data / lib / components(ui|layout|home) / pages` 分层
- 设计系统：蓝紫主色（brand 50–950）、品牌渐变、首屏网格背景、字体栈、统一焦点环
- 公共布局：响应式导航栏（移动端折叠菜单）、页脚
- 工作台布局：可折叠侧边栏、移动端抽屉、顶栏、模块骨架页、概览页、404
- 首页区块：首屏、六大模块切换、竞赛目录检索（关键词 + 分类）、使用流程、数据来源声明、路线图、FAQ 手风琴、行动区
- 文档：README、DEVLOG

### 6. 验证记录

| 验证项 | 结果 |
| --- | --- |
| `npm run lint`（oxlint） | 0 warnings / 0 errors |
| `npm run build`（tsc -b + vite build） | 通过，产物 CSS 31.8 kB、JS 317.6 kB（gzip 98.7 kB） |
| 开发服务器 | `http://127.0.0.1:5173/` 返回 200 |
| 页面截图 | 桌面 1440、窄屏 500、移动端视口均渲染正常 |
| 交互自动化测试（临时脚本，测试后删除） | 11 项全部通过，页面/控制台错误 0 |

交互测试覆盖：桌面与移动端无横向溢出、模块 Tab 切换、关键词检索（"数学建模"→ 1 项）、
分类筛选（"理学类"→ 5 项）、FAQ 展开、侧边栏导航、移动端菜单展开、移动端抽屉导航、404 路由。

### 7. 遇到的问题与处理

| 问题 | 处理 |
| --- | --- |
| TypeScript 7 报错 `TS5102: Option 'baseUrl' has been removed` | 移除 `baseUrl`，`paths` 改为相对 tsconfig 解析 |
| `医学类` 未加入分类联合类型导致类型错误 | 补全 `CompetitionCategory` |
| oxlint 提示 `set-state-in-effect` | 路由变化时关闭菜单改由点击事件处理，移除多余 effect |
| oxlint 提示 `purity`（渲染中调用 `new Date()`） | 年份提升为模块级常量 |
| 移动端模块标签横向滚动撑宽页面 | 网格子项补 `min-w-0` |
| 无头浏览器 390px 截图右侧被裁切 | 判定为 Windows Chrome 最小窗口宽度所致，改用 500px 与自动化视口检测确认布局正常 |

### 8. 本阶段未做（明确边界）

- 未实现六大模块的业务交互与数据；
- 未做登录、账号体系、后端与数据库；
- 未接入任何 AI 能力；
- 未初始化 Git 仓库（待确认是否需要）。

### 9. 下一阶段（第二阶段）计划

1. 补全 84 项竞赛目录，并按官方公告录入时间节点，建立来源链接与更新日期字段；
2. 实现六大模块页面与前端交互：
   - 竞赛推荐：多维筛选（专业/年级/兴趣）+ 详情页
   - 竞赛规划：个人情况表单 + 规划结果展示（先规则版，AI 第四阶段接入）
   - 竞赛日历：月历视图 + 节点列表
   - 个人档案：参赛记录与成果录入
   - 备赛助手：任务清单与资料整理
   - 项目管理：项目、成员、任务、文档
3. 抽取通用组件（按钮、卡片、弹窗、表单、表格），统一交互规范；
4. 每完成一个模块即做一次构建 + 交互验证，并追加本记录。

### 10. 待确认事项

- 是否需要初始化 Git 仓库并按阶段提交（便于展示协作记录）；
- 第二阶段的时间节点数据是否优先覆盖某几类竞赛；
- 是否需要在本阶段就引入 UI 组件库（如 shadcn/ui，MIT 许可）。

> 以上三项已在 2026-12-15 得到确认，见下一节。

---

## 2026-12-15 · 第一阶段收尾 + 模块 2.1（84 项目录 / 工作台概览 / 智能竞赛推荐）

### 1. 确认的决策

| 事项 | 决定 |
| --- | --- |
| Git | 初始化仓库，第一阶段基线已提交（`e3c9dc8`），后续每个模块一次提交 |
| 竞赛目录 | 84 项基础全覆盖 + 15 项重点深度补强；无法访问的官网保留条目并标记状态 |
| UI 组件库 | 引入 shadcn/ui（MIT），按需使用，保持蓝紫风格 |

### 2. 第一阶段收尾优化

- **清理依赖**：移除 `package.json` 中的 `puppeteer-core`（第一阶段验证时误装进项目依赖）。后续验证工具统一安装在项目之外的临时目录，用完即删。
- **首页目录折叠**：默认展示前 9 项，搜索或按分类筛选时直接展示全部匹配结果；无筛选时提供「展开全部 84 项 / 收起」按钮。

### 3. 84 项目录补全

- 数据文件：`src/data/competitions.ts`，序号 1–84 连续完整，字段为 `catalogIndex / name / category / disciplines / officialSite / linkStatus / linkNote / featured`。
- 分类：沿用目录整理口径，共 12 类（新增农学类、职业技能类）。
- 官网链接实测（2026-12-15，curl 跟随重定向）：
  - **已核验 75 项**；
  - **待核验 9 项**：7 项本机网络环境下无法连接（机械创新设计大赛、全国大学生机器人大赛、米兰设计周、RoboCup 中国赛、睿抗 RAICOM、大唐杯、全国大学生工业设计大赛），2 项目录整理来源未提供链接（税收风险管控案例大赛、数智化企业经营沙盘大赛）。
  - 待核验条目**保留在目录中**，页面展示"收录自高教学会目录，官网链接待核验"，不提供可点击链接，不替换为其他链接。
  - 说明：这 7 个域名在本机解析到保留地址段，连接失败可能与网络环境有关，故标记为"待核验"而非"已失效"。
- 名称差异：第 84 项采用官网链接汇总中的"码蹄杯全国职业院校程序设计大赛"，并在 `linkNote` 中注明目录整理来源另有"蓝桥杯全国职业院校程序设计大赛"的写法。
- 学科标签（`disciplines`）：平台依据赛事名称与目录分类归纳，共 18 个方向，页面标注"仅供参考"。

### 4. 15 项重点赛事深度补强

覆盖五大类：数学建模 2、人工智能与计算机 4、大数据与数据分析 2、创新创业 4、综合学科 3。

补充字段：适合年级、核心技能标签、常见组队形态、备赛准备要点、建议每周投入区间。内容为平台整理的通用建议，页面与数据文件均标注"非官方赛制要求，以官方章程为准"。

### 5. 工作台概览

- 目录统计卡片：目录 84/84、官网已核验 75、待核验 9、重点赛事 15、我的备赛计划数量。
- 六大模块卡片带状态徽标（已实现 / 第二阶段实现），侧边栏对已实现模块显示绿点。
- 重点赛事分组分布、数据真实性约定。

### 6. 智能竞赛推荐（模块 2.1）

- **学生画像**：专业名称、专业方向、年级、每周可投入时间、技能标签、兴趣标签；支持「加载虚构示例画像」（虚构人物林小智，页面标注"虚构示例"）与「清空」；本地持久化。
- **规则引擎**（`src/lib/recommend.ts`）：五个维度加权求和，满分 100 —— 专业方向 30、兴趣方向 25、技能匹配 20、年级适配 10、时间投入 15；每项都返回可读理由，页面逐条展示。重点赛事用深度字段（标记"深度匹配"），其余用分类默认技能估算（标记"基础匹配"）。不使用任何未核实字段。
- **检索与筛选**：关键词（名称/分类/学科）、分类下拉、只看重点赛事、排序（匹配度/目录序号）、分页加载（每页 12 条）、"匹配度怎么算"说明面板。
- **详情弹窗**：目录信息、链接核验状态、学科标签、重点赛事深度字段、匹配度明细。
- **我的备赛计划**：加入/移除/清空，localStorage 持久化，模块 2.2 将基于此展开。
- **UI 原语**：按 shadcn/ui 组件结构落地 Button、Badge、Dialog（依赖 radix-ui、cva、clsx、tailwind-merge），样式映射到现有 brand 令牌；未执行 shadcn CLI，避免覆盖已验收的设计令牌。`components.json` 已按规范添加，便于后续按需扩展。

### 7. 验证记录

| 验证项 | 结果 |
| --- | --- |
| `npm run lint` | 0 warnings / 0 errors |
| `npm run build` | 通过（CSS 37.6 kB，JS 448.2 kB / gzip 138.8 kB） |
| 交互自动化测试（临时脚本，项目外安装，测试后删除） | 22 项全部通过，页面/控制台错误 0 |

测试覆盖：首页默认 9 项 / 展开 84 项 / 收起 9 项、首页搜索、待核验标注、概览统计、推荐页默认 12 条、示例画像加载、匹配度与理由、详情弹窗、Esc 关闭、加入备赛计划、刷新后画像与计划持久化、只看重点赛事 15 项、分类筛选、待核验条目不提供链接、移动端无横向溢出。

### 8. 本次未做（边界）

- 未实现模块 2.2–2.4（规划、日历、备赛助手、档案、项目管理）；
- 未接入后端与数据库，未接入大模型；
- 未录入报名/比赛时间、难度、获奖数据。

### 9. 下一步：模块 2.2（AI 竞赛规划 + 竞赛日历）

1. 基于"我的备赛计划"中的竞赛生成分阶段可勾选任务清单，支持增删改状态；
2. 任务时间节点同步到日历视图；
3. 继续使用 localStorage，第三阶段迁移到 SQLite；
4. 完成后构建 + 交互验证 + 提交 + 追加本记录。

---

## 2026-12-15 · 模块 2.2（AI 竞赛规划 + 竞赛日历）+ 侧边栏固定（用户验收迭代）

### 0. 用户验收迭代改动（体验问题修复）

| 问题 | 处理 |
| --- | --- |
| 桌面端工作台页面向下滚动时，左侧边栏会跟着滚出视口 | `src/components/layout/AppLayout.tsx` 中桌面端 Sidebar 增加 `lg:sticky lg:top-0 lg:h-screen`：侧边栏固定在视口左侧，右侧主内容区滚动时导航始终可见；侧边栏内部菜单区保留 `overflow-y-auto`，可独立滚动。移动端抽屉侧边栏与桌面端折叠（图标模式）逻辑未改动 |

### 1. AI 竞赛规划（/app/planning）

- **数据联动**：自动读取模块 2.1 写入 localStorage 的「我的备赛计划」（`usePlan`）与「学生画像」（`profile`）。
- **空状态引导**：备赛计划为空时提供三条路径——跳转「智能竞赛推荐」、一键加载「脱敏虚构示例备赛计划」（页面标注"虚构演示数据"）、从 84 项目录检索任意竞赛直接规划（`CompetitionPickerDialog`）。
- **规划参数**：目标完成日期（标注"用户自定义，非官方时间"）、每周投入时长（2–30 小时滑杆）、当前基础（零基础 / 有基础 / 有参赛经验）。
- **规则引擎**（`src/lib/planning.ts`）：
  - 固定四阶段：前期准备与选题（20%）→ 核心方案与实现（40%）→ 成果打磨与文档（25%）→ 答辩演练与提交检查（15%）；
  - 任务内容由三部分拼装：① 竞赛分类对应的通用实现与文档形态；② 15 项重点赛事的组队形态、备赛要点、核心技能与建议投入区间；③ 学生画像的技能短板、当前基础与每周投入；
  - 建议截止日期从用户目标日期倒推，按阶段权重切分时间窗后均匀分配；
  - **不录入、不推测任何主办方官方报名或比赛时间**；每条任务都写明依据，重点赛事内容标注"仅供参考，以官方章程为准"。
- **第四阶段接口预留**：`PlanGenerator` 统一函数签名 + `generateStagePlan(input, generator)` 入口，默认实现为规则引擎；后续接入大模型只需实现同一接口，页面与存储层无需改动。
- **任务管理**：整体进度条 + 四阶段完成率；每条任务支持切换状态（待开始 / 进行中 / 已完成）、改日期、删除；每个阶段可手动新增任务；全部持久化到 localStorage。
- **一键同步节点到竞赛日历**：按 `linkedTaskId` 去重，重复同步只更新不新增；重新生成规划时自动清理失效的旧节点。

### 2. 竞赛日历（/app/calendar）

- **双视图联动**：月历视图（周一起始，6×7 网格，日期格展示当日节点徽标）+ 右侧「选中日期详情」与「近期节点清单」（按时间排序并显示距离天数）；支持上月 / 下月 / 回到今天。
- **节点来源**：规划同步（`plan`）、用户自定义（`user`）、脱敏示例（`sample`），每条节点都标明来源徽标；节点类型为报名提醒 / 材料提交 / 阶段任务 / 模拟答辩。
- **自定义节点**：支持新增 / 编辑 / 删除（仅用户自定义节点可编辑删除，规划同步节点在规划页调整）。
- **筛选与同步**：按竞赛名称、节点类型筛选，可隐藏已完成；侧栏直接勾选完成状态，与规划页任务状态**双向同步**（勾选节点会回写任务状态，改任务状态也会更新节点）。
- **导出 .ics**：纯前端生成标准 iCalendar（RFC 5545）文件，全天事件（`VALUE=DATE`）、CRLF 换行、75 字节折行、文本转义，描述中注明"日期为用户自定义或规划建议日期，非主办方官方时间"。

### 3. 工作台联动

- 概览页新增实时统计：规划任务完成进度（已完成/总数与完成率）、近期日历节点数（未来 30 天内未完成），并把「AI 竞赛规划」「竞赛日历」标记为已实现。
- 侧边栏对已实现模块显示绿点，底部阶段说明同步更新。

### 4. 新增/修改文件

| 文件 | 说明 |
| --- | --- |
| `src/lib/date.ts` | 本地日期工具（ISO 字符串运算，避免时区偏移） |
| `src/lib/planning.ts` | 四阶段规划规则引擎、生成器统一接口、进度计算 |
| `src/lib/calendar.ts` | 节点类型/来源映射、排序、.ics 生成与下载 |
| `src/data/samplePlan.ts` | 脱敏虚构示例备赛计划参数 |
| `src/hooks/usePlanning.ts` | 规划 + 日历数据层，含双向同步与防重复同步 |
| `src/components/planning/*` | 目录选择弹窗、规划参数表单、四阶段任务面板 |
| `src/components/calendar/*` | 月历网格、节点新增/编辑弹窗 |
| `src/pages/app/PlanningPage.tsx`、`CalendarPage.tsx` | 模块 2.2 两个页面 |
| `src/types/index.ts`、`src/lib/storage.ts` | 新增规划/日历类型与 localStorage 键 |
| `src/App.tsx`、`src/data/modules.ts`、`src/components/layout/AppLayout.tsx`、`Sidebar.tsx`、`src/pages/app/AppOverviewPage.tsx` | 路由、模块状态、侧边栏固定、概览统计 |

### 5. 验证记录

| 验证项 | 结果 |
| --- | --- |
| `npm run lint`（oxlint） | 0 warnings / 0 errors（52 个文件） |
| `npm run build`（tsc -b + vite build） | 通过，产物 CSS 39.43 kB、JS 503.04 kB（gzip 152.64 kB） |
| 开发服务器 | `http://localhost:5173/` 正常启动并可访问 |

说明：按本轮要求，验证阶段只执行 lint 与 build，未额外安装 puppeteer 或编写无头浏览器自动化测试脚本；页面交互待用户验收。

### 6. 本次未做（边界）

- 未实现模块 2.3（AI 备赛助手）与 2.4（个人竞赛档案、竞赛项目管理）；
- 未接入后端与数据库，未接入大模型（规划生成器接口已预留）；
- 未录入报名/比赛时间、难度、获奖数据；日历中的所有日期均为用户自定义或规划建议日期。

### 7. 下一步：模块 2.3（AI 备赛助手）

1. 基于已生成的分阶段规划，提供竞赛准备建议与学习规划；
2. 备赛任务整理与资料归档辅助；
3. 继续沿用规则引擎 + 预留的大模型接口设计。

---

## 2026-12-15 · 模块 2.3（AI 备赛助手：多智能体协作工作台）

### 0. 设计定位

不做成普通 AI 聊天框，而是「多智能体协作工作台」：顶部三个智能体视图可切换，
共享同一份本地数据（解析历史 / 检查记录 / 对话记录 / 备赛规划），并统一预留异步
`AgentProvider` 接口（`src/lib/agent.ts`）。本阶段默认实现为可解释的本地规则解析引擎，
第四阶段接入真实大模型 API 时只需替换 `getAgentProvider()` 的返回值，页面 UI、组件与存储层无需改动。

### 1. 智能体 1：文档解析 Agent（竞赛通知智能解析）

- **输入**：粘贴通知文本；上传 `.txt` / `.md`（页面说明 `.pdf` / `.docx` 解析将在第三阶段后端接入）；
  一键加载 **2 份风格不同的脱敏虚构示例通知**（正式公文式 / 轻松活动预告式），页面标注「脱敏虚构示例，严禁使用真实师生信息」。
- **执行轨迹**：读取全文 → 提取基础信息 → 识别时间与对象 → 抽取作品与提交要求 → 核验原文出处。
- **结构化报告**：比赛名称、主题方向、参赛对象与组队规则、截止时间、作品形式与要求、提交材料清单、评审关注点、特别注意事项。
- **原文溯源**：每项结果附原文摘录与段落序号，页面「原文溯源」查看器按段落编号展示全文并高亮摘录、聚焦对应段落；通知未提及的字段固定显示「原文未明确提及，请人工核实」，不臆造。
- **解析规则**（`src/lib/noticeParser.ts`）：先按章节标题（一、二、三…）归属，标题未命中时回退到关键词扫描；材料清单按条目拆分；截止时间只抽取原文日期表达，不换算、不推测。
- **闭环联动**：「一键将该通知带入作品合规检查」；「一键将提交材料清单导入到备赛规划」（按任务标题去重）。

### 2. 智能体 2：作品评估 Agent（作品合规性检查）

- **双栏对照输入**：左侧竞赛要求基准（自动带入智能体 1 的解析结果，也可手动粘贴或选用虚构示例通知）；右侧我的作品说明书（粘贴 / 上传 / 加载脱敏虚构作品说明示例，示例刻意保留缺失项以演示检出效果）。
- **合规诊断报告**：顶部统计（符合 / 部分符合 / 缺失 + 完成度进度条）；每条检查项含检查维度、状态徽标、竞赛原文要求依据、作品说明书命中片段与修改建议；通知未提及的维度不纳入检查并如实列出；流程性条款（如「逾期视为自动放弃」）归入未纳入检查项。
- **判定规则**（`src/lib/compliance.ts`）：检查项完全来自通知解析结果，不引入通知之外的要求；按信号词规则库分组判定，规则库未覆盖时退化为关键词重合度比对；截止时间仅在原文均写明年份时做日期先后比对。
- **页面标注**：「本检查为辅助核查工具，不代表官方评审结论」。
- **闭环联动**：「一键将缺失/待完善项生成修改任务，加入备赛规划」。

### 3. 智能体 3：备赛顾问 Agent（上下文问答与资料整理）

- **上下文感知**：展示「学生画像」「我的备赛计划」「当前已解析通知」三个状态徽标（已读取 / 未就绪）。
- **快捷提问**：拆解当前备赛重点、制定首周行动清单、答辩演示结构建议、对比已选竞赛难度与投入、提交材料自查提醒；支持自由输入。
- **结构化回答**：分点建议 + 参考依据标注（画像 / 计划 / 已解析通知 / 平台规则库），本阶段基于规则库生成，第四阶段切换大模型。
- **持久化**：解析历史、检查记录、对话记录均保存到 localStorage，支持清空与单条删除。

### 4. 工作台联动

- 路由与侧边栏：`/app/assistant` 接入 `AssistantPage`，模块标记为「已实现」，侧边栏绿点与底部阶段说明同步更新。
- 工作台概览：新增「已解析通知」「合规检查记录」统计卡片与「AI 备赛助手 · 多智能体协作」快捷入口区。
- 规划任务来源新增 `assistant`（备赛助手导入），规划页任务面板同步显示来源徽标。

### 5. 新增/修改文件

| 文件 | 说明 |
| --- | --- |
| `src/lib/agent.ts` | AgentProvider 统一异步接口 + 本地规则实现 + 三段执行轨迹 |
| `src/lib/noticeParser.ts` | 通知解析规则引擎（章节归属、关键词扫描、原文溯源） |
| `src/lib/compliance.ts` | 合规检查规则引擎（信号词规则库、兜底比对、汇总） |
| `src/lib/advisor.ts` | 备赛顾问规则引擎（上下文感知、意图路由、分点建议与依据） |
| `src/lib/fileText.ts` | 本地 `.txt` / `.md` 读取与格式校验 |
| `src/data/sampleNotices.ts` | 2 份脱敏虚构示例通知 + 1 份脱敏虚构作品说明书 |
| `src/hooks/useAssistant.ts` | 解析历史 / 检查记录 / 对话记录数据层 |
| `src/components/assistant/*` | AgentTrace、SourceViewer、TaskImportPanel、ParserPanel、ReviewerPanel、AdvisorPanel |
| `src/pages/app/AssistantPage.tsx` | 多智能体协作工作台页面 |
| `src/types/index.ts`、`src/lib/storage.ts` | 模块 2.3 类型与 localStorage 键 |
| `src/App.tsx`、`src/data/modules.ts`、`src/components/layout/Sidebar.tsx`、`src/pages/app/AppOverviewPage.tsx`、`src/components/planning/StageTaskBoard.tsx` | 路由、模块状态、侧边栏、概览统计、任务来源徽标 |

### 6. 验证记录

| 验证项 | 结果 |
| --- | --- |
| `npm run lint`（oxlint） | 0 warnings / 0 errors（66 个文件） |
| `npm run build`（tsc -b + vite build） | 通过，产物 CSS 42.28 kB、JS 575.62 kB（gzip 172.87 kB） |
| 开发服务器 | `http://localhost:5173/` 返回 200；`/src/pages/app/AssistantPage.tsx` 模块编译返回 200 |
| 规则引擎输出抽查（临时脚本，验证后删除） | 示例一解析出 8/8 字段并带段落溯源；示例二「主题方向」如实标注未提及；示例作品说明书检出符合 7 项 / 部分符合 2 项 / 缺失 2 项（含刻意保留的在线访问地址缺失） |

说明：按本轮要求，验证阶段只执行 lint 与 build，未安装 puppeteer 或编写无头浏览器自动化测试脚本；规则引擎输出用项目外临时脚本抽查后已删除，页面交互待用户验收。

### 7. 本次未做（边界）

- 未实现模块 2.4（个人竞赛档案、竞赛项目管理）；
- 未接入后端与数据库，未接入大模型（AgentProvider 接口已预留）;
- `.pdf` / `.docx` 通知解析未实现（第三阶段后端接入）；
- 平台不录入、不推测主办方官方时间与要求；所有解析与检查结论均为辅助核查，不代表官方评审结论。

### 8. 下一步：模块 2.4

1. 个人竞赛档案：参赛记录、成果与获奖录入，形成能力成长档案；
2. 竞赛项目管理：项目、成员、任务、文档与阶段成果；
3. 完成后构建 + 验证 + 提交 + 追加本记录。

---

## 2026-12-15 · 模块 2.3 用户验收迭代（交互与显示优化）

用户验收模块 2.3 后反馈 3 项问题，本轮仅做定向优化，不新增功能、不触碰模块 2.4。开始前执行 `git checkout -- .`，确认工作区干净且位于提交 `3e6bae9`。

### 1. 备赛顾问：输入位置与问答滚动

- `src/components/assistant/AdvisorPanel.tsx`：把自由输入表单从「快捷提问」卡片底部移到「对话记录」卡片底部，看完回答可直接追问，无需滚回顶部；空态与提示文案同步改为「在下方输入」。
- 新增滚动锚点：每次成功追加问答后，用 ref 记录最新一轮「用户提问 + 顾问回答」中用户提问的 `<li>`，待 `messages` 状态提交后调用 `scrollIntoView({ behavior: 'smooth', block: 'start' })`；锚点加 `scroll-mt-20`，避免被工作台顶栏遮挡。快捷提问与底部输入框走同一条路径，滚动行为一致。
- 轮次定位按「用户消息后紧跟助手消息」向前查找，不硬编码倒数第二条，兼容历史记录条数为奇数的场景。

### 2. 文档解析 / 作品评估：结果区自动滚动与快捷跳转

- `src/components/assistant/ParserPanel.tsx`、`src/components/assistant/ReviewerPanel.tsx`：用 `scrollTick` 计数器在结果渲染完成后触发 `scrollIntoView`（平滑滚动到执行轨迹 + 报告区起始处），容器统一加 `scroll-mt-20`。
- 完成提示条改为左右布局，右侧新增「查看解析结果 ↓」/「查看诊断报告 ↓」按钮；用户回到上方修改文本或基准后，可一键跳回结果区。仅在已有结果时显示按钮。

### 3. 阶段徽标同步

- `src/config/site.ts`：`SITE.stage` 更新为「第二阶段 · 模块 2.1–2.3 已实现」；`ROADMAP` 第二阶段摘要同步说明 2.1 推荐、2.2 规划与日历、2.3 备赛助手均已实现，档案与项目管理按序推进。

### 4. 验证记录

| 验证项 | 结果 |
| --- | --- |
| `npm run lint`（oxlint） | 0 warnings / 0 errors（66 个文件） |
| `npm run build`（tsc -b + vite build） | 通过，产物 CSS 42.34 kB、JS 577.33 kB（gzip 173.32 kB）；仅有原有的大包体积提示，无错误 |

按本轮要求未安装 puppeteer、未编写无头浏览器测试脚本；滚动交互需用户在浏览器中验收。模块 2.4 仍不启动。

---

## 2026-12-15 · 模块 2.4（个人竞赛档案 + 竞赛项目管理）· 第二阶段收官

开始前确认工作区干净（位于提交 `a2dc818`）。本轮为第二阶段最后一个模块，完成后六大核心模块全部可用。

### 1. 个人竞赛档案（/app/profile）

- **成长概览**：四张统计卡片——累计参赛记录数、已结项/已完成数、来自规划页的累计已完成任务数、沉淀能力标签数（参赛记录能力标签 + 学生画像技能标签去重）。
- **轻量化可视化**（纯 Tailwind / SVG，未引入任何图表库）：
  - 参赛类别分布条形图 + 状态构成环形图（SVG `stroke-dasharray` 分段）；
  - 个人能力成长标签分布（自动汇总参赛记录与学生画像，标注「记录 n · 画像」来源）。
- **参赛记录管理**：时间线 / 卡片列表双视图 + 按状态筛选；新增、编辑、删除；可从 84 项竞赛目录快速选择赛事（复用 `CompetitionPickerDialog`），填写项目名称、担任角色、状态（备赛中 / 已提交 / 已结项）、参赛时间、个人负责内容、能力标签（预置技能标签 + 自定义）、阶段成果、复盘总结与可选结果备注。
- **一键归档导入**：`ArchiveImportDialog` 列出「我的备赛计划」与「竞赛项目管理」两个来源，按 `sourceKey`（`plan:<竞赛id>` / `project:<项目id>`）去重，已归档条目标记为「已归档」且不可重复选择。
- **脱敏合规**：「一键加载脱敏虚构示例档案」提供虚构人物「林小智」的 3 条虚构参赛记录；页面顶部与每条示例卡片均标注「脱敏虚构示例数据，严禁使用真实师生信息」，示例不含任何真实获奖结果。
- **导出**：「导出个人成长档案（Markdown）」纯前端生成 `.md` 并触发浏览器下载，示例条目在导出文件中同样标注。
- **真实性约束**：参赛时间、阶段成果与结果备注均由用户填写，页面明确标注平台不录入、不推测主办方官方时间与获奖结果。

### 2. 竞赛项目管理（/app/projects）

- **项目切换与创建**：新建项目可从 84 项目录选择赛事，或直接点击「我的备赛计划」中的竞赛一键导入（自动带出竞赛与项目名建议）；支持多项目切换、编辑简介与当前阶段、删除项目（两步确认）；创建时可勾选生成默认材料清单。
- **空状态引导**：项目列表为空时提供「新建竞赛项目」「一键加载脱敏虚构示例项目」「前往 AI 竞赛规划」三条路径；示例包含 2 个虚构项目，成员一律使用代称（如「成员甲（虚构代称）」），页面标注「脱敏虚构示例」。
- **成员与分工**：成员代称 / 角色 / 主要职责 / 负责模块，支持增删改；页面提示请勿填写真实姓名、学号或联系方式。
- **项目任务看板**：待开始 / 进行中 / 已完成三列；任务卡片支持一键流转状态、指派成员、删除；「从 AI 竞赛规划同步任务」按 `linkedPlanTaskId` 去重，重复同步只提示不新增。
- **文档与材料清单**：需求说明 / 技术方案 / 作品说明书 / 演示地址 / 协作记录 / 其他；支持切换状态（未开始 / 撰写中 / 已定稿）与填写链接、备注（失焦保存）。
- **阶段成果与归档**：里程碑（名称、日期、成果、复盘要点）增删改；「一键归档到个人竞赛档案」自动汇总成员分工、里程碑成果与复盘要点生成一条参赛记录，按 `sourceKey` 防重复归档，并直接写入档案存储，档案页挂载时即可读到。

### 3. 第二阶段收官联动

| 文件 | 改动 |
| --- | --- |
| `src/App.tsx` | 接入 `ProfilePage`、`ProjectsPage` 路由，移除模块骨架页路由分发 |
| `src/data/modules.ts` | 个人竞赛档案、竞赛项目管理标记为 `ready: true` |
| `src/components/layout/Sidebar.tsx` | 底部提示更新为「第二阶段已完成 · 六大核心模块已全部实现」 |
| `src/pages/app/AppOverviewPage.tsx` | 新增「竞赛档案记录」「进行中项目」实时统计与「成长闭环 · 档案与项目」入口区 |
| `src/config/site.ts` | `SITE.stage` 更新为「第二阶段完成 · 六大模块已全部实现」；`ROADMAP` 第二阶段状态改为「已完成」 |
| `src/components/home/RoadmapSection.tsx` | 适配阶段状态变化：已完成显示绿色徽标，第一个未完成阶段标记为「下一阶段」 |

说明：`src/pages/app/ModulePage.tsx`（模块骨架页）已不再被路由引用，本轮保留文件未删除，后续清理时再处理。

### 4. 新增/修改文件

| 文件 | 说明 |
| --- | --- |
| `src/types/index.ts` | 新增模块 2.4 类型：`ProfileRecord`、记录状态/来源/分类、`CompetitionProject`、成员、任务、文档、里程碑 |
| `src/lib/storage.ts` | 新增档案记录、项目列表、当前项目三个 localStorage 键 |
| `src/hooks/useStoredValue.ts` | 只读读取 localStorage 的轻量 hook（跨模块读取，避免相互覆盖） |
| `src/hooks/useProfile.ts` | 参赛记录 CRUD、批量归档导入（去重）、示例加载 |
| `src/hooks/useProjects.ts` | 项目 / 成员 / 任务 / 文档 / 里程碑 CRUD、规划任务同步、归档到档案、示例加载 |
| `src/lib/profile.ts` | 状态与来源映射、统计与分布计算、由计划/项目生成记录、Markdown 生成与下载 |
| `src/lib/projects.ts` | 阶段、任务状态、材料类型与状态等展示常量、默认材料清单 |
| `src/data/sampleProfile.ts`、`src/data/sampleProjects.ts` | 脱敏虚构示例档案与示例项目 |
| `src/components/profile/*` | `ProfileCharts`、`RecordEditorDialog`、`RecordList`、`ArchiveImportDialog` |
| `src/components/projects/*` | `ProjectEditorDialog`、`MembersPanel`、`TaskBoardPanel`、`DocsPanel`、`MilestonesPanel` |
| `src/pages/app/ProfilePage.tsx`、`ProjectsPage.tsx` | 模块 2.4 两个页面 |

### 5. 验证记录

| 验证项 | 结果 |
| --- | --- |
| `npm run lint`（oxlint） | 0 warnings / 0 errors（84 个文件） |
| `npm run build`（tsc -b + vite build） | 通过，产物 CSS 44.17 kB、JS 661.63 kB（gzip 192.22 kB）；仅有原有的大包体积提示，无错误 |
| 开发服务器模块编译 | `http://localhost:5173/` 下 `ProfilePage.tsx`、`ProjectsPage.tsx`、`ProfileCharts.tsx`、`TaskBoardPanel.tsx`、`useProfile.ts`、`useProjects.ts` 均返回 200 |

说明：按本轮要求，验证阶段只执行 lint 与 build，未安装 puppeteer 或编写无头浏览器自动化测试脚本；页面交互与移动端布局待用户验收。

### 6. 本次未做（边界）

- 未接入后端与数据库，未接入大模型（规划生成器与 AgentProvider 接口已预留）；
- 档案与项目数据仅保存在本机浏览器，跨设备不同步；
- 未做登录与权限，成员协作仅以代称记录，不涉及真实身份；
- 平台不录入、不推测主办方官方时间与获奖结果。

### 7. 下一步：第三阶段（后端与数据库）

1. FastAPI + SQLite，落地用户、竞赛、项目、档案的数据持久化与接口；
2. 将 localStorage 数据层迁移为接口调用，保留离线兜底；
3. 完成后构建 + 验证 + 提交 + 追加本记录。

---

## 2026-12-15 · 第三阶段（FastAPI + SQLite 后端 + PDF/Word 文档解析）

开始前确认工作区位于第二阶段收官提交。本轮目标：把数据层从「纯浏览器 localStorage」升级为「localStorage + SQLite 双写」，并打通真实的 PDF / Word 文档解析。

### 1. 后端工程（backend/）

- **环境**：Python 3.13（实测 3.13.14），虚拟环境 `backend/.venv`；`.gitignore` 新增 `backend/.venv/`、`backend/data/*.db(.db-shm/.db-wal)`、`backend/.env`、`backend/__pycache__/`，虚拟环境与数据库文件不提交。
- **依赖**（`backend/requirements.txt`）：fastapi、uvicorn、pydantic、python-multipart、pypdf、python-docx。全部为纯 Python 轮子，Windows 下无需 C++ 编译工具链。
- **安装过程中的问题**：默认 PyPI 与清华镜像在本机网络下均连接失败（SSL EOF），改用腾讯云镜像 `https://mirrors.cloud.tencent.com/pypi/simple` 安装成功。实测版本：fastapi 0.168.1、pydantic 2.14.4、pypdf 7.4.0。
- **SQLite**（`backend/db.py`）：数据库固定为 `backend/data/competimind.db`，启动时自动建目录与建表（WAL 模式）。共 11 张表：
  `workspace_sections`（各模块同步元信息与 updated_at）、`workspace_meta`（如当前选中项目）、`student_profile`、`plan_items`、`competition_plans`、`calendar_nodes`、`parsed_notices`、`compliance_reports`、`advisor_messages`、`profile_records`、`competition_projects`。
  主键与常用查询字段落列，嵌套结构（解析字段、任务清单、成员/任务/文档/里程碑）以 JSON payload 列无损保存，保证与前端数据结构完全一致地往返；每个 section 的保存为「单事务整段替换」。
- **接口**（`backend/main.py`，Swagger 见 `/docs`）：
  - `GET /api/health`：后端状态、`sqliteReady`、表清单、`pdfSupported` / `docxSupported` / `textSupported`、`maxUploadMB`、`llmConfigured`（当前 false，第四阶段启用）；
  - `GET /api/workspace`：一次汇总拉取 7 个 section；`GET|PUT /api/workspace/{section}`：单模块读写（profile / plan / planning / calendar / assistant / archives / projects），未知 section 返回 404 并列出可选值；
  - `POST /api/documents/extract`：multipart 上传，支持 `.pdf`（pypdf 逐页提取，保留页码信息）、`.docx`（python-docx 提取段落与表格文本）、`.txt`、`.md`；单文件上限 10MB；返回纯文本、字符数、页数/段落数、文件类型与 PDF 逐页数组；对不支持格式、空文件、超限、加密 PDF、损坏文件、扫描件/图片型 PDF（提取不到任何文字）分别给出中文友好提示。
- **生产静态托管**：若根目录存在 `dist/`，后端同时托管前端静态资源，并对非 `/api/*`、非 `/docs` 的路径做 SPA 路由回退，为第六阶段单端口部署铺路。

### 2. 前后端联调与离线自动降级

- `vite.config.ts` 新增开发代理：`/api` → `http://127.0.0.1:8000`。
- 新增 `src/lib/api.ts`（前端 API 客户端 + 同步层）：
  - 渲染前调用一次 `bootstrapWorkspace()`：探测 `/api/health`（2.5s 超时）。后端在线则 `GET /api/workspace` 做首次双向同步——数据库已初始化的模块以 SQLite 为准覆盖本地；数据库初次为空而本地有数据的模块自动迁移写入 SQLite；后端未启动则保持纯 localStorage 模式，不阻塞渲染、不报错。
  - `src/lib/storage.ts` 增加写入监听（`setStorageWriteListener`）：任何 `writeStorage` 都会触发对应 section 的防抖同步（700ms），即「先写本地、再同步后端」。
  - 运行状态通过 `useSyncExternalStore` 订阅，供界面徽标使用。
- 新增 `src/components/layout/BackendStatusBadge.tsx`：工作台顶栏与侧边栏底部展示「后端已连接 · SQLite」（绿色）/「本地离线模式」（灰色）。

### 3. 智能体 1 / 智能体 2 的文件上传升级

- `src/lib/fileText.ts`：新增 `.pdf` / `.docx` 支持与统一的 `loadDocumentText()`——纯文本本地读取，`.pdf` / `.docx` 调用后端提取；后端未启动时抛出友好提示（先启动后端或改传 `.txt` / `.md`）。
- `ParserPanel.tsx`、`ReviewerPanel.tsx`：文件选择器开放 `.pdf / .docx / .txt / .md`，上传后自动把提取文本填入输入框，并提示页数/段落数与字数；移除此前「PDF/Word 尚未支持」的旧提示，页面文案同步更新。

### 4. 清理与收尾

- 删除第二阶段遗留且已无引用的骨架页 `src/pages/app/ModulePage.tsx`。
- `src/config/site.ts`：`SITE.stage` 更新为「第三阶段完成 · 前后端与文档解析已打通」，版本号 0.3.0，`ROADMAP` 第三阶段状态改为「已完成」。
- 侧边栏底部阶段说明更新为第三阶段。

### 5. 验证记录

| 验证项 | 结果 |
| --- | --- |
| 后端启动 | `http://127.0.0.1:8000` 正常，`/docs` 返回 200 |
| `GET /api/health` | `status=ok`、`sqliteReady=true`、11 张表齐全、`pdfSupported/docxSupported=true`、`llmConfigured=false` |
| 数据库读写 | `PUT /api/workspace/plan` 写入 2 条 → `GET` 回读一致，`updatedAt` 正常记录；未知 section 返回 404 提示 |
| `POST /api/documents/extract`（临时生成的示例文件，测完已删除） | `.docx`（含标题、段落、表格）提取 6 段 / 88 字；2 页 `.pdf` 提取 2 页并保留页码；`.txt` 正常；`.csv` 提示不支持格式；空文件提示内容为空；损坏 PDF 提示无法读取 |
| 静态托管 | `/` 与 `/app/recommend` 均返回 200 的 `index.html`（SPA 回退），`/api/*` 仍走接口 |
| 前端代理 | `http://127.0.0.1:5173/api/health` 正常转发到后端 |
| `npm run lint`（oxlint） | 0 warnings / 0 errors（85 个文件） |
| `npm run build`（tsc -b + vite build） | 通过，产物 CSS 43.81 kB、JS 667.40 kB（gzip 194.36 kB）；仅有原有的大包体积提示，无错误 |

说明：按本轮要求，前端只执行 lint 与 build，未安装 puppeteer、未编写无头浏览器脚本；联调验证使用 curl 与临时生成的测试文件（验证后已删除，数据库中的测试数据也已清空）。页面交互待用户验收。

### 6. 遇到的问题与处理

| 问题 | 处理 |
| --- | --- |
| 默认 PyPI / 清华镜像 SSL 连接失败 | 改用腾讯云镜像安装依赖 |
| PDF 分支返回 500（`paragraph_count` 未赋值） | `_extract_pdf` 补返回段落数，调用处同步解包；重启后复测通过 |
| 测试用的 `/tmp` 路径 Windows Python 无法识别 | 临时文件改放在工作区外的临时目录，测试后删除 |

### 7. 本次未做（边界）

- 未接入大模型（`llmConfigured=false`，规划生成器与 AgentProvider 接口已预留）；
- 未做登录、账号体系与权限，数据按单机单用户设计；
- 未做跨设备冲突合并：后端已初始化的模块以 SQLite 为准覆盖本地；
- 平台仍不录入、不推测主办方官方时间与获奖结果。

### 8. 下一步：第四阶段（接入 AI 能力）

1. 选型大模型 API，替换 `getAgentProvider()` 与 `PlanGenerator` 的默认实现；
2. 设计提示词与结果校验策略，保留规则引擎作为降级方案；
3. 完成后构建 + 验证 + 提交 + 追加本记录。

---

## 2026-12-15 · 第四阶段（接入真实大模型 + 防幻觉校验 + 规则引擎自动降级）

开始前确认工作区位于第三阶段提交 `a013659`。本轮目标：把四个智能体从「本地规则引擎」升级为「真实大模型优先 + 规则引擎保底」的双引擎，并保证未配置密钥时演示完全不中断。

### 0. 第三阶段验收体验优化：拖拽文件上传

- 新增 `src/hooks/useFileDrop.ts`：只响应 `DataTransfer.types` 含 `Files` 的拖拽（拖文字不受影响），用进入/离开计数器避免子元素导致的高亮闪烁；`onDrop` 中 `preventDefault()` **拦截浏览器默认的「把文件名当文本插入输入框」行为**，改为触发文件上传与文本提取。
- `ParserPanel.tsx`（智能体 1）与 `ReviewerPanel.tsx`（智能体 2 的「竞赛要求基准」「我的作品说明书」两个输入区）接入该 hook：拖入悬停时输入框变为品牌色边框 + 虚线高亮遮罩，提示「松开鼠标即可上传并提取文本」；`onDragOver` 设置 `dropEffect = 'copy'`。
- 上传成功后沿用第三阶段的 `loadDocumentText()`：`.txt` / `.md` 本地读取，`.pdf` / `.docx` 走后端提取。

### 1. 后端大模型引擎与安全配置（backend/）

- **依赖**：使用腾讯云镜像 `-i https://mirrors.cloud.tencent.com/pypi/simple` 在 `backend/.venv` 安装 `httpx`（实测 0.29.0）与 `python-dotenv`（实测 1.2.4），`backend/requirements.txt` 同步更新。
- **配置模板**：新增 `backend/.env.example`（`LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` / `LLM_TIMEOUT_SECONDS`）；**未创建任何含真实密钥的 `.env`**；`.gitignore` 已忽略 `backend/.env`（本轮复核确认）。
- **自动加载**：`backend/llm.py` 导入时 `load_dotenv(backend/.env, override=False)`（系统环境变量优先）；`get_settings()` 每次调用重新读环境变量，配置变更后重启即生效。
- **密钥安全**：异常信息统一经 `_redact()` 脱敏（替换密钥本身 + `Bearer ***`）；`llmBaseUrlHost` 只返回域名（`urlparse().hostname`）；日志、报错与任何 API 响应都不包含 `LLM_API_KEY`。
- **`GET /api/health` 升级**：动态返回 `llmConfigured`（是否配置非空密钥）、`llmModel`（如 `deepseek-chat`）、`llmBaseUrlHost`（如 `api.deepseek.com`）；版本号升为 0.4.0。
- **引擎实现**（`backend/llm.py`）：
  - 统一通过 `httpx.AsyncClient` 调用 OpenAI 兼容的 `POST {base_url}/chat/completions`，默认带 `response_format={"type":"json_object"}`；若上游返回 HTTP 400（部分兼容网关不支持）自动去掉该参数重试一次；
  - JSON 容错：剥离 ```json 代码围栏 → `json.loads` → 失败时按括号配对截取首个完整 JSON 块 → 仍失败则追加「只输出 JSON」的纠正重试一次；
  - 所有失败都转成结构化 `LLMError(code, message)`，code 取值：`not_configured` / `timeout` / `upstream_error` / `invalid_output` / `bad_request`。
- **4 个智能体接口**（`backend/main.py`，成功 `{"ok": true, "generator": "llm", ...}`，失败 HTTP 400/503 + `{"ok": false, "error": {...}}`）：
  1. `POST /api/ai/parse-notice`：8 个核心字段 + 段落编号 + 原文逐字摘录。**二次防幻觉校验**：摘录忽略空白后必须逐字出现在所标注段落（段落号错误时在全文中定位并纠正真实段落号），原文找不到的摘录一律丢弃；条目若既不在原文中也不在已校验摘录中则丢弃；校验后无有效证据的字段严格置为「未找到」（`found=false`，前端展示「原文未明确提及，请人工核实」）。
  2. `POST /api/ai/check-compliance`：检查项**完全由后端从通知解析结果构建**（维度命名与规则引擎一致，流程性条款归入未纳入检查项），大模型只对 `index` 逐项返回 `pass / partial / missing`、命中片段与修改建议；命中片段必须真实出现在作品说明书中，否则丢弃；未覆盖到的 index 保守判为 `partial` 并提示人工核对。
  3. `POST /api/ai/advisor`：结合画像 / 备赛计划 / 已解析通知上下文回答自由提问，返回 `sections` + `basis`；提示词明确**严禁编造官方赛事时间或获奖数据**。
  4. `POST /api/ai/generate-plan`：四阶段（prep / core / polish / defense）个性化任务清单；阶段时间窗由后端按 20/40/25/15 权重从「今天 → 用户目标日期」推算，大模型给出的 `dueDate` 一律夹回该阶段时间窗（不会越过目标日期）；任一阶段缺任务则判为输出不合法并抛错，由前端降级。

### 2. 前端无缝接入与双引擎自动降级

- `src/lib/api.ts`：新增 `aiParseNotice` / `aiCheckCompliance` / `aiAskAdvisor` / `aiGeneratePlan` 四个调用（超时 60s，大于后端默认 45s）、`AiUnavailableError`、`isLlmReady()` / `getLlmModel()` / `useLlmReady()` / `useLlmModel()`（缓存自 `/api/health`）；网络不可达时标记离线并抛出结构化错误。
- `src/lib/agent.ts`：`getAgentProvider()` 改为返回 `hybridAgentProvider`——`isLlmReady()` 为真时优先调用大模型（结果 `generator: 'llm'`），任何异常或未配置密钥时自动降级回 `ruleBasedAgentProvider`（`generator: 'rule'`），并通过 `fallbackNote` 给出温和提示；顾问接口返回 `generator` 与 `fallbackNote`。
- `src/lib/planning.ts`：`generateStagePlan(input, generator?, onMeta?)` 默认双引擎；显式传入生成器时直接使用（加载脱敏示例固定用规则引擎，保证示例数据可复现）；任务来源新增 `llm`。
- 新增 `src/lib/llmStatus.ts`：集中管理降级提示文案与错误原因提取（避免 `agent.ts` 与 `planning.ts` 循环依赖）。
- **页面标识**：`BackendStatusBadge` 升级为「SQLite · DeepSeek 就绪」（或对应模型名，绿色）/「SQLite · 规则保底模式」（琥珀色）/「本地离线模式」（灰色）；ParserPanel、ReviewerPanel、AdvisorPanel、PlanningPage 的结果卡片统一展示「大模型生成」或「规则引擎生成」徽标，未配置密钥时展示 `backend/.env` 配置提示。

### 3. 一键启动与收尾

- 新增根目录 `start-app.bat`：检查/创建 `backend/.venv`、按腾讯云镜像装依赖、提示 `.env` 缺失、分别拉起后端 8000 与前端 5173。
- `src/config/site.ts`：`SITE.stage` 更新为「第四阶段完成 · 多智能体大模型已接入」，版本号 0.4.0，`ROADMAP` 第四阶段状态改为「已完成」；侧边栏底部阶段说明同步更新。

### 4. 验证记录

| 验证项 | 结果 |
| --- | --- |
| 依赖安装 | 腾讯云镜像安装成功：httpx 0.29.0、python-dotenv 1.2.4 |
| `npm run lint`（oxlint） | 0 warnings / 0 errors（87 个文件） |
| `npm run build`（tsc -b + vite build） | 通过，产物 CSS 44.11 kB、JS 679.40 kB（gzip 197.77 kB）；仅有原有的大包体积提示，无错误 |
| 后端重启 | 旧进程结束后重新启动，加载第四阶段代码 |
| `GET /api/health` | `version=0.4.0`、`sqliteReady=true`、11 张表、`llmConfigured=false`、`llmModel=deepseek-chat`、`llmBaseUrlHost=api.deepseek.com`（仅域名，无路径与密钥） |
| 无密钥降级（4 个接口逐一 curl） | `/api/ai/parse-notice`、`/api/ai/check-compliance`、`/api/ai/advisor`、`/api/ai/generate-plan` 均返回 `{"ok": false, "error": {"code": "not_configured", ...}}`，响应体中无任何密钥 |
| 密钥不泄露 | 响应与报错只含域名与中文说明；异常信息经脱敏处理 |

说明：按本轮要求，前端只执行 lint 与 build，未安装 puppeteer、未编写无头浏览器脚本；真实大模型链路（DeepSeek 实测）待用户配置 `backend/.env` 后验收。

### 5. 本次未做（边界）

- 未配置真实密钥，因此**未实测 DeepSeek 真实返回质量**；大模型解析容错与防幻觉校验逻辑已实现，待用户配置后实测；
- 未做流式输出与多轮对话上下文记忆（顾问每次请求独立携带精简上下文）；
- 未做登录、账号体系与权限；未做跨设备冲突合并；
- 平台仍不录入、不推测主办方官方时间与获奖结果。

### 6. 下一步

1. 用户配置 `backend/.env` 后实测真实 DeepSeek 效果，重点核对解析字段准确率与合规检查判定质量；
2. 第五阶段：功能补全、UI 打磨、端到端测试与缺陷修复。

---

## 2026-12-15 · 第五阶段（v1.0 成品化打磨、性能优化与部署预备）

开始前确认工作区干净（位于第四阶段提交 `b17731a`）。本轮目标：清除全部开发期占位文案，让产品以 v1.0 正式版形态对外呈现；补齐演示与试用体验；做性能分包与公网部署前的安全加固。

### 1. 全站文案成品化

| 文件 | 改动 |
| --- | --- |
| `src/config/site.ts` | `SITE.version` 升为 `1.0.0`；`SITE.stage` 改为「v1.0 · 多智能体全流程就绪」；`ROADMAP` 第五阶段状态改为「已完成」，摘要汇总本轮成品打磨与优化内容 |
| `src/components/layout/Footer.tsx` | 移除底部过时的「第一阶段交付：基础架构 + 设计系统 + 首页」，改为「v1.0 正式版 · 多智能体全流程 + SQLite 持久化与防幻觉校验」 |
| `src/data/faqs.ts` | 重写 3 条过时问答（不再出现"第二/三/四阶段再做""后端数据库尚未开放"等表述），准确反映 v1.0 能力：84 项高教学会目录、六大交互模块、PDF/Word 通知智能解析（原文溯源 + 防幻觉校验）、作品合规性检查、DeepSeek 大模型 + 规则引擎双引擎自动降级、SQLite 持久化、脱敏虚构演示数据规范；并修正原「上传凭证」表述为与实现一致的「由学生本人录入、平台不推测获奖结果」 |
| `src/components/home/ModuleTabs.tsx` | 「查看规划能力」「规划能力」统一改为「查看核心能力」「核心能力」 |
| `src/components/layout/Sidebar.tsx` | 底部卡片标题由开发视角的「第四阶段已完成」改为面向用户的「多智能体双引擎」，简洁说明支持 DeepSeek 大模型与本地规则引擎自动保底 |
| `src/pages/app/AppOverviewPage.tsx` | 统计卡片「本机保存」改为「SQLite 持久化 · 本地保底」；备赛助手区与成长闭环区的说明同步更新为双引擎与 SQLite 持久化口径 |

### 2. 一键加载全套脱敏演示数据 / 清空工作台数据

- 新增 `src/lib/demoData.ts`：
  - `loadFullDemoData()`：一次性填充六大模块——虚构学生「林小智」画像、备赛计划、两项竞赛的四阶段规划任务（固定用规则引擎生成，前 2 项标记已完成、第 3 项进行中以便展示进度）、日历节点（按 `linkedTaskId` 与规划任务双向对应）、1 份已解析示例通知、1 份作品合规检查报告、1 轮备赛顾问问答、3 条个人竞赛档案记录、2 个示例竞赛项目；全部经 `writeStorage` 写入，后端在线时自动同步到 SQLite，离线时本地保底。
  - 幂等：不覆盖用户已生成的规划，档案记录按 `sourceKey` 去重，项目按 id 去重，重复点击不会产生重复数据。
  - `clearWorkspaceData()`：把 10 个工作台存储键一次性写回空值，恢复干净状态。
- `src/pages/app/AppOverviewPage.tsx`：欢迎卡片新增「一键加载全套脱敏演示数据」「清空工作台数据」两个按钮；清空带二次确认（点击后切换为「确认清空全部工作台数据」+「取消」）；加载/清空成功后通过 `key` 重新挂载统计区以读取最新数据，并给出友好反馈提示；页面明确标注「全部为脱敏虚构演示数据，严禁使用真实师生信息」。
- 统计区拆为独立组件 `OverviewContent`，与欢迎卡片解耦，既保证数据刷新又不引入额外的状态同步逻辑。

### 3. 性能优化：路由级代码拆分

- `src/App.tsx`：工作台 7 个页面（概览、推荐、规划、日历、备赛助手、档案、项目）改为 `React.lazy` 按需加载，外层用 `Suspense` 包裹；加载过渡为轻量骨架（标题条 + 卡片占位，`role="status"` + `aria-live`），侧边栏与顶栏保持可见，仅内容区切换。
- 构建结果：主包 380.50 kB（gzip 119.81 kB），各页面独立成包（最大 `AssistantPage` 47.41 kB），**不再出现超大单文件警告**。

### 4. 后端公网部署预备与 AI 防刷（backend/main.py）

- **限流**：4 个 `/api/ai/*` 接口统一接入 `_enforce_ai_rate_limit()`——按客户端 IP（优先取 `X-Forwarded-For` / `X-Real-IP`，否则直连 IP）维护 60 秒内存滑动窗口；上限由环境变量 `AI_RATE_LIMIT_PER_MIN` 配置（默认 20，设为 0 关闭）；超限返回 HTTP 429 + `Retry-After` 头与 `{"ok": false, "error": {"code": "rate_limited", "message": "..."}}`；窗口过期记录自动清理，并限制最大客户端数以防内存膨胀。前端收到非 200 一律自动平滑降级规则引擎，演示不中断。
- **端口**：模块级读取环境变量 `PORT`（默认 8000）；新增 `if __name__ == "__main__"` 以 `uvicorn.run(app, host="0.0.0.0", port=PORT)` 启动，兼容云平台注入端口。
- **版本**：FastAPI 应用版本升为 `1.0.0`，与前端 `SITE.version` 对齐。

### 5. 验证记录

| 验证项 | 结果 |
| --- | --- |
| `npm run lint`（oxlint） | 0 warnings / 0 errors（88 个文件） |
| `npm run build`（tsc -b + vite build） | 通过；主包 380.50 kB（gzip 119.81 kB），7 个工作台页面各自成包（最大 47.41 kB），**无超大单文件警告** |
| 后端重启 | 结束旧进程后以 `--host 0.0.0.0 --port 8000` 重新启动，加载第五阶段代码 |
| 单端口静态托管（curl） | `GET /` → 200、`GET /app` → 200、`GET /api/health` → 200；`/app/projects` → 200（SPA 回退）；`GET /api/workspace` → 200 |
| `GET /api/health` | `version=1.0.0`、`sqliteReady=true`、11 张表齐全、`pdfSupported/docxSupported=true` |
| AI 限流（临时实例，端口 8011，`AI_RATE_LIMIT_PER_MIN=3`、显式置空密钥以避免真实调用） | 前 3 次返回 503 `not_configured`，第 4 次返回 HTTP 429 与 `rate_limited` 提示；验证后已关闭临时实例 |

说明：按本轮要求，前端只执行 lint 与 build，未安装 puppeteer、未编写无头浏览器脚本；未读取或打印 `backend/.env`；限流验证使用临时实例并显式关闭大模型密钥，全程未产生真实大模型调用。页面交互（演示数据按钮、清空二次确认、懒加载骨架）待用户验收。

### 6. 本次未做（边界）

- 未做登录、账号体系与权限；未做跨设备冲突合并；
- 限流为单进程内存实现，多 worker 部署时各进程独立计数；
- 平台仍不录入、不推测主办方官方时间与获奖结果。

### 7. 下一步：第六阶段（部署上线与比赛材料）

1. 选择云平台完成公网部署，配置 `PORT` / `LLM_API_KEY` 环境变量并做一次公网冒烟验证；
2. 实测真实大模型的解析与合规检查质量，整理作品演示脚本与参赛材料（设计协作记录以本文件为素材）。

---

## 2026-12-15 · 第六阶段（部署准备：Docker 多阶段构建 + 推送前安全体检）

开始前工作区位于第五阶段提交 `e021a15`。本轮目标：让项目可被 Render 等任意支持 Docker 的云平台一键构建，并在推送 GitHub 前 100% 确认不会泄露密钥。

### 1. 新增 `Dockerfile`（根目录，多阶段构建）

| 阶段 | 基础镜像 | 关键动作 |
| --- | --- | --- |
| 构建前端 | `node:22-alpine` | 先复制 `package.json` / `package-lock.json` 执行 `npm ci`（利用层缓存），再复制前端源码与构建配置执行 `npm run build`，产物为 `/frontend/dist/` |
| 运行服务 | `python:3.12-slim` | `WORKDIR /app`；复制 `backend/requirements.txt` 执行 `pip install --no-cache-dir -r requirements.txt`；复制后端代码到 `/app/backend`、第一阶段产物到 `/app/dist/` |

- 路径关系与 `backend/main.py` 一致：`BASE_DIR = /app/backend`、`ROOT_DIR = /app`、`DIST_DIR = ROOT_DIR / "dist" = /app/dist`，`if DIST_DIR.is_dir()` 的静态托管与 SPA 回退在容器内自动生效。
- 容器启动：`WORKDIR /app/backend`，`CMD ["python", "main.py"]`；`main.py` 以 `uvicorn.run(app, host="0.0.0.0", port=PORT)` 启动，`PORT` 默认 8000，由云平台注入覆盖；`EXPOSE 8000` 仅为文档性声明。
- 未安装 puppeteer、未修改任何前端依赖或业务代码。

### 2. 新增 `.dockerignore`（根目录）

排除 `node_modules`、`dist`、`dist-ssr`、`.git`、`.gitignore`、`backend/.venv`、`backend/.env`、`backend/data/*.db(.db-shm/.db-wal)`、`backend/**/__pycache__`、`*.pyc`、`*.log`、`.vscode`、`.idea`、`.DS_Store` 以及 Dockerfile 自身。

作用：构建上下文不含本地依赖与构建产物（镜像可复现、体积可控），**尤其保证 `backend/.env` 中的 API Key 不会进入镜像层**。后端密钥改为在云平台以环境变量注入（`llm.py` 的 `load_dotenv(..., override=False)` 使系统环境变量优先）。

### 3. 推送 GitHub 前安全体检（只读检查）

| 检查命令 | 结果 |
| --- | --- |
| `git status --short` | 仅显示 `?? .dockerignore`、`?? Dockerfile`，工作区无其他改动 |
| `git ls-files -- backend/.env` | 空（未跟踪） |
| `git ls-files -- backend/.venv` | 空（未跟踪） |
| `git ls-files -- 'backend/data/*.db' ...` | 空（未跟踪） |
| `git ls-files -- node_modules` | 空（未跟踪） |
| `git ls-files -- dist` | 空（未跟踪） |
| `git ls-files`（全量核对） | 仅含源码、配置、`README.md`、`docs/DEVLOG.md`、`package-lock.json` 与 `backend/.env.example`（模板无真实密钥） |

结论：`.gitignore` 规则有效，敏感文件均未被跟踪；本轮**未读取、未打印 `backend/.env` 内容**，未运行任何可能泄露环境变量的命令。

### 4. 文档与提交

- `README.md` 新增「云端部署（Render / Docker）」：镜像构建逻辑、Render Web Service 操作步骤（`Runtime = Docker`、`Health Check = /api/health`、`PORT` 自动注入、可选 AI 环境变量）、本地 `docker build` / `docker run` 命令，并注明默认容器文件系统临时、SQLite 需挂载 Persistent Disk 才能持久化。
- 本轮完成后做一次 Git 提交，包含 `Dockerfile`、`.dockerignore`、`README.md` 与本文件。

### 5. 下一步

1. 在 Render 创建 Web Service 完成公网部署，配置 `LLM_API_KEY` 并做公网冒烟验证；
2. 实测真实大模型解析与合规检查质量，整理作品演示脚本与参赛材料。

---

## 2026-12-16 · v1.1 视觉层次与多智能体体验升级

开始前工作区位于匿名多工作区隔离提交 `29db77d`。本轮目标：在不改变蓝紫极简专业风格的前提下，解决同学内测反馈的「排版单一」问题，并清除核心智能体页残留的开发期过时文案。

### 0. 输入：真实同学内测反馈 + 自查发现

| 来源 | 具体反馈 / 发现 | 判定 |
| --- | --- | --- |
| 同学内测 | 全站白底灰框卡片较多、排版略显单一 | 视觉层次问题，需从「明暗对比 + 主视觉焦点 + 非对称分栏」三个维度拉开 |
| 自查 | `/app/assistant` 头部仍显示「本地规则解析引擎」「第四阶段接入大模型」 | 过时文案，与已接入的真实大模型不符，属功能性错误 |
| 自查 | 「通知原文与作品说明书仅保存在本机浏览器」 | 与 SQLite + 匿名工作区持久化事实不符 |
| 自查 | 顾问规则引擎注释与文案仍写「第四阶段切换大模型」 | 过时表述 |

### 1. 设计判断（为什么这么改）

1. **明暗节奏优先于加装饰**：不引入新配色、不加花哨动效，只在首页中段插入一条深蓝黑科技带，让首页形成「亮 → 浅 → 深色高光 → 亮 → 渐变行动卡」的呼吸感。
2. **主视觉焦点只留一个**：工作台概览页把「10 张雷同纯数字白卡」压成「渐变指挥舱 Banner + 4 张高辨识度 KPI」，把注意力集中在最该被看到的地方。
3. **非对称分栏代替等分网格**：左 7 列承载浏览型内容（六大模块入口），右 5 列承载行动型内容（多智能体动线 + 赛事分布），用列宽差表达主次。
4. **等待期必须有反馈**：调用大模型动辄 5–15 秒，界面静止会被误认为卡死；因此在点击后立即展示执行步骤卡片并滚入可视区。
5. **溯源必须同屏**：解析结果与原文溯源在桌面端左右对照 + sticky 固定，避免「定位原文 → 上下反复翻页」。

### 2. 过时文案清理（必改项）

新增 `src/lib/engineStatus.ts`，集中提供 `useEngineStatus()`，订阅 `useBackendStatus` / `useLlmReady` / `useLlmModel`：

- 已配置密钥：展示「**DeepSeek 多智能体已就绪 · 原文防幻觉校验**」（品牌名按 `llmModel` / `llmBaseUrlHost` 动态推导，未识别时展示模型名）；
- 未配置密钥 / 后端离线：展示「**规则引擎保底模式**」；
- 持久化口径统一为「**SQLite 独立空间持久化 · 离线本地保底**」。

| 文件 | 改动 |
| --- | --- |
| `src/pages/app/AssistantPage.tsx` | 删除「本地规则解析引擎」「第四阶段接入大模型」两个硬编码徽标，改为动态引擎徽标 + 持久化徽标；「仅保存在本机浏览器」改为持久化口径 |
| `src/components/assistant/AdvisorPanel.tsx` | 上下文区徽标改为动态引擎状态；「对话记录保存在本机浏览器」改为持久化口径；保留未配置密钥时的 `.env` 配置提示 |
| `src/components/assistant/ParserPanel.tsx`、`ReviewerPanel.tsx`、`src/pages/app/PlanningPage.tsx` | 历史空态与画像说明中的「保存在本机浏览器」同步改为持久化口径 |

### 3. 首页：打破排版单一 + 核心智能体直达

- `HeroSection.tsx`：首屏行动按钮区新增「**体验 AI 通知解析**」快捷入口（品牌浅底 + 描边 + 机器人图标），直达 `/app/assistant`，让访客与评委 3 秒触达最核心的智能体功能。
- `WorkflowSection.tsx`：四步闭环整体升级为「深蓝黑科技对比展示带」——`bg-slate-950` 深色背景、浅色文字、`border-brand-400/25` 柔和蓝紫微光边框卡片、两处径向光晕装饰、桌面端步骤间连接箭头（已完成步骤箭头点亮）。步骤卡新增一句能力亮点标签。

### 4. 工作台概览页：从「10 张白卡平铺」到三层结构

| 区域 | 改动 |
| --- | --- |
| 顶部 Banner | 升级为品牌蓝紫渐变「指挥舱」主视觉（带两处柔和装饰光晕）；左侧保留欢迎语、一句话定位与「一键加载全套脱敏演示数据」「清空工作台数据」两个核心按钮（**脱敏虚构数据提示与二次确认逻辑完整保留**）；右侧新增**纯 SVG 备赛任务总体完成度环形进度仪**（线性渐变描边 + `stroke-dasharray`，不引入任何图表库）+ 当前智能体与工作区状态摘要 |
| 中部 KPI | 由 10 张雷同纯数字白卡精简为 **4 张高辨识度核心 KPI**：竞赛目录 84/84、规划任务与日历、多智能体分析记录、成长档案与项目；每张配柔和区分主题色（brand / violet / sky / emerald）的图标底色与 2 条简明副指标，整卡可点击跳转对应模块 |
| 下方双栏 | 改为 `lg:grid-cols-12` 左右不对称布局：左 7 列展示六大核心模块入口卡片；右 5 列展示多智能体快捷闭环动线（1 → 2 → 3 带序号与实时计数）+ 15 项重点赛事五大类**横向条形分布** |
| 收尾 | 数据真实性约定保持全宽、原文不变 |

### 5. 多智能体工作台：视觉与交互质变

1. **流水线协同感**（`AssistantPage.tsx`）：桌面端 3 张智能体卡片之间加入接力箭头（`1. 文档解析 → 2. 作品评估 → 3. 备赛顾问`），并根据已有解析 / 检查 / 对话记录点亮对应完成状态徽标（已解析 N 份 / 已检查 N 次 / 已对话 N 轮）。
2. **左右双栏对照**（`ParserPanel.tsx`）：解析出结果后桌面端改为 `lg:grid-cols-12` 分栏——左 7 列结构化字段卡片，右 5 列「原文溯源」高亮查看器做成 `lg:sticky lg:top-20` 固定面板并可独立滚动；点击「定位原文」右侧直接高亮对应段落。`SourceViewer.tsx` 同步升级：聚焦段落变化时**仅在查看器内部平滑滚动**到该段，不滚动整页。
3. **大模型思考等待实时反馈**（新增 `AgentLiveStatus.tsx`）：ParserPanel / ReviewerPanel / PlanningPage 点击触发后不等接口返回，立即挂载带柔和动画的「智能体正在执行步骤」卡片（读取输入 → 调用 DeepSeek 分析 → 原文核验 → 结构化组装；未配置密钥时自动切换为规则引擎文案），步骤按预估节奏逐个推进、最后一步保持执行中，并自动平滑滚动到可视区。
4. **AI 选题头脑风暴**（`AdvisorPanel.tsx` + `advisor.ts` + `backend/llm.py`）：快捷提问区新增「**AI 竞赛选题推荐**」专属卡片（渐变底 + 灯泡图标），基于当前画像与备赛竞赛输出 3 个可落地创新选题与可行性要点；**规则引擎与大模型双引擎均支持**（规则引擎新增 `answerTopics()`，大模型提示词补充选题推荐约束）；回答底部附带「前往项目管理新建项目 →」快捷跳转链接。

### 6. 版本与验证

| 项目 | 结果 |
| --- | --- |
| `src/config/site.ts` | `SITE.version` 升为 `1.1.0`；`SITE.stage` 改为「v1.1 · 多智能体全流程正式版」 |
| `backend/main.py` | FastAPI 应用版本升为 `1.1.0`，与前端对齐 |
| `npm run lint`（oxlint） | **0 warnings / 0 errors**（90 个文件 / 116 条规则） |
| `npm run build`（tsc -b + vite build） | 通过；主包 383.45 kB（gzip 120.74 kB），7 个工作台页面各自成包（最大 `AssistantPage` 51.97 kB），**无超大单文件警告**；新增 `AgentLiveStatus`、`engineStatus` 独立小包 |

说明：按本轮要求，验证阶段只执行 lint 与 build，**未安装 puppeteer、未编写无头浏览器脚本、未读取或打印 `backend/.env`**；页面交互（深色带、环形仪、sticky 溯源、执行步骤卡片、选题卡片）待用户验收。

### 7. 本次未做（边界）

- 未改动任何业务逻辑、推荐算法、合规判定与数据真实性口径；
- 平台仍不录入、不推测主办方官方报名 / 比赛时间与获奖结果；
- 未新增第三方依赖，未引入图表库（环形仪与条形图均为纯 SVG / Tailwind）。

---

## 2026-12-16 · 第七阶段（上线公网前解决多用户并发串数据问题的架构升级）

### 0. 问题背景：为什么要改架构

应用定位是「免登录即可体验」，公网上线后所有访客共用同一个后端进程与同一个 SQLite 文件。在原有单租户设计下，7 个模块的数据都存放在全局表里（`student_profile` 的 `id = 1` 固定单行、`plan_items` / `calendar_nodes` 等表整表 `DELETE` 后重写），**任何两个访客的读写都会互相覆盖**：

| 风险场景 | 原有行为 | 后果 |
| --- | --- | --- |
| A 打开页面触发 `GET /api/workspace` | 拉取到的是全局数据 | A 看到陌生人 B 的画像、计划、对话记录 |
| A 保存计划触发 `PUT /api/workspace/plan` | 事务内 `DELETE FROM plan_items` 全表清空再插入 | 直接抹掉 B 的全部计划 |
| A 清空工作台数据 | 整表清空 | 全站用户数据被清空 |

结论：这不是并发性能问题，而是**数据正确性问题**，属于上线前的阻塞项。改造目标是在不引入账号体系、不提高体验门槛的前提下，让每个访客拥有彼此不可见的数据空间。

### 1. 方案选型

| 候选方案 | 优点 | 缺点 | 结论 |
| --- | --- | --- | --- |
| 引入登录 / JWT | 身份可靠 | 违背「免登录即可体验」的低门槛定位，需登录才能演示 | 排除 |
| 按 IP 隔离 | 无需前端改造 | 同校园网 / 同 NAT 出口的师生会串数据，评委与同学同处一网即冲突；IP 会变，历史数据丢失 | 排除 |
| **匿名工作区 ID（选用）** | 零门槛、纯前端生成、无需后端发号；每个浏览器天然一个独立 ID | 清空浏览器数据即丢失云端数据（可接受：本地 localStorage 本就是同一套语义） | **采用** |

实现方式：前端首次访问时生成随机匿名 ID 并持久化在 localStorage，所有请求通过 HTTP 头 `X-Workspace-Id` 携带；后端按该 ID 分区存储。

### 2. 后端改造（`backend/db.py`）

**（1）新增分区主表**

```sql
CREATE TABLE IF NOT EXISTS workspace_store (
    workspace_id TEXT    NOT NULL,
    section      TEXT    NOT NULL,
    payload      TEXT    NOT NULL,
    item_count   INTEGER NOT NULL DEFAULT 0,
    updated_at   TEXT    NOT NULL,
    PRIMARY KEY (workspace_id, section)
);
CREATE INDEX IF NOT EXISTS idx_workspace_store_workspace ON workspace_store (workspace_id);
```

设计取舍：一个 `(workspace_id, section)` 一行，payload 以 JSON 无损保存，与前端 localStorage 结构完全一致地往返。相对旧版「每模块一张规范化明细表」的结构，**分区键直接进入主键**，任何读写语句都必然带 `workspace_id` 条件，从结构上杜绝越权访问；代价是放弃了旧表的字段级索引（如按 `date` 查日历），但这些索引在当前查询模式下并未被业务使用。

**（2）保留旧表 + 自动一次性迁移**

- 旧表（`student_profile` / `plan_items` / `competition_plans` / `calendar_nodes` / `parsed_notices` / `compliance_reports` / `advisor_messages` / `profile_records` / `competition_projects` / `workspace_sections` / `workspace_meta`）**全部保留在库中**，未做删除，作为只读历史快照兼容旧版本；
- `init_db()` 时执行一次性迁移：把旧表中 `initialized = 1` 的模块数据读出、规范化后写入 `workspace_id = 'default'`；
- 迁移幂等性由 `app_meta` 表中的 `migration:workspace_store:v1` 标记保证——即使后续 `default` 工作区被清空，也不会从旧表重复回灌；
- 新增 `app_meta(key, value, updated_at)` 表承载迁移标记。

**（3）对外接口全部按 workspace_id 隔离**

| 函数 | 说明 |
| --- | --- |
| `read_section(workspace_id, section)` | 只读该工作区的行；行不存在时返回 `initialized: false` 与该 section 的空结构 |
| `read_all(workspace_id)` | 汇总该工作区 7 个模块 |
| `write_section(workspace_id, section, data)` | `INSERT ... ON CONFLICT(workspace_id, section) DO UPDATE`，单事务整段替换，**只影响本工作区** |
| `clear_section(workspace_id, section)` | 新增：`DELETE ... WHERE workspace_id = ? AND section = ?` |
| `clear_workspace(workspace_id)` | 新增：`DELETE ... WHERE workspace_id = ?` |

**（4）其他**

- 新增 `is_valid_workspace_id()` / `normalize_workspace_id()`，正则 `^[a-zA-Z0-9_-]{4,64}$`；所有对外接口内部再做一次兜底（非法 ID 一律降级为 `default`），绝不产生越界读写；
- 新增 `count_section_items()`，统一各 section 的条目计数口径（profile 有值计 1；assistant 为 notices + checks + messages 之和；projects 统计 `projects` 长度）；
- 连接新增 `timeout=30.0` 与 `PRAGMA busy_timeout=10000`，配合原有 WAL 模式，缓解多请求并发写时的 `database is locked`。

### 3. 后端改造（`backend/main.py`）

- 新增常量 `WORKSPACE_HEADER = "X-Workspace-Id"` 与解析函数 `_workspace_id(request)`：

  | 请求头情况 | 使用的 workspace_id |
  | --- | --- |
  | 合法（`[a-zA-Z0-9_-]{4,64}`） | 原样使用（去首尾空白后） |
  | 未提供 / 空串 | `default` |
  | 格式非法（过短、超长、含空格 / 分号 / 点 / 路径穿越等） | `default`（不抛错，保证旧客户端与探活脚本不被 400 打断） |

- `GET /api/workspace`、`GET|PUT /api/workspace/{section}` 全部改为带 `request: Request` 参数并传入 `_workspace_id(request)`；
- 新增 `DELETE /api/workspace/{section}`（清空单模块）与 `DELETE /api/workspace`（清空整个工作区），均只作用于当前工作区；
- `/api/health` 新增返回 `multiWorkspace: true`、`workspaceHeader: "X-Workspace-Id"`、`workspaceCount`（已存在数据的工作区数量，便于运维观测）。

### 4. 前端改造（`src/lib/api.ts`）

- 新增 `getWorkspaceId()`：读取 localStorage 键 `competimind:v1:workspaceId`；不存在或格式非法时生成并覆盖写入；localStorage 被禁用（隐私模式）时退化为会话内内存 ID，**不抛错、不阻塞渲染**；
- ID 格式 `ws_` + 20 位随机字符（字符集仅小写字母 + 数字，规避大小写敏感与 URL 歧义），随机源优先 `crypto.getRandomValues`（密码学安全），约 26^20 ≈ 2^94 的熵，不可枚举；极老旧环境退回 `Math.random` 仅作兼容；
- 新增 `withWorkspaceHeaders()`，在底层 `request()` 中对 `/workspace` 与 `/workspace/*` 路径**自动注入 `X-Workspace-Id` 头**（保留调用方已有的 `Content-Type` 等头），因此 `pushSection()` 与 `runBootstrap()` 无需改动即自动携带；
- `HealthInfo` 补充 `multiWorkspace?` / `workspaceHeader?` / `workspaceCount?` 字段；`WorkspaceResponse` 补充 `workspaceId?` 回显；
- **离线降级逻辑完全未改动**：后端不可达时仍是纯 localStorage 模式。

### 5. 验证记录

| 验证项 | 命令 / 方式 | 结果 |
| --- | --- | --- |
| 前端 lint | `npm run lint` | `Found 0 warnings and 0 errors.`（88 files / 116 rules） |
| 前端构建 | `npm run build` | 成功（`tsc -b && vite build`，`built in 6.21s`），0 报错 |
| 数据库迁移 | `db.init_db()` | 建表成功；旧表 7 个模块数据迁入 `default`（plan 2 / planning 2 / calendar 18 / assistant 8 / projects 2 / profile 1 / archives 0），`workspaceCount = 1` |
| 健康检查 | `curl /api/health` | `multiWorkspace: true`、`workspaceHeader: X-Workspace-Id`、`sqliteReady: true` |
| A 写 / B 写 / 各自读 | curl `X-Workspace-Id: test_user_a` vs `test_user_b` | A 读回只见 `comp_a_1` / `comp_a_2`（itemCount 2），B 读回只见 `comp_b_1`（itemCount 1），互不干扰 |
| 7 个模块全量写入 | curl PUT 全部 section | A 的 7 个模块均 `initialized: true`；B 汇总读取时除自己写过的模块外全部 `initialized: false`、`data` 为空结构 |
| 单模块清空隔离 | A `DELETE /api/workspace/calendar` | A 变为 `initialized: false`；B 的 calendar 节点 `node_b` 完好无损 |
| 整工作区清空隔离 | A `DELETE /api/workspace` | A 7 个模块全部 `initialized: false`（`cleared: 6`）；B 的数据完全不受影响 |
| 请求头校验矩阵 | curl 11 种取值 | 合法 ID 原样使用；`abc`（过短）、`has space here`、`bad;drop`、`a.b.c.d`、`../../etc/passwd`、65 位超长、无头、空头**全部回退 `default`**；64 位为合法上限 |
| 未知 section | `GET /api/workspace/unknown` | 404，提示可选值（行为未变） |
| 测试数据清理 | SQL 按 workspace_id 删除 | `test_user_a` / `test_user_b` / 64 位测试 ID 行全部删除，库中仅剩 `default` 7 行，`workspaceCount = 1` |

验证边界：本次仅做接口级（curl）隔离验证与前端静态检查，**未做浏览器端 E2E 测试（未安装 puppeteer）**，未做多进程压测。

### 6. 本次未做（边界）

- 未引入账号体系、未做跨设备同步：工作区 ID 存于浏览器 localStorage，换浏览器或清空站点数据即视为新用户；
- 未做工作区 ID 的服务端配额与过期清理（匿名 ID 无限增长问题），后续可加定期清理长期未访问的工作区；
- 未删除旧的规范化明细表（保留兼容），后续稳定运行一段时间后可考虑归档；
- 未读取、未打印 `backend/.env`；未运行任何可能泄露环境变量的命令。

### 7. 已知限制

- 匿名工作区 ID 本质是「持有即拥有」的凭据，不具备账号的找回能力；若 ID 泄露（如通过抓包），他人可读写该工作区数据。HTTPS 部署可大幅降低链路泄露风险；
- `default` 工作区是所有未携带合法请求头的请求的公共兜底空间，公网上几乎只会被旧客户端或探活脚本命中，但不应写入敏感数据；
- `payload` 为 JSON 列，若后续需要对某个字段做高频筛选或聚合，需要再抽取列或加生成列索引。

### 8. 下一步

1. 公网部署后用真实浏览器验证：两个不同浏览器（或隐身窗口）各自生成工作区 ID，确认互不可见；
2. 观察 `workspaceCount` 增长趋势，评估是否需要加入匿名工作区的过期清理策略；
3. 继续推进比赛材料与演示脚本。



---

## 2026-12-16 · v1.2.0 参赛最终版：一键多智能体全自动接力 + 路线图收官

开始前工作区位于 v1.1 提交 `67e314d`。本轮目标：在不改动无关模块的前提下，让评委在 20 秒内看到「三个智能体自动接力跑完闭环」，并消除首页路线图「未开始」的破绽。

### 0. 输入：本轮要求与自查发现

| 来源 | 具体反馈 / 发现 | 判定 |
| --- | --- | --- |
| 参赛要求 | 需要一个「一键体验」入口，串联三个智能体形成完整闭环 | 新增 Auto-Pipeline 编排组件 |
| 自查 | 首页路线图第六阶段仍显示「未开始」，线上看到会显得项目未收官 | 状态与摘要同步更新为「已完成」 |
| 自查 | 首次访问工作台为空时，指挥舱缺少明确的下一步引导 | 增加一行轻量引导提示（空数据时显示） |
| 约束 | 不安装 puppeteer、不读取 / 打印 `.env`、验证只跑 lint 与 build | 全部遵守 |

### 1. 设计判断（为什么这么改）

1. **演示价值优先于功能堆叠**：三个智能体原本需要用户手动在三个面板之间来回操作，评委难以在短时间内看到协同效果；一键接力把「手动三步」压成「一次点击 + 实时状态流」。
2. **必须真实调用而非假动画**：接力过程中的每一步都是真实的 `getAgentProvider()` 调用并写入工作台数据（解析记录 / 检查报告 / 对话记录），面板只负责状态可视化，不伪造产出。
3. **演示不能中断**：大模型超时、限流（429）、后端离线都会让演示卡死；因此完全复用现有双引擎降级，并在编排层再包一层 `ruleBasedAgentProvider` 兜底。
4. **只做精准新增**：不改动推荐算法、合规判定、规划生成与任何后端接口，本轮零后端逻辑变更（仅版本号）。

### 2. 新增：一键多智能体全自动接力（`src/components/assistant/PipelineRunner.tsx`）

入口位于 `/app/assistant` 顶部「多智能体协作工作台」卡片内（`AssistantPage.tsx` 仅新增一处 `<PipelineRunner />` 挂载与透传 props）。

| 环节 | 实现 | 展示文案 |
| --- | --- | --- |
| 入口 | 醒目按钮 + 说明「自动串联 3 个智能体（文档解析 → 合规评估 → 整改建议），使用内置脱敏虚构示例，约 10–25 秒体验完整闭环（严禁使用真实师生信息）」 | — |
| 展开与滚动 | 点击后展开「多智能体协同接力面板」，`useEffect` 触发 `scrollIntoView({ behavior: 'smooth' })`，容器带 `scroll-mt-20` 避免被顶栏遮挡 | — |
| 防重复点击 | 按钮 `disabled={running}` + `runningRef` 同步锁双重保护 | — |
| 步骤 1 | `provider.parseNotice({ text: SAMPLE_NOTICES[0].text, isSample: true })` → `saveNotice` | 「提取 X/8 个带原文溯源字段」 |
| 步骤 2 | 以上一步 `ParsedNotice` 为基准 `provider.checkCompliance({ notice, workText: SAMPLE_WORKS[0].text, … })` → `saveCheck` | 「符合 X / 部分符合 Y / 缺失 Z 项（完成度 P%）」 |
| 步骤 3 | 汇总第 2 步 `missing` / `partial` 维度构造针对性整改提问 → `provider.askAdvisor` → `appendMessages` | 「已生成整改策略与参考依据」 |
| 状态 | 每步独立 `pending / running / done`，执行中带 `Loader2` 动画，完成后绿勾 + 耗时（秒）+ 产出摘要 + 降级提示 | — |

容错链路：`hybridAgentProvider`（大模型优先、失败自动降级规则引擎）→ 编排层 `try / catch` 再次兜底 `ruleBasedAgentProvider`。任一环节失败都不会中断后续接力。

### 3. 接力完成后的「多智能体协同诊断总览卡」

- 醒目展示：**总耗时**、**驱动引擎**（按三步 `generator` 推导：全 llm → 「DeepSeek 大模型」；全 rule → 「规则引擎保底」；混合 → 「DeepSeek 大模型 + 规则引擎保底」）；
- 核心产出摘要三栏：① 提取字段（found/total + 已提取字段名）；② 合规完成度（完成度 % + 检出缺失项与待完善项名称）；③ 整改要点（取顾问回答前两个分节要点）；
- 3 个快捷联动按钮：「查看原文溯源报告 →」（切智能体 1）、「查看逐项合规详情 →」（切智能体 2）、「查看整改建议对话 →」（切智能体 3）；
- 缺失项导入规划：复用 `TaskImportPanel`（`stage="polish"`，与智能体 2 同口径、按标题去重）；已有规划时一键导入，尚无规划时组件自动引导前往 `/app/planning`。

### 4. 路线图收官与首次访问引导

| 文件 | 改动 |
| --- | --- |
| `src/config/site.ts` | `SITE.version` → `1.2.0`；`SITE.stage` → 「v1.2 · 多智能体正式版」；ROADMAP 第六阶段状态「未开始」→「已完成」，摘要改为「已完成公网 HTTPS 部署、多用户匿名空间隔离、同学内测反馈打磨与多智能体一键接力升级。」（六个阶段全部已完成） |
| `backend/main.py` | FastAPI 应用版本 `1.1.0` → `1.2.0`，与前端对齐（仅版本号，无接口变更） |
| `src/pages/app/AppOverviewPage.tsx` | 新增 `isEmptyWorkspace` 判定（通知 / 检查 / 对话 / 档案 / 项目 / 规划 / 日历节点 / 备赛计划均为空）；为空时在指挥舱「一键加载全套脱敏演示数据」按钮附近展示引导提示「首次访问？点此一键加载脱敏演示数据，或前往 AI 备赛助手体验多智能体全自动接力。」，有数据后自动隐藏 |

### 5. 版本与验证

| 项目 | 结果 |
| --- | --- |
| `src/config/site.ts` / `backend/main.py` | 版本统一为 `1.2.0`；`SITE.stage` = 「v1.2 · 多智能体正式版」 |
| `npm run lint`（oxlint） | **0 warnings / 0 errors**（91 个文件 / 116 条规则） |
| `npm run build`（`tsc -b && vite build`） | 通过；主包 383.52 kB（gzip 120.79 kB），`AssistantPage` 64.29 kB（gzip 16.37 kB），其余页面各自成包，**无超大单文件警告** |

说明：按本轮要求，验证阶段只执行 lint 与 build，**未安装 puppeteer、未编写无头浏览器脚本、未读取或打印 `backend/.env`**；接力面板的交互与耗时待用户实机验收。

### 6. 本次未做（边界）

- 未修改任何后端接口与业务逻辑（推荐算法、合规判定、规划生成、匿名工作区隔离均未改动）；
- 未新增第三方依赖；未引入图表库；
- 平台仍不录入、不推测主办方官方报名 / 比赛时间与获奖结果；接力全程使用内置脱敏虚构示例，严禁真实师生信息。
