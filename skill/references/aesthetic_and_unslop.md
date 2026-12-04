# 整体审美（Impeccable）与 AI 味专项评测（Unslop）兜底参考

> **优先级说明（MUST）**：本文件仅作为**兜底参考（Fallback）**。如果本机已安装原生 `impeccable` 或 `unslop`（含 `unslop-ui`）Skill（参见 `ux-critic audit` 返回的 `companion_skills` 或全局 `~/.gemini/config/skills/`、`~/.agents/skills/`），**无论是评审阶段还是修复阶段，都必须优先加载并遵循原生 Skill 的完整指令**，不要用本精简版替代原生 Skill！

本参考文档用于在无原生 Skill 时并行运行两条高品味专项评估轨道：
1. **整体审美轨道（借鉴 [pbakaus/impeccable](https://github.com/pbakaus/impeccable), Apache 2.0）**
2. **AI 味专项轨道（借鉴 [heydamir/unslop](https://github.com/heydamir/unslop), CC BY 4.0 与 [felipebasurto/unslop-ui](https://github.com/felipebasurto/unslop-ui)）**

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
该命令会自动跑内置静态扫描，并在本机装有 `impeccable` CLI 时自动调用 `impeccable detect` 将结果并入当前 Session 账本。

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
7. **Botsplaining 文案味**：副标题复读主标题、解释显而易见按钮的废话 caption、堆砌“赋能/闭环/下一代/无缝/重塑/Unlock/Elevate/Supercharge/Seamless/AI-Powered”
8. **假精致与假数据**：编造的“99.9% 满意度”、假客户 Logo 墙、未标注占位符的假指标
9. **换名测试失败（Swap Test）**：把页面上的 Logo 和品牌名换成任意竞争对手的名字，如果毫无违和感——说明这是重度模板味，缺乏产品自身气质！

### 2. 记录 AI 味评估与改造顺序
执行 `ux-critic assess unslop <session_id> --json '...'` 记录：
- `slop_level`：`none` / `mild` / `moderate` / `heavy`
- `swap_test_passed` + `swap_test_note`
- `tells_detected`：具体命中项（带元素/截图证据）
- `direction_anchor`：3–5 句贴合本产品气质的替代方向（替代通用模板）
- `recommended_passes`：按 Unslop 经典顺序给出建议改造次序：`spacing → color → icons → copy → type → layout → details → visuals → motion`

---

## 三、与本机外部 `impeccable` / `unslop` Skill 的闭环协同

- **诊断阶段**：由 `ux-critic` 统一跑真机 + 视觉/DOM/AI 味硬探针 + 过 Linter + 输出 `report.md` / `report.json`。
- **修复阶段（当本机已安装 `impeccable` / `unslop` Skill 时）**：
  - 整体审美提升（`category: "aesthetic"`）→ 按报告里的 `recommended_moves` 调用 `impeccable` 执行改造；
  - AI 味清理（`category: "ai_slop"`）→ 按报告里的 `direction_anchor` 与 `recommended_passes` 调用 `unslop` 分层去味；
- **验收阶段**：改完后再跑一次 `ux-critic web probe` 与 `ux-critic finding lint`，确认 `slop_score_raw` 显著下降且体验底线全绿！
