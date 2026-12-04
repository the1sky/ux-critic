# ux-critic

> **专给 AI Agent 使用的高品味「挑刺型」用户体验审查引擎（CLI + Agent Skill）**
>
> 像一位既懂产品品味、又爱破坏性挑刺的资深体验测试同学，支持 **Playwright Web 自动探针** 与 **Computer Use 跨应用协同评测（Desktop / Mobile Simulator / Native App）**，输出有铁证支撑的 **What / Why / How** 审查报告。

---

## 核心特性

1. **三层品味透镜（拒绝一把尺子量所有产品）**
   - **Layer 1 · 普适体验底线**：150ms 即时反馈、容错零数据丢失、可读性与视觉完整性、诚实交互承诺、边界态体面兜底。
   - **Layer 2 · 5 轴动态语境校准（Stage 0 审题）**：沿 *用户熟手度 / 使用频次 / 操作风险 / 核心诉求 / 设备场景* 5 个正交维度动态调整评审标准与防误诊提醒（例如：高频 B 端工具不乱喷信息密度，高危操作严查有益摩擦）。
   - **Layer 3 · 项目级品味契约（`.ux-critic.toml`）**：可选声明本项目的目标人群、个人雷区（`pet_peeves`）以及 **有意取舍白名单（`intentional_tradeoffs`）**。
2. **双驱动真机采集**
   - **Web 模式（Playwright Driver）**：一键抓取 Desktop (`1440×900`) + Mobile (`375×812`) 干净图 / 全页图 / Set-of-Mark 元素标号图、DOM 工艺指标（横向溢出、移动端 `<44px` 热区、WCAG 对比度、裁切无提示文本、圆角/字号离散度、泛化按钮、无 label 输入框）与自动化破坏性折磨（键盘焦点环、超长文本撑爆、提交 150ms 假死与连点探测）。
   - **全应用模式（Computer Use 协同 + 无 DOM 像素探针）**：配合 Codex / Claude Computer Use 评测桌面端、Electron、iOS/Android 模拟器或原生 App，通过 Pillow 提供 `visual diff`（抓 150ms 假死）、`visual contrast`（截图局部 WCAG 对比度实测）与 `visual crop`（2× 放大与红框标注），并用 `step record` 持久化会话账本防长流程失忆。
3. **毒舌质量检查器（Critique Linter）**
   - 确定性拦截“整体简洁美观 / 建议优化体验”等空话；强制校验 **证据链 + 双层 Why（用户心理 & 产品后果）+ Quick Win / Ideal Fix + 下游 Agent 可执行验收条件**。
4. **双视图输出**
   - `report.md`：带 Stage 0 语境尺子声明、严重度分级（P0/P1/P2/Nitpick）与证据链的人类可读报告。
   - `report.json`：含 `verification_checklist` 的结构化 JSON，方便下游 Coding Agent 形成 **Audit → Fix → Re-audit** 自动闭环。

---

## 快速安装

### 环境要求
- Python **3.11+**

### 方式一：标准安装（推荐）

```bash
git clone https://github.com/the1sky/ux-critic.git
cd ux-critic

# 安装 CLI 与依赖
pip install -e .

# 若需要 Web 自动探针，安装 Chromium（仅首次）
playwright install chromium

# 验证安装
ux-critic --help
```

### 方式二：虚拟环境安装（推荐在全新机器上使用）

```bash
git clone https://github.com/the1sky/ux-critic.git
cd ux-critic

python3 -m venv .venv
source .venv/bin/activate
pip install -e .
playwright install chromium

ux-critic --help
```

### 方式三：零构建直接运行（已装好依赖时）

如果环境已预装 `click`、`pillow`、`playwright`、`pydantic`，可以直接运行独立入口：

```bash
./bin/ux-critic --help
# 或
python3 -m ux_critic --help
```

---

## 接入你的 AI Agent（Skill 安装）

仓库内置通用 Agent Skill，位于 [`skill/`](skill/) 目录：
- [`skill/SKILL.md`](skill/SKILL.md)：完整 4 阶段挑刺流程与 Linter 纪律
- [`skill/references/taste_rubric.md`](skill/references/taste_rubric.md)：6 维高品味评估标准与红旗速查
- [`skill/references/computer_use_protocol.md`](skill/references/computer_use_protocol.md)：Codex / Claude Computer Use 评测桌面端与移动模拟器的协同协议

将 `skill/` 目录软链或复制到你的 Agent Skills 目录即可（例如 `~/.codex/skills/ux-critic`、`~/.claude/skills/ux-critic` 或项目内 `.agents/skills/ux-critic`）：

```bash
# 示例：安装为 Codex / Claude Code 本地 Skill
mkdir -p ~/.agents/skills
ln -s "$(pwd)/skill" ~/.agents/skills/ux-critic
```

---

## 快速上手

### 1. 评测 Web 应用（Playwright 自动探针）

```bash
# Stage 0: 启动会话并校准 5 轴产品语境
ux-critic session init \
  --target "http://localhost:3000" \
  --platform web \
  --summary "面向小团队的每日高频项目管理工作台" \
  --target-user "产品经理与全栈工程师" \
  --axis-expertise 3 --axis-frequency 5 --axis-risk 2 --axis-intent 1 --axis-mobility 3

# Stage 1-3: 多视口截屏 + Set-of-Mark 标号 + DOM 工艺体检 + 破坏性折磨
ux-critic web probe <session_id> --viewports desktop,mobile --torture

# Stage 4: 提交经过 Linter 校验的挑刺条目并输出双视图报告
ux-critic finding add <session_id> --file finding.json
ux-critic finding lint <session_id>
ux-critic report render <session_id>
```

> 仓库自带一个包含典型体验缺陷的演练页面 [`demo/flawed_saas.html`](demo/flawed_saas.html)，可直接用来试跑。

### 2. 评测桌面 App / 原生移动模拟器（搭配 Computer Use）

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

在 `.ux-critic.toml` 中可配置 `axes`、`tone_notes`、`pet_peeves` 与 `intentional_tradeoffs`（被声明为有意取舍的设计不会被工具盲目误报）。

---

## 运行测试

```bash
python3 -m unittest discover -s tests -v
```

---

## 目录结构

```text
ux-critic/
├── bin/ux-critic                    # 独立 CLI 启动脚本
├── ux_critic/
│   ├── cli.py                       # Click CLI 入口
│   ├── models.py                    # 5 轴语境 / 证据 / Finding / Session 数据模型
│   ├── taste_kernel.py              # 三层品味透镜引擎
│   ├── playbooks.py                 # web / desktop / mobile / ai_native 破坏性剧本
│   ├── web_driver.py                # Playwright Web 探针 + Set-of-Mark + 边界折磨
│   ├── visual_probes.py             # 无 DOM Pillow 视觉探针 (diff / contrast / crop)
│   ├── linter.py                    # Critique 质量检查器 (防废话 + 证据链 + 有意取舍保护)
│   ├── ledger.py                    # 持久化会话账本
│   └── reporter.py                  # 双视图报告生成器 (report.md + report.json)
├── skill/                           # 通用 Agent Skill (SKILL.md + references)
├── demo/flawed_saas.html            # 端到端体验挑刺演练页面
├── tests/test_ux_critic.py          # 单元与端到端自动化测试
└── .ux-critic.example.toml          # Layer 3 项目品味契约模板
```
