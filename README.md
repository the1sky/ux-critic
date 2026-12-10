# ux-critic

**给 AI Agent 用的高品味「挑刺型」体验与设计审查工具。**

不只抓假死、溢出、废话文案、假控件和 AI 模板味，更强调 **「保创意，只修副作用」**——帮你的好创意跑稳跑精致，绝不把有辨识度的设计磨平成千篇一律的通用模板。

- **对人只需说一句话**：默认全检查，无需记任何 CLI 命令。
- **双模式自适应**：支持 Antigravity (`agy`) / Codex / Claude Code / Cursor；装 CLI 自动启用 Playwright 真机与源码探针，不装 CLI 也能纯 Skill 独立工作。
- **纯 Node.js（20+）**：零 Python 依赖，零原生编译。
- **事前创意搭档**：[`ux-taste`](https://github.com/the1sky/ux-taste)（动工前结合业务与代码库做感官转译定调、生成可点击风格试衣间，共享品味记忆并自动交棒 `data-ux-keep`）。

---

## 30 秒上手

### 1. 一键安装（CLI + Agent Skill + 个人品味档案）

```bash
npm install -g github:the1sky/ux-critic && ux-critic setup --no-browser
```

> 默认自动安装 Skill 到 `~/.agents/skills/` 与 `~/.gemini/config/skills/`（同时检测并同步 Codex / Claude / Cursor），并初始化个人品味档案 `~/.ux-critic/taste_profile.toml`（已有配置绝不覆盖）。  
> 本机没有 Chrome 时去掉 `--no-browser` 即可自动安装 Playwright Chromium。

<details>
<summary>其他安装方式（curl 一行安装 / 让 Agent 自己装）</summary>

- **curl 一行安装**：
  ```bash
  curl -fsSL https://raw.githubusercontent.com/the1sky/ux-critic/main/install.sh | bash
  ```
- **直接让你的 AI Agent 装**：
  > 帮我运行 `npm install -g github:the1sky/ux-critic && ux-critic setup --no-browser` 安装 ux-critic，以后我让你检查产品体验时，优先用 ux-critic 做全检查。
- **装给所有常见 Agent**：`ux-critic setup --agent all --no-browser`

</details>

### 2. 直接跟 Agent 说话

**默认全检查**（不限定范围时，自动跑完体验、审美、去 AI 味、删字、逻辑闭环全套）：

| 场景 | 直接怎么说 |
| :--- | :--- |
| **本地网页 / 线上站点** | `用 ux-critic 检查一下 http://localhost:3000 的体验` |
| **当前代码仓库** | `用 ux-critic 全面审查当前项目，挑出体验、审美、多余文字和逻辑断层` |
| **桌面 App / 模拟器** | `用 ux-critic 配合 Computer Use 评测桌面上的 <App 名称>` |
| **静态截图 / 设计稿** | `用 ux-critic 帮我挑刺这张界面截图` |

**按需查单项**（只有明确说明时才裁剪范围）：
- `用 ux-critic 只检查这个页面有没有多余或重复文字，给我删字清单`
- `用 ux-critic 只检查逻辑连贯性、假控件和刷新持久化`
- `用 ux-critic 只查移动端 375px 适配和表单边界`

---

## 它会查什么？

所有审查先按 **5 轴产品语境 + 界面模态**（`persuade` / `operate` / `read` / `experience`）自动校准尺子，绝不拿 C 端落地页标准乱喷高频 B 端后台。

| 审查维度 | 重点抓什么真问题 | 反教条 / 防误杀原则 |
| :--- | :--- | :--- |
| **✨ 创意灵魂锁定** | 挑刺前先识别 2–4 个最值得保留的创意亮点（配色光影、构图、动效） | **DO NOT FLATTEN**：只修副作用，绝不改回平庸白板 |
| **⚡ 交互、边界与动效** | 150ms 假死、连点重提、375px 溢出、面板硬挂载瞬移、高频控件拖沓、`reduced-motion` | 区分高频工具按钮（≤250ms）与仪式感特色动效 |
| **🎨 审美、材质与工艺** | 双主题与同辈选中态割裂、毛玻璃叠底对比度塌陷、壳内容比、同心圆角、`tabular-nums` | 标杆只学秩序与工艺不抄皮肤；毛玻璃补底膜不删材质 |
| **🤖 去 AI 味 (Unslop)** | 紫蓝发光渐变、卡片套卡片、`01 //` 编号、假 `LIVE` 点、Emoji 充当图标、AI 营销套话 | 强制 Swap Test，严格区分“廉价模板”与“原创美学” |
| **✍️ 删字测试 (Copy)** | 复读机副标题、Botsplaining 保姆引导、Label/Placeholder 复读、同屏重复文案 | **防误删红线**：绝不删可见 `<label>`、高危提示与格式约束 |
| **🔗 逻辑闭环 (Flow)** | 空 `onClick`、死链 `href="#"`、TODO 弹窗、0 选中亮批量删除、计数打架、刷新丢数据 | 实测 1–3 条端到端主链路，抓“看起来有、点起来空” |
| **🧠 AI 原生交互** *(条件)* | 黑盒转圈缺步骤、自动覆盖缺 Diff/Undo、孤岛聊天球 / 纯文本墙、流式 CLS 抖动 | **仅含 AI 功能的页面触发**，普通非 AI 页面零误报 |

---

## 为什么越用越顺手？

### 1. 保创意，只修副作用（支持代码免死金牌）
修复阶段默认实行**两段式权限**：体验硬伤（假死、溢出、假控件、对比度不可读）直接修；凡涉及创意配色、材质光影、非常规排版或特色动效的改动，严禁擅自改平，必须给出 **「方案 A：保创意 + 修副作用」vs「方案 B：克制收敛版」** 由你拍板。

也可以直接在代码里标记创意保护区（探针与 CI 自动放行风格/Token 警报，但仍严抓功能 Bug 与无障碍底线）：

```html
<!-- HTML / JSX 运行时保护 -->
<section data-ux-keep="品牌极光光影与仪式感动效，仅查可读性与移动端溢出">...</section>
```

```css
/* CSS / TSX 静态保护（也支持单行 // ux-critic-keep） */
/* ux-critic-keep-start: 英雄区氛围材质 */
.hero-aurora { background: linear-gradient(135deg, #4f46e5, #9333ea); }
/* ux-critic-keep-end */
```

### 2. 看得见的「改前 vs 改后」
- **离线可视化报告 (`report.html`)**：内嵌实拍截图与红框标注、浅/暗主题切换、删字红绿 Diff、链路闭环表与严重度筛选。
- **交互式预演 HTML**：遇到视觉、双主题、景深或动效问题时，默认生成可点击的「改前 vs 改后」单文件对比页，带方案 A/B 切换，点选拍板后再改正式代码。

### 3. 越用越懂你的品味飞轮
你无需手动编辑配置文件。只要你在对话中拍板了偏好（例如“保留这个微景深，别压扁”或“这个创意光影别动”），Agent 会自动将其沉淀到 **`~/.ux-critic/taste_profile.toml`**，下次评审自动生效；随时可一句话撤销。

### 4. 多轮打磨不改坏（自动回归守卫 + 收敛即止）
- **自动比对上一轮**：对同一目标第 2 轮起运行 `ux-critic audit`，自动对比上一轮红旗、DOM 指标与截图像素差异——一旦把之前修好的点改坏，立即置顶 **`🚨 REGRESSION`** 报警；
- **收敛即止、不硬凑刺**：实测 0 个 P0/P1 且零回归时直接建议停手通过，并锁定上一轮决策防止左右互搏。

### 5. 可接入 GitHub PR / CI 门禁
通过 `ux-critic ci` 将设计规范与体验底线接入流水线：
- **Design Token 逃逸扫描**：量化硬编码 `#hex`、Tailwind 任意魔法值（`p-[13px]` / `text-[#3b82f6]`）与重度弥散阴影逃逸率（自动放行 `tokens.css`、`bg-[var(--...)]` 与 `ux-critic-keep`）；
- **增量阻断不卡历史债**：对比 `--base-url` / `--base-src` 计算多视口视觉像素差异，**仅阻断本 PR 新增高危违例**，并自动生成 Sticky PR 审查评论。

```bash
# 一键在当前项目生成 .github/workflows/ux-critic.yml
ux-critic ci --init-workflow
```

---

<details>
<summary>进阶：可选协同 Skill（装了自动优先联动，不装也能独立用）</summary>

`ux-critic` 单装即可完成全部检查；若本机安装了以下原生 Skill，评审与修复时会自动探测并优先加载：

| 推荐度 | Skill | 擅长领域 | 仓库 |
| :--- | :--- | :--- | :--- |
| ⭐ 推荐 | **`impeccable`** | 整体审美评估、设计系统与布局重构 | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) |
| ⭐ 推荐 | **`unslop-ui`** | 手术刀式裁剪 AI 页面冗余文字与装饰 | [felipebasurto/unslop-ui](https://github.com/felipebasurto/unslop-ui) |
| ➕ 可选 | **`unslop`** | 重度 AI 模板页的分层视觉翻新 | [heydamir/unslop](https://github.com/heydamir/unslop) |
| ➕ 可选 | **`ux-writing` / `stop-slop-zh`** | 微文案与中文去废话改写 | [content-designer/ux-writing-skill](https://github.com/content-designer/ux-writing-skill) |

</details>

<details>
<summary>进阶：开发者手动 CLI / CI 命令与本地开发</summary>

```bash
# 一行全检（多视口截屏 + DOM/审美/AI味/删字/逻辑/Calm UI/动效/Token 探针 + MD/JSON/HTML 报告）
ux-critic audit localhost:3000 --preset saas --src ./src

# 用内置缺陷示例页试跑
ux-critic audit demo/flawed_saas.html --preset saas --src demo/flawed_saas.html

# PR / CI 门禁（支持基线对比 + 视觉 Diff + 输出 Markdown PR 评论）
ux-critic ci --src ./src --url http://localhost:3000 --base-url https://staging.example.com \
  --max-token-escape-rate 20 --comment-out ux-critic-pr-comment.md

# 个人品味档案管理
ux-critic taste show
ux-critic taste learn --title "信息卡景深" --rejected "压成灰块" --preferred "保留轻边与微阴影" --why "双主题层次清晰"
ux-critic taste forget TASTE-001

# 项目级品味契约（可选）：在项目根目录放置 .ux-critic.toml，参考 .ux-critic.example.toml

# 无 DOM 像素探针（桌面 App / 截图）
ux-critic visual diff before.png after.png --out diff.png
ux-critic visual contrast screen.png --box 120,420,260,36
ux-critic visual crop screen.png --box 120,420,260,36 --out zoom.png --scale 2
```

本地开发与测试：
```bash
git clone https://github.com/the1sky/ux-critic.git && cd ux-critic
npm install && npm test
```

</details>

---

## Credits
Inspired by [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (Apache 2.0), [heydamir/unslop](https://github.com/heydamir/unslop) (CC BY 4.0), [felipebasurto/unslop-ui](https://github.com/felipebasurto/unslop-ui), and [content-designer/ux-writing-skill](https://github.com/content-designer/ux-writing-skill).
