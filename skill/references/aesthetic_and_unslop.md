# 整体审美（Impeccable）、AI 味（Unslop）与文案精简（删字测试）兜底参考

> **优先级说明（MUST）**：本文件仅作为**兜底参考（Fallback）**。如果本机已安装原生 `impeccable`、`unslop`、`unslop-ui` 或 `ux-writing` / `stop-slop-zh` Skill（参见 `ux-critic audit` 返回的 `companion_skills` 或全局 `~/.gemini/config/skills/`、`~/.agents/skills/`），**无论是评审阶段还是修复阶段，都必须优先加载并遵循原生 Skill 的完整指令**，不要用本精简版替代原生 Skill！

本参考文档用于在无原生 Skill 时并行运行三条高品味专项评估轨道：
1. **整体审美轨道（借鉴 [pbakaus/impeccable](https://github.com/pbakaus/impeccable), Apache 2.0）**
2. **AI 味专项轨道（借鉴 [heydamir/unslop](https://github.com/heydamir/unslop), CC BY 4.0）**
3. **文字精简与去冗余轨道 / 删字测试（借鉴 [felipebasurto/unslop-ui](https://github.com/felipebasurto/unslop-ui) 与 [content-designer/ux-writing-skill](https://github.com/content-designer/ux-writing-skill)）**

---

## 一、整体审美评估（Impeccable 维度）

### 1. 先定「界面模态（Surface Mode）」，不要按产品类型一刀切
同一产品的不同页面模态不同：研发工具的官网落地页依然是 `persuade`，潮流品牌的帮助文档依然是 `read`。
- **`persuade`（说服/转化）**：表现力、首屏视觉锚点与信任感优先；要求鲜明字阶对比（H1/正文 ≥ 2×）与独特品牌签名。
- **`operate`（高频操作/工作台）**：扫描效率、空间秩序与视觉安静度优先；严控边框/阴影/彩色徽章数量，让内容做主角。
- **`read`（沉浸阅读/文档）**：排版韵律、行宽行距舒适度、清晰层级优先。
- **`experience`（情绪体验/创意展示）**：艺术张力与质感细节优先，但绝不等于模板堆砌。

### 2. 用精准设计词汇给建议（禁止“更好看一点”）
在 `ux-critic assess aesthetic` 的 `recommended_moves` 与 Finding 建议中，使用明确设计动作词汇：
- `distill`：删掉冗余装饰、多余卡片嵌套、多余按钮与信息噪音
- `quieter`：降低高饱和色彩、边框粗重度、阴影与动效干扰，让界面退后
- `bolder`：拉大字阶、对比度或视觉锚点，打破平庸温吞
- `clarify`：重构信息层级与文案，让 5 秒内一眼看懂重点
- `polish`：统一圆角/间距/字号 Token、微调对齐与交互态细节
- `delight`：在关键瞬间加入克制且有记忆点的微反馈

### 3. 源码级联动（可选）
若审查对象有本地前端源码目录，执行：
```bash
ux-critic code detect <session_id> --src ./src
```
该命令会自动跑内置静态扫描（含 `COPY-BOTSPLAINING`），并在本机装有 `impeccable` CLI 时自动调用 `impeccable detect` 将结果并入当前 Session 账本。

---

## 二、AI 味专项评估（Unslop + Swap Test）

AI 味的底层病灶永远只有一句话：**「千篇一律的模板化 + 未经思考的框架默认堆砌」**。

### 1. 必查的 9 类典型 AI 味特征（Tells）
结合 `ux-critic web probe` 自动采集的 `ai_slop_signals` 与截屏肉眼复核：
1. **紫蓝发光模板**：紫/靛蓝渐变背景（purple-to-indigo gradient）+ 彩色大模糊 glow 阴影 + 滥用 `backdrop-blur` 玻璃拟态
2. **卡片套卡片**：外层大卡片带圆角边框阴影，里面再套一层带边框阴影的小卡片
3. **无信息装饰槽位**：每个标题上方强行贴一个大写小字 `eyebrow` / 胶囊标签、每个功能前强行加 `01 //` 编号、无真实数据源的绿色脉冲 `LIVE` 小圆点
4. **千篇一律 3 栏特性卡**：等宽 3 栏卡片，每张都是「圆角小图标块 + 标题 + 两行空话」
5. **Emoji 充当 UI 图标**：标题、按钮或卡片里到处塞 `🚀 / ✨ / ⚡ / 🔥 / 💡`
6. **悬浮放大模板**：所有卡片无脑 `hover:scale-105` + 软阴影上浮，而不是用清晰的层级变化表达可交互
7. **空洞营销套话**：堆砌“赋能/闭环/下一代/无缝/重塑/Unlock/Elevate/Supercharge/Seamless/AI-Powered”
8. **假精致与假数据**：编造的“99.9% 满意度”、假客户 Logo 墙、未标注占位符的假指标
9. **换名测试失败（Swap Test）**：把页面上的 Logo 和品牌名换成任意竞争对手的名字，如果毫无违和感——说明这是重度模板味，缺乏产品自身气质！

### 2. 记录 AI 味评估与改造顺序
执行 `ux-critic assess unslop [session_id] --json '...'` 记录：
- `slop_level`：`none` / `mild` / `moderate` / `heavy`
- `swap_test_passed` + `swap_test_note`
- `tells_detected`：具体命中项（带元素/截图证据）
- `direction_anchor`：3–5 句贴合本产品气质的替代方向（替代通用模板）
- `recommended_passes`：按 Unslop 经典顺序给出建议改造次序：`spacing → color → icons → copy → type → layout → details → visuals → motion`

---

## 三、文字精简与去冗余体检（删字测试 / Delete Test）

AI 生成的页面最常出现的低级毛病之一，不是缺信息，而是**到处是同义复读与保姆式废话**。对屏幕上每一段辅助文字、副标题、提示语与重复文案执行 **删字测试**：
> **删字测试**：如果把这段文字删掉，用户完成当前核心任务会损失任何关键信息、出错率会上升吗？如果不会——它就应该被删除或压缩！

### 1. 必查的 5 类典型冗余文字
结合 `ux-critic web probe` 自动采集的 `copy_redundancy_signals` 与页面肉眼复核：
1. **复读机副标题（Echo Subtitles）**：标题写“项目管理”，下方副标题写“在这里管理和查看您的所有项目”（同义复读，毫无增量信息）。
2. **保姆式废话引导（Botsplaining）**：解释显而易见控件的话，如“点击下方按钮以提交”、“选择以下选项进行配置”、“Click here to...” / “Here you can manage...”。
3. **Label / Placeholder 复读**：表单 `<label>` 写“负责人邮箱”，输入框 `placeholder` 又写“请输入负责人邮箱”——`placeholder` 应留空或改为格式示例（如 `name@company.com`）。
4. **重复文案块（Duplicate Copy Blocks）**：列表/多张卡片里反复出现一模一样的说明句、底部提示语或空话徽章（如每张卡都写“点击查看详情并快速管理状态”）。
5. **无意义装饰文本**：全站无信息量的装饰性中英双语副标（如“设置 / SETTINGS”）、自夸型填充句（如“一站式打造极致体验”）。

### 2. 防误删红线（Anti-Over-Deletion Guardrail — 极其重要！）
精简文案绝不是为了追求极简而伤害可用性与无障碍。**严禁删除以下 4 类保护性文本**：
- **可见表单 `<label>`**：绝不为了省文字删掉 `<label>` 而仅靠 `placeholder` 代替（`placeholder` 一输入就消失）。
- **高风险操作后果警告**：涉及删除、扣费、不可逆发布、权限变更的明确后果说明必须保留（宁可写短写直白，绝不能删）。
- **输入格式 / 单位 / 限制约束**：如“至少 8 位含数字”、“支持 CSV ≤ 10MB”、“单位：元/月”等可预防报错的真实约束。
- **无障碍名称（Accessible Name）与合法错误提示**：`aria-label`、空态行动引导及明确告知“错在哪 + 怎么改”的校验信息。

### 3. 记录文案体检卡片
执行 `ux-critic assess copy [session_id] --json '...'` 记录：
- `bloat_level`：`lean` / `mild` / `bloated` / `severe`
- `summary_verdict`：整体冗余度判断与最优先删减建议
- `cut_candidates`：逐条给出 `{ location, original, action: "delete"|"trim"|"merge", suggested, why_unnecessary }`
- `preserved_critical_copy`：明确列出因防误删红线而刻意保留的关键文案

---

## 四、与本机外部协同 Skill 的闭环联动（4 槽位）

- **诊断阶段**：由 `ux-critic` 统一跑真机 + 视觉/DOM/AI 味/冗余文案硬探针 + 过 Linter + 输出 `report.md` / `report.json`。
- **修复阶段（当本机已安装对应原生 Skill 时，MUST 优先加载）**：
  - 整体审美提升（`category: "aesthetic"`）→ 加载 `impeccable` 按 `recommended_moves` 执行改造；
  - 视觉 AI 味清理（`category: "ai_slop"`）→ 加载 `unslop` 按 `direction_anchor` 与 `recommended_passes` 分层重设计；
  - UI 冗余文字与装饰清理（`category: "copy_redundancy"`）→ 加载 `unslop-ui`（`felipebasurto/unslop-ui`）做手术刀式删字；
  - 微文案 / 错误提示 / 中文去废话重写 → 加载 `ux-writing` / `stop-slop-zh`。
- **验收阶段**：改完后再跑一次 `ux-critic audit` 与 `ux-critic finding lint`，确认 `slop_score_raw` 与 `redundancy_score_raw` 显著下降且体验底线与防误删红线全绿！
