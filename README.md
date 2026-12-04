# ux-critic

> **专给 AI Agent 使用的高品味「挑刺型」用户体验审查引擎（纯 Node.js / TypeScript + Playwright + Agent Skill，零原生编译依赖）**
>
> 像一位既懂产品品味、又爱破坏性挑刺的资深体验测试同学，支持 **Playwright Web 自动探针** 与 **Computer Use 跨应用协同评测（Desktop / Mobile Simulator / Native App）**，输出有铁证支撑的 **What / Why / How** 审查报告。

---

## 一键安装（纯 Node.js，零 Python 依赖）

> 环境要求：Node.js **20+**

### 方式 1：`npm install -g` 直接安装（推荐）

```bash
npm install -g github:the1sky/ux-critic && ux-critic setup
```

> - `ux-critic setup` 会默认将 `ux-critic` Agent Skill 安装到 **`~/.agents/skills/ux-critic`** 与 **Antigravity (`agy`: `~/.gemini/config/skills/ux-critic`)**（若存在旧版 `~/.gemini/antigravity` 及 `~/.codex` / `~/.claude` / `~/.cursor` 也会自动同步安装），同时按需安装 Playwright Chromium。
> - 本机已有 Google Chrome 或只用 Computer Use 无 DOM 探针？可直接跳过浏览器下载（Web 探针会自动回退使用本机 Chrome）：
>   ```bash
>   ux-critic setup --no-browser
>   ```
> - 一次装给所有常见 Agent（Antigravity `agy` / Codex / Claude Code / Cursor / Agents）：
>   ```bash
>   ux-critic setup --agent all
>   ```

### 方式 2：一行 `curl | bash` 全自动装好（CLI + Skill + Chromium）

```bash
curl -fsSL https://raw.githubusercontent.com/the1sky/ux-critic/main/install.sh | bash
```

### 方式 3：一句话甩给你的 AI Agent 自己装

直接把下面这句话发给 **Codex / Claude Code / Cursor / Antigravity**：

> 请帮我运行 `npm install -g github:the1sky/ux-critic && ux-critic setup` 安装 ux-critic，以后我让你检查产品体验时，优先使用 ux-critic Skill 帮我挑刺并给出 Why 和修改建议。

### 方式 4：免全局安装直接试用（`npx`）

```bash
npx github:the1sky/ux-critic --help
```

<details>
<summary>源码本地开发</summary>

```bash
git clone https://github.com/the1sky/ux-critic.git
cd ux-critic
npm install
npm test
npm link
```

</details>

---

## 核心特性

1. **三层品味透镜 + 界面模态（拒绝一把尺子量所有产品）**
   - **Layer 1 · 普适体验底线**：150ms 即时反馈、容错零数据丢失、可读性与视觉完整性、诚实交互承诺、边界态体面兜底。
   - **Layer 2 · 5 轴动态语境 + Impeccable 界面模态（Stage 0 审题）**：沿 *用户熟手度 / 使用频次 / 操作风险 / 核心诉求 / 设备场景* 5 轴 + *界面模态 (`persuade / operate / read / experience`)* 动态调整评审标准与防误诊提醒。
   - **Layer 3 · 项目级品味契约（`.ux-critic.toml`）**：可选声明本项目的目标人群、个人雷区（`pet_peeves`）以及 **有意取舍白名单（`intentional_tradeoffs`）**。
2. **整体审美（Impeccable）+ AI 味专项检测（Unslop + Swap Test）**
   - **整体审美轨道**：按界面模态评估字阶对比、色彩克制、空间韵律与视觉噪音，输出精准设计动作词汇（`distill / quieter / bolder / polish / clarify / delight`）；支持 `ux-critic code detect` 扫描源码并自动桥接本机 `impeccable detect`。
   - **AI 味运行时硬探针**：Playwright 无需源码即可在任意线上页面自动抓出紫蓝渐变、彩色发光阴影、卡片套卡片、装饰性大写 eyebrow、`01 //` 编号、假 `LIVE` 徽章、Emoji 充当图标、中英文 AI 营销套话（赋能/闭环/Seamless/Supercharge 等），配合 **Swap Test（换名测试）** 与 Unslop 分层改造顺序给出具体去 AI 味建议。
3. **双驱动真机采集（原生 Node Playwright + 零原生依赖纯 JS 视觉探针）**
   - **Web 模式（Playwright Driver）**：一键抓取 Desktop (`1440×900`) + Mobile (`375×812`) 干净图 / 全页图 / Set-of-Mark 元素标号图、DOM 工艺指标与自动化破坏性折磨；支持自动回退使用本机已安装的 Google Chrome。
   - **全应用模式（Computer Use 协同 + 无 DOM 像素探针）**：配合 Codex / Claude / Antigravity Computer Use 评测桌面端、Electron、iOS/Android 模拟器或原生 App，基于纯 JS `pngjs` 提供 `visual diff`、`visual contrast` 与 `visual crop`。
