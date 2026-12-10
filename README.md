# ux-critic

> **专给 AI Agent 使用的高品味「挑刺型」用户体验、整体审美（Impeccable）、去 AI 味（Unslop）、文案精简（删字测试）与逻辑连贯性审查工具**
>
> **默认全检查，对人只需要说一句话**；既可作为独立 Agent Skill 开箱即用，也可搭配轻量纯 Node CLI 提供真实浏览器多视口截屏、DOM/AI 味/冗余文案/逻辑断层硬探针与无 DOM 像素分析。

---

## 一键安装（纯 Node.js，零 Python 依赖）

> 环境要求：Node.js **20+**

### 方式 1：一行命令装好 CLI + Skill（自动装给 Antigravity `agy` / Codex / Claude Code / Cursor）

```bash
npm install -g github:the1sky/ux-critic && ux-critic setup
```

> - 默认自动安装 Skill 到 **`~/.agents/skills/ux-critic`** 与 **Antigravity (`agy`: `~/.gemini/config/skills/ux-critic`)**，并自动同步检测到的 `~/.gemini/antigravity`、`~/.codex`、`~/.claude`、`~/.cursor`，同时默认初始化带模板内容的个人品味档案 **`~/.ux-critic/taste_profile.toml`**（已存在时绝不覆盖你的自定义修改）。
> - 本机已有 Google Chrome 或只想用 Computer Use / 纯 Skill 模式？加 `--no-browser` 跳过 Chromium 下载（Web 探针会自动回退使用本机 Chrome）：
>   ```bash
>   npm install -g github:the1sky/ux-critic && ux-critic setup --no-browser
>   ```
> - 想一次装给所有常见 Agent：`ux-critic setup --agent all`

### 方式 2：一行 `curl | bash`

```bash
curl -fsSL https://raw.githubusercontent.com/the1sky/ux-critic/main/install.sh | bash
```

### 方式 3：一句话甩给你的 AI Agent 自己装

> 请帮我运行 `npm install -g github:the1sky/ux-critic && ux-critic setup --no-browser` 安装 ux-critic，以后我让你检查产品体验时，优先使用 ux-critic Skill 帮我做全检查。

<details>
<summary>可选增强：搭配 4 个专业协同 Skill（不装也能直接用，装了评审与修复时自动优先联动）</summary>

`ux-critic` 单装即可通过内置标准完成 6 轨全检查。如果你希望让 Agent 在**大面积审美重构、彻底去 AI 味、批量删减多余 UI 文字**时质量再上一档，可以按优先级选装以下本机 Skill（装到 `~/.gemini/config/skills/` 或 `~/.agents/skills/` 后，`ux-critic` 会自动探测并优先加载）：