4. **毒舌质量检查器（Critique Linter） & 双视图报告**
   - 确定性拦截“整体简洁美观 / 建议优化体验”等空话；强制校验 **证据链 + 双层 Why + Quick Win / Ideal Fix + 验收断言**。
   - `report.md`（带 Stage 0 尺子、🎨 整体审美诊断卡、🤖 AI 味体检卡与证据链）+ `report.json`（含 `verification_checklist`，方便下游 Coding Agent 闭环修复）。

---

## 快速上手

### 1. 评测 Web 应用（体验 + 审美 + AI 味全链路）

```bash
# Stage 0: 启动会话并校准 5 轴产品语境与界面模态
ux-critic session init \
  --target "http://localhost:3000" \
  --platform web \
  --surface-mode operate \
  --summary "面向小团队的每日高频项目管理工作台" \
  --target-user "产品经理与全栈工程师" \
  --axis-expertise 3 --axis-frequency 5 --axis-risk 2 --axis-intent 1 --axis-mobility 3

# Stage 1-3: 多视口截屏 + Set-of-Mark 标号 + DOM/AI 味/审美探针 + 破坏性折磨
ux-critic web probe <session_id> --viewports desktop,mobile --torture

# (可选) 若有本地前端源码，跑静态 AI 味扫描 + 自动联动本机 `impeccable detect`
ux-critic code detect <session_id> --src ./src

# Stage 4: 录入整体审美 (Impeccable) / AI 味 (Unslop) 卡片 + 逐条 Finding 过 Linter + 生成双视图报告
ux-critic assess aesthetic <session_id> --file aesthetic.json
ux-critic assess unslop <session_id> --file unslop.json
ux-critic finding add <session_id> --file finding.json
ux-critic finding lint <session_id>
ux-critic report render <session_id>
```

> 仓库自带一个包含典型体验缺陷与 AI 味特征的演练页面 [`demo/flawed_saas.html`](demo/flawed_saas.html)，可直接用来试跑。

### 2. 评测桌面 App / 原生移动模拟器（搭配 Computer Use）

完整协同协议见 [`skill/references/computer_use_protocol.md`](skill/references/computer_use_protocol.md)：

```bash
# 初始化并领取端专属破坏性测试剧本（支持 desktop / mobile / ai_native）
ux-critic session init --target "MyDesktopApp" --platform desktop
ux-critic playbook desktop --session <session_id>

# Computer Use 操作前后截屏，自动运行 150ms 像素差分与假死检测
ux-critic step record <session_id> --driver computer_use \
  --action "点击右上角同步按钮" \
  --expected "150ms 内出现加载指示" \
  --actual "界面静止 2 秒后才刷新" \
  --before before.png --after after.png --gap

# 无 DOM 像素探针：局部对比度实测 & 2x 放大标注
ux-critic visual contrast screen.png --box 120,420,260,36
ux-critic visual crop screen.png --box 120,420,260,36 --out zoom.png --scale 2 --highlight-out callout.png --label "UX-001"
```

### 3. 配置项目级品味契约（Layer 3，可选）

复制模板到被测项目根目录并按需修改：

```bash
cp .ux-critic.example.toml /path/to/your-project/.ux-critic.toml
```

在 `.ux-critic.toml` 中可配置 `axes`、`surface_mode`、`tone_notes`、`pet_peeves` 与 `intentional_tradeoffs`（被声明为有意取舍的设计不会被工具盲目误报）。

---

## 目录结构

```text
ux-critic/
├── package.json                                 # npm 全局 CLI 入口与配置
├── tsconfig.json                                # TypeScript 编译配置
├── install.sh                                   # 一行自动安装脚本
├── src/
│   ├── cli.ts                                   # Commander CLI 入口
│   ├── models.ts                                # Zod Schema 与 TypeScript 类型
│   ├── taste_kernel.ts                          # 三层品味透镜 + Surface Mode 引擎
│   ├── playbooks.ts                             # 端专属 + Impeccable + Unslop 剧本
│   ├── web_driver.ts                            # Playwright 探针 + 运行时 AI 味/审美检测 + 系统 Chrome 回退
│   ├── code_bridge.ts                           # 源码静态 AI 味扫描 + 可选 impeccable CLI 桥接
│   ├── visual_probes.ts                         # 纯 JS pngjs 无 DOM 像素探针 (diff / contrast / crop)
│   ├── linter.ts                                # Critique 质量检查器 (防废话 + 证据链 + 有意取舍保护)
│   ├── ledger.ts                                # 持久化会话账本
│   ├── reporter.ts                              # 双视图报告生成器 (含审美/AI味卡片)
│   └── setup_cmd.ts                             # 一键 Skill (含 agy) + Chromium 配置
├── skill/                                       # 通用 Agent Skill (SKILL.md + references)
├── demo/flawed_saas.html                        # 端到端体验 + AI 味演练页面
├── tests/ux_critic.test.ts                      # Node 内置测试套件
└── .ux-critic.example.toml                      # Layer 3 项目品味契约模板
```

## Credits
- Holistic aesthetic surface modes & design vocabulary inspired by [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (Apache 2.0).
- AI slop detection tells, Swap Test & pass-based remediation inspired by [heydamir/unslop](https://github.com/heydamir/unslop) (CC BY 4.0) and [felipebasurto/unslop-ui](https://github.com/felipebasurto/unslop-ui).