| 推荐度 | 协同 Skill | 擅长领域 | 仓库地址 |
| :--- | :--- | :--- | :--- |
| ⭐ **最推荐** | **`impeccable`** | 整体审美评估、设计系统/Token 与视觉布局重构 | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) |
| ⭐ **最推荐** | **`unslop-ui`** | 手术刀式裁剪 AI 页面多余/复读文字、Botsplaining 与无用装饰 | [felipebasurto/unslop-ui](https://github.com/felipebasurto/unslop-ui) |
| ➕ **按需选装** | **`unslop`** | 整页重度 AI 模板的 9-pass 分层视觉翻新与 Swap Test | [heydamir/unslop](https://github.com/heydamir/unslop) |
| ➕ **按需选装** | **`ux-writing` / `stop-slop-zh`** | 微文案、报错/空态引导与中文去废话改写 | [content-designer/ux-writing-skill](https://github.com/content-designer/ux-writing-skill) |

> 也可以直接让你的 Agent 帮你装，例如：“帮我把 `pbakaus/impeccable` 和 `felipebasurto/unslop-ui` 装到我的全局 skills 目录，之后和 `ux-critic` 联动使用。”

</details>

---

## 用法（对人只需要说一句话）

装好 Skill 后，**你不需要记任何 CLI 命令或参数**，直接跟你的 Agent（Antigravity `agy` / Codex / Claude Code / Cursor）正常说话即可：

### 默认模式：全检查（不特殊说明，6 大板块全开）
只要发一句自然语言，Agent 会自动完成 **① 5 轴语境 + 界面模态审题 → ② 交互与边界挑刺 → ③ 🎨 整体审美评估（Impeccable）→ ④ 🤖 AI 味体检（Unslop + Swap Test）→ ⑤ ✍️ 文字精简与去冗余（删字测试）→ ⑥ 🔗 逻辑连贯性与任务闭环（端到端走查 + 假控件/持久化核查）**，输出带证据链、双层 Why、删字清单、链路核对表和 Quick Win / Ideal Fix 的完整报告：

- **测网页 / 本地开发页**：
  > 用 `ux-critic` 帮我检查一下 `http://localhost:3000` 的体验。
- **测当前正在写的项目（连带扫描源码）**：
  > 用 `ux-critic` 检查当前项目，把体验、审美、AI 味、多余文字和流程逻辑断层都挑出来，给我 Why 和改法。
- **测桌面 App / 手机模拟器（搭配 Computer Use）**：
  > 用 `ux-critic` 帮我评测桌面上的 `<App 名称>` 的体验。
- **直接发一张截图 / 设计稿**：
  > 用 `ux-critic` 帮我挑刺这张界面截图。

### 按需裁剪：只有明确说明时，才只查单项
- > 用 `ux-critic` **只检查**这个项目的逻辑连贯性、假功能壳子和刷新持久化。
- > 用 `ux-critic` **只检查**这个页面有没有多余/重复文字，给我一份删字清单。
- > 用 `ux-critic` **只检查**这个页面有没有 AI 味，给我去味建议。
- > 用 `ux-critic` **只评估**整体审美，给出具体设计调整方向。
- > 用 `ux-critic` **只测** 375px 移动端适配和表单边界报错。

> **无 CLI 也能用**：即使某个 Agent 环境没有终端或未安装全局 CLI，`ux-critic` Skill 也会自动无缝降级，直接调度宿主 Agent 自身的浏览器 / Computer Use / 看图 / 读代码能力按同一套高品味标准完成全检查；若本机装了 CLI，Skill 会自动在后台静默调用探针补齐多视口红框截图、150ms 帧差分和 DOM/AI 味/冗余文案/逻辑连贯性硬数据。

---

## 核心能力

1. **三层品味透镜 + 界面模态（绝不拿一把尺子量所有产品）**
   - **Layer 1 · 普适体验底线**：150ms 即时反馈、容错零数据丢失、可读性与视觉完整性、诚实交互承诺、边界态兜底。
   - **Layer 2 · 5 轴语境 + Impeccable 界面模态**：自动推断熟手度 / 使用频次 / 操作风险 / 核心诉求 / 设备场景 + 界面模态（`persuade` / `operate` / `read` / `experience`），避免拿 C 端落地页标准乱喷高频 B 端后台。
   - **Layer 3 · 项目级品味契约（可选 `.ux-critic.toml`）**：在被测项目根目录放一份 [`.ux-critic.example.toml`](.ux-critic.example.toml)，声明团队雷区与 **有意取舍白名单（`intentional_tradeoffs`）**。
2. **整体审美（Impeccable）+ 动态动效 + AI 味（Unslop）+ 文字精简（删字测试）+ 逻辑连贯性（Flow Coherence）**
   - **整体审美、双主题与空间景深**：按界面模态评估字阶对比、色彩克制、留白韵律与空间景深（禁止机械扁平化压死悬浮信息层）；支持跨文件扫描**同容器选中态分裂（`THEME-ACTIVE-STATE-SPLIT`）**、**未定义 CSS Token 静默回退（`THEME-UNDEFINED-CSS-TOKEN`）**及**条件硬挂载面板动效缺失（`missing_transition_motion`）**，并可桥接本机 `impeccable detect`。
   - **AI 味专项**：Playwright 探针无需源码即可扫描紫蓝渐变、彩色发光阴影、卡片套卡片、大写 eyebrow、`01 //` 装饰编号、假 `LIVE` 徽章、Emoji 充当图标、中英文 AI 套话，并强制执行 **Swap Test（换名测试）**。
   - **文字精简与去冗余（删字测试）**：自动扫描复读机副标题（Echo Subtitles）、保姆式废话引导（Botsplaining）、Label/Placeholder 复读、重复文案块与装饰性双语标签，逐条给出“删除/精简/改写”对照表；同时内置**防误删红线**（严禁删可见表单 `<label>`、高风险后果警告、格式限制与无障碍名称）。
   - **逻辑连贯性与任务闭环（Flow Coherence）**：静态源码 + 运行时双探针自动捕捉死链入口、空壳事件处理器（`onClick={() => {}}` / `TODO` 弹窗）、0 选中可点批量操作、计数徽章与列表条数冲突以及提交后刷新（`reload`）数据蒸发；配合 Agent 跑通 1–3 条核心主链路，揪出跨屏状态脱节、术语分裂与流程死胡同。
   - **Calm UI 材质、现代排版与动效物理探针**：Playwright 实测毛玻璃浮层叠在图片/渐变/表格上的文字可读性风险（`GLASS-LEGIBILITY-HAZARD`）、首屏持续跳动动画与冷启动遮罩噪音（`CALM-UI-NOISE`）、375px 大标题真实溢出/过紧行高/异常折行（`FLUID-TYPE-BREAK`，不教条强迫 `clamp()`）、高频交互控件 `> 300ms` 拖沓动效或过度回弹（`SLUGGISH-MICRO-INTERACTION`），以及真实 `prefers-reduced-motion: reduce` 模拟收敛验证（`REDUCED-MOTION-RESPECT`）。
   - **🧠 条件触发 · AI 原生交互轨（AI-Native UX）**：仅当被测产品包含 AI 对话 / Copilot / Agent / AI 生成能力时自动启用（普通非 AI 页面零误报），专查黑盒转圈缺步骤（`GLASS-BOX-AI`）、自动写入缺 Diff/Undo 护栏（`AI-GUARDRAIL-MISSING`）、孤岛聊天球或无行内动作纯文本墙（`CHAT-ISOLATION-SMELL`）以及真实 `PerformanceObserver` 流式布局偏移（`STREAMING-CLS`）。
3. **本机原生协同技能优先联动（4 槽位自动探测）**
   - 评审与修复前自动探测本机已安装的 **`impeccable`**、**`unslop`**（视觉重设计）、**`unslop-ui`**（`felipebasurto/unslop-ui`，专注手术刀式裁剪 UI 冗余文案）及 **`ux-writing` / `stop-slop-zh`**（微文案/中文去废话），存在即强制优先加载原生 Skill，未安装则自动用内置标准兜底。
4. **双驱动真机采集（Web Playwright + Computer Use 像素探针）**
   - Web 端自动抓 Desktop (`1440×900`) + Mobile (`375×812`) 干净图 / Set-of-Mark 红框图、DOM 工艺体检与边界折磨（键盘焦点环、超长文本、150ms 提交假死、刷新持久化、`prefers-reduced-motion` 模拟）；
   - 桌面 App / 原生模拟器端由纯 JS `pngjs`（零原生编译）提供无 DOM 帧差分、局部 WCAG 对比度实测与 2× 放大标注。
5. **可视化报告 (`report.html`) + 交互式「改前 vs 改后」双方案预演**
   - `ux-critic audit` 与 `ux-critic report render` 自动生成离线可打开的 **`report.html`**（内嵌实拍截图放大预览、浅/暗主题切换、红绿删字 Diff、链路状态表、AI 交互体检卡与严重度筛选）；
   - 面对视觉、双主题、景深、删字、动效或交互反馈问题时，Skill 默认同步生成**可上手点击的「改前 Before vs 改后 After」单文件交互预演 HTML**；遇到审美路线分歧时提供 **`方案 A` vs `方案 B`** 双气质对照供你直接点选。
6. **90+ 品味飞轮：个人品味档案 + 世界级标杆解剖 + 结构减法与微观工艺**
   - **`~/.ux-critic/taste_profile.toml`**：安装时自动初始化模板档案，在评审拍板或 UI 调整中由 Agent 自动隐式沉淀你的审美刻度、雷区与拍板正反例（支持 `ux-critic taste show|learn|forget`），越用越贴合你的真实品味；
   - **标杆对标与结构减法**：按界面模态对标 Linear / Things 3 / Raycast / Stripe 等标杆结构原则，强制给出结构级减法建议，并自动探测首屏壳内容比（`chrome_area_ratio`）、同心圆角几何与数字 `tabular-nums`。
7. **🛡️ 工程化 Design Token 治理与 GitHub PR / CI 门禁（`ux-critic ci`）**
   - **硬编码样式逃逸探针（`TOKEN-ESCAPE-VIOLATION`）**：在 `--src` 扫描中精准捕获绕过 Design Tokens 的野生样式（组件内硬编码 `#hex` 色值、Tailwind 任意魔法值如 `p-[13px]` / `text-[#3b82f6]`、重度弥散阴影 `shadow-2xl` / `blur ≥ 36px`；自动放行 `:root` / `tokens.css` 变量定义、`bg-[var(--...)]` 合法 Token 引用及 `/* ux-critic-keep */` 创意保护区），输出可量化的 **Token 逃逸率（`token_escape_rate_pct`）**；
   - **PR / CI 自动化门禁（`ux-critic ci`）**：支持对比 `--base-url` / `--base-src` / `--base-report`，仅阻断本 PR **新增**高危 UX/流程/Token 违例（不被历史债卡死），计算多视口截图像素差异，并自动生成带 Sticky Comment 标记的 Markdown PR 审查评论；一行 `ux-critic ci --init-workflow` 即可在项目中生成开箱即用的 `.github/workflows/ux-critic.yml`（模板见 [templates/ux-critic-ci.yml](templates/ux-critic-ci.yml)）。
8. **✨ 创意保护与反平庸护栏（DO NOT FLATTEN — 保创意、只修副作用）**
   - **Step 0.5 灵魂锁定**：每次挑刺与改代码前先列出 2–4 个最值得保留的创意亮点（独特配色/材质光影、非常规排版构图、特色仪式感动效），并强制通过**反平庸均值回归自检**，绝不把有辨识度的创意改造成千篇一律的 Linear / shadcn 克隆体；
   - **两段式修复权限**：体验硬伤（假死/溢出/假控件/对比度不可读）直接修；触及创意表达的调整必须给出「**方案 A：保创意 + 修副作用**」vs「方案 B：克制收敛版」双方案对比由你拍板；
   - **代码/DOM 创意免死金牌**：支持给创意区块加 `data-ux-keep="说明"` 或 `/* ux-critic-keep */`（及 `/* ux-critic-keep-start */ ... /* ux-critic-keep-end */`），探针与 CI 自动放行风格/Token 误报，但仍守住功能假死、水平溢出与无障碍底线。

---

<details>
<summary>进阶：开发者手动 CLI / CI 脚本调用</summary>

```bash
# 一行跑完：建会话 + 多视口截屏 + DOM/审美/AI味/冗余文案/逻辑连贯性/Calm UI/动效物理/AI原生交互/Token治理探针 + 边界折磨 + 出 MD/JSON/HTML 报告
ux-critic audit localhost:3000 --preset saas --src ./src

# PR / CI 自动化门禁（支持对比 base 分支截图差异与新增违例、输出 PR Markdown 评论）：
ux-critic ci --src ./src --url http://localhost:3000 --base-url https://staging.example.com --max-token-escape-rate 20 --comment-out ux-critic-pr-comment.md
ux-critic ci --init-workflow   # 自动生成 .github/workflows/ux-critic.yml

# 个人品味记忆档案（越用越懂你的品味）：
ux-critic taste init
ux-critic taste show
ux-critic taste learn --title "信息卡景深" --rejected "教条 flat 压成灰块" --preferred "侧栏沉稳、独立卡片保留微悬浮景深" --why "双主题下层次清晰"
ux-critic taste forget TASTE-001

# 5 个内置预设：saas | landing | console | consumer | docs
# 演练页面试跑：
ux-critic audit demo/flawed_saas.html --preset saas --src demo/flawed_saas.html

# 后续命令均可省略 <session_id>（默认作用于最新一次会话）：
ux-critic assess aesthetic --file aesthetic.json
ux-critic assess unslop --file unslop.json
ux-critic assess copy --file copy.json
ux-critic assess flow --file flow.json
ux-critic assess ai --file ai_native.json
ux-critic finding add --file finding.json
ux-critic finding lint
ux-critic report render

# 无 DOM 像素探针（配合 Computer Use）：
ux-critic visual diff before.png after.png --out diff.png
ux-critic visual contrast screen.png --box 120,420,260,36
ux-critic visual crop screen.png --box 120,420,260,36 --out zoom.png --scale 2 --highlight-out callout.png --label "UX-001"
```

本地开发与测试：
```bash
git clone https://github.com/the1sky/ux-critic.git
cd ux-critic
npm install
npm test
```

</details>

---

## Credits
- Holistic aesthetic surface modes & design vocabulary inspired by [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (Apache 2.0).
- AI slop detection tells, Swap Test & pass-based remediation inspired by [heydamir/unslop](https://github.com/heydamir/unslop) (CC BY 4.0).
- Surgical UI copy pruning & anti-over-deletion guardrails inspired by [felipebasurto/unslop-ui](https://github.com/felipebasurto/unslop-ui) and [content-designer/ux-writing-skill](https://github.com/content-designer/ux-writing-skill).
