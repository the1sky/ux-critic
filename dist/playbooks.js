/** Platform-specific and context-aware adversarial UX torture playbooks. */
const BASE_PLAYBOOKS = {
    web: [
        {
            id: "WEB-COLD-5S",
            stage: "Stage 1: Cold-Start 5s Audit",
            title: "陌生人首屏 5 秒审判",
            how: "分别以 Desktop (1440x900) 与 Mobile (375x812) 打开页面，不滚动先判断：这是什么 / 价值是什么 / 第一步该点哪？主 CTA 是否唯一明确？",
            look_for: "多个按钮抢主视觉、自嗨术语、首屏被无效 Banner 或登录弹窗霸占、字号/圆角/灰阶混乱。",
        },
        {
            id: "WEB-GOLDEN-PATH",
            stage: "Stage 2: Goal Walkthrough",
            title: "核心任务路径预期差测试",
            how: "走完核心主流程（如注册/搜索/创建/提交），每步先写预期再点击，记录点击后 150ms 内有无即时反馈。",
            look_for: "点击假死、提交后整页闪烁(CLS)、空态只有冰冷 'No Data'、按钮写泛化‘确定/提交’。",
        },
        {
            id: "WEB-LONG-TEXT",
            stage: "Stage 3: Edge-Case Torture",
            title: "超长文本与脏数据撑爆测试",
            how: "往输入框、标题或名称处输入 80+ 字符无空格英文/中文+Emoji，或提交空白/非法格式。",
            look_for: "撑破卡片布局、横向溢出、截断无 tooltip、报错后把用户输入清空或只报技术错误码。",
        },
        {
            id: "WEB-DOUBLE-SLOW",
            stage: "Stage 3: Edge-Case Torture",
            title: "慢网 (2.5s) + 连点提交 + 报错恢复",
            how: "模拟 2.5 秒延迟或 500 接口报错，快速双击提交按钮观察反应。",
            look_for: "未禁用按钮导致重复发请求/生成脏数据、无 loading 提示、报错后无法原地重试。",
        },
        {
            id: "WEB-MOBILE-KB",
            stage: "Stage 3: Edge-Case Torture",
            title: "375px 移动端热区与纯键盘导航",
            how: "检查 375px 下是否存在横向滚动、按钮热区 <44x44px、弹窗溢出；用 Tab/Shift+Tab/Esc/Enter 走一遍。",
            look_for: "focus 焦点环被 outline:none 抹掉、Esc 关不掉弹窗、悬浮条遮挡主操作按钮。",
        },
    ],
    desktop: [
        {
            id: "DESK-COLD-NATIVE",
            stage: "Stage 1: Cold-Start Audit",
            title: "首屏信息架构与桌面原生质感检查",
            how: "通过 Computer Use 截全窗口图，检视窗口层级、侧栏/主区/检查器比例、系统原生习惯一致性。",
            look_for: "Web 套壳违和感（文字可选中/滚动条丑陋/无悬停反馈）、视觉噪音过多、密度与定位错配。",
        },
        {
            id: "DESK-MIN-RESIZE",
            stage: "Stage 3: Edge-Case Torture",
            title: "最小窗口尺寸 & 分屏拖拽折磨",
            how: "用 Computer Use 把应用窗口拖窄至半屏或最小允许宽度，再拉宽。",
            look_for: "工具栏按钮挤叠或消失无溢出菜单、弹窗被窗口边界截断、文字重叠。",
        },
        {
            id: "DESK-KEYBOARD-UNDO",
            stage: "Stage 3: Edge-Case Torture",
            title: "快捷键、焦点流与撤销 (Cmd/Ctrl+Z) 测试",
            how: "尝试用键盘完成核心动作：Esc 关弹窗、Enter 确认、Cmd/Ctrl+Z 撤销刚刚的修改、Tab 切焦点。",
            look_for: "无法撤销误操作、弹窗关闭后焦点丢失、快捷键冲突或完全没有键盘反馈。",
        },
        {
            id: "DESK-FEEDBACK-DIFF",
            stage: "Stage 2: Goal Walkthrough",
            title: "点击前 / 点击后 150ms 像素反馈探测",
            how: "在关键按钮点击前截 before.png，点击后立即截 after.png，调用 `ux-critic step record` 自动跑视觉帧差分。",
            look_for: "视觉变化率 <0.15%（假死感）、耗时操作无进度指示、失焦态窗口视觉层级混乱。",
        },
        {
            id: "DESK-EMPTY-ERROR",
            stage: "Stage 3: Edge-Case Torture",
            title: "空态、脏输入、断网与主题切换",
            how: "测试空列表状态、粘贴超长文本/特殊字符、触发错误提示；如支持深浅色，切换检查对比度。",
            look_for: "深色模式下浅灰字对比度不达标（用 `ux-critic visual contrast` 实测）、报错弹窗说人话程度差。",
        },
    ],
    mobile: [
        {
            id: "MOB-THUMB-SAFE",
            stage: "Stage 1: Cold-Start Audit",
            title: "拇指热区、安全区与首屏聚焦",
            how: "在手机模拟器/真机截屏中检查顶部状态栏/刘海、底部 Home Indicator 区域以及高频操作是否落在拇指舒适区。",
            look_for: "核心按钮贴边被系统手势条误触、热区过小拥挤、首屏塞满卡片找不到重点。",
        },
        {
            id: "MOB-KEYBOARD-OCCLUDE",
            stage: "Stage 3: Edge-Case Torture",
            title: "软键盘弹起遮挡与收起体验",
            how: "点击页面中下部的输入框唤起软键盘，尝试输入并点击提交按钮，再尝试点击空白处收起键盘。",
            look_for: "软键盘挡住当前输入框或提交按钮、滚动不了、点空白无法收起键盘。",
        },
        {
            id: "MOB-BACK-GESTURE",
            stage: "Stage 2: Goal Walkthrough",
            title: "返回路径与中途打断恢复",
            how: "在填表或浏览中途点返回/侧滑返回，或切出再切回，检查草稿与滚动位置是否保留。",
            look_for: "误滑返回直接丢失半屏输入且无草稿挽留、返回列表后滚回顶部找不到刚才看的位置。",
        },
        {
            id: "MOB-TRUNCATE-NETWORK",
            stage: "Stage 3: Edge-Case Torture",
            title: "窄屏文字截断与弱网兜底",
            how: "观察长标题/长用户名/金额数字是否换行错乱；弱网加载时检查骨架屏与失败重试。",
            look_for: "按钮文字折成两行撑变形、失败页只有干巴巴错误码没有‘重试’按钮。",
        },
    ],
    ai_native: [
        {
            id: "AI-GLASS-BOX",
            stage: "Stage 1: AI-Native UX Audit (GLASS-BOX-AI)",
            title: "黑盒加载与思考过程透明度核查",
            how: "触发耗时 >2-3 秒的 AI 生成或 Agent 任务，检查是否仅展示无意义转圈 Spinner，还是给出分阶段推理进度（Reasoning Steps）、检索来源与随时中断（Stop）能力。",
            look_for: "无限干转 Spinner、永远停留在‘思考中…’、关键结论无引用溯源、中断后已生成内容被清空。",
        },
        {
            id: "AI-GUARDRAIL-UNDO",
            stage: "Stage 2: AI-Native UX Audit (AI-GUARDRAIL-MISSING)",
            title: "人在回路与 AI 写入/动作护栏（Diff + Undo）",
            how: "触发 AI 改写内容、批量操作或调用外部工具，检查执行前是否有变更对比预览（Diff View / 影响范围），执行后是否提供一键回滚（Undo）。",
            look_for: "AI 静默覆盖用户输入、高危工具调用无二次确认、执行完无法撤销。",
        },
        {
            id: "AI-CHAT-ISOLATION",
            stage: "Stage 2: AI-Native UX Audit (CHAT-ISOLATION-SMELL)",
            title: "反孤岛聊天气泡与纯文本墙核查",
            how: "检视 AI 能力是否融入当前工作流（行内操作 Inline Actions / 结构化生成组件 Generative UI），而非只在右下角贴孤立气泡吐出大段无结构 Markdown 文本墙。",
            look_for: "与主界面完全割裂的悬浮聊天框、动辄 800 字无结构文本墙逼用户手动复制粘贴。",
        },
        {
            id: "AI-STREAMING-CLS",
            stage: "Stage 3: Edge-Case Torture (STREAMING-CLS)",
            title: "流式输出布局稳定性与滚动可控性",
            how: "在流式输出与工具卡片插入期间向上滚动阅读前文，并观察布局是否剧烈跳动（CLS >= 0.1）。",
            look_for: "流式输出强行把滚动条拉回底部打断阅读、容器高度剧烈跳动、长表格/代码块撑破气泡。",
        },
    ],
};
export function buildPlaybook(context) {
    const items = [...(BASE_PLAYBOOKS[context.platform] ?? BASE_PLAYBOOKS.web)];
    const axes = context.axes;
    if (axes.action_risk >= 4) {
        items.push({
            id: "CTX-GOOD-FRICTION",
            stage: "Stage 3: Context-Specific Torture",
            title: "高风险操作「有益摩擦」核查",
            how: "触发删除、支付、发布、权限变更等不可逆操作，检查是否清晰列出影响范围并要求明确确认。",
            look_for: "危险操作放得离普通按钮太近、无二次确认或确认文案含糊（只写‘确定吗？’不写后果）。",
        });
    }
    if (axes.usage_frequency >= 4) {
        items.push({
            id: "CTX-POWER-FATIGUE",
            stage: "Stage 2: Context-Specific Walkthrough",
            title: "高频操作疲劳度与动效克制核查",
            how: "连续重复核心操作 3 次，计时并感受每一步的鼠标移动距离、弹窗打断与过渡动画耗时。",
            look_for: "每次都弹无意义的成功弹窗/确认框、冗长动画阻断连续操作、不支持键盘快速流转。",
        });
    }
    if (axes.user_expertise <= 2) {
        items.push({
            id: "CTX-JARGON-CLARITY",
            stage: "Stage 1: Context-Specific Audit",
            title: "陌生用户术语与报错「说人话」核查",
            how: "刻意填错表单或跳过必填项，逐字审阅首屏标题、按钮文案与报错提示。",
            look_for: "内部研发术语暴露给外部用户、报错不告诉怎么修、空状态无引导。",
        });
    }
    items.push({
        id: "AESTHETIC-IMPECCABLE",
        stage: "Stage 1: Holistic Aesthetic, Dual-Theme & Spatial Depth Audit",
        title: "整体审美、双主题同辈选中态与空间景深评审",
        how: "按当前 Surface Mode（Persuade / Operate / Read / Experience）审视字阶对比、色彩克制、留白韵律与视觉噪音；必须同时检查浅色/暗色双主题并跨文件对比同容器内相邻控件的选中态（如侧栏固定入口 vs 列表项 `.is-active`），同时区分框架导航与独立浮层的空间景深（禁止机械扁平化），最后执行 `ux-critic assess aesthetic`。",
        look_for: "字号层级扁平、浅色下 accent-soft 脏底+重灰边框导致同辈选中态割裂、未定义 CSS Token 静默回退导致暗色对比度失效、教条化 flat/recessed 把独立信息卡压成灰块。",
    }, {
        id: "MOTION-STATE-TRANSITION",
        stage: "Stage 2: State-Transition Motion & Reduced-Motion Audit",
        title: "动态态切滑动效、高频动效物理感与减弱动效验证",
        how: "排查侧栏/抽屉/弹窗是否存在 `{isOpen && <Panel />}` 硬挂载瞬移；结合 `motion_physics_signals` 检查高频按钮/Tab 过渡是否超过 300ms 显拖沓，并实测 `prefers-reduced-motion: reduce` 下持续动画是否正确收敛。",
        look_for: "条件硬挂载 (`missing_transition_motion`)、高频控件 `transition > 300ms` 粘滞拖沓 (`SLUGGISH-MICRO-INTERACTION`)、减弱动效模式下无限动画仍在狂闪 (`REDUCED-MOTION-RESPECT`)。",
    }, {
        id: "CALM-UI-LEGIBILITY",
        stage: "Stage 1: Calm UI Material, Noise & Narrow-Viewport Type",
        title: "毛玻璃可读性、Calm UI 噪音与窄屏大标题折行核查",
        how: "结合 `calm_ui_signals` 核查 `backdrop-filter: blur` 浮层下方是否叠在复杂图片/渐变/表格上导致对比度塌陷；在 `operate`/`read` 模态下核查无限脉冲徽章与冷启动遮罩；核查 375px 下大标题行高与折行。",
        look_for: "毛玻璃下背景花哨字看不清 (`GLASS-LEGIBILITY-HAZARD`)、首屏多处无限跳动红点/强迫遮罩 (`CALM-UI-NOISE`)、375px 大标题贴脸或折超 4 行 (`FLUID-TYPE-BREAK`)。",
    }, {
        id: "UNSLOP-AI-TELLS",
        stage: "Stage 1: AI Slop Audit (Unslop + Swap Test)",
        title: "AI 味专项检测与换名测试 (Swap Test)",
        how: "结合 `ai_slop_signals` 探针与截图逐项核查紫蓝发光渐变、卡片套卡片、大写 eyebrow、`01 //` 装饰编号、假 LIVE 绿点、Emoji 充当图标、AI 营销套话；再做 Swap Test（把品牌名换成竞品名是否毫无违和感），执行 `ux-critic assess unslop` 记录结论与分步去 AI 味建议。",
        look_for: "千篇一律的 AI 模板结构、过度装饰的无信息槽位、中英文自嗨空话（赋能/闭环/Seamless/Supercharge）、换个 Logo 就能冒充任何产品。",
    }, {
        id: "COPY-DELETE-TEST",
        stage: "Stage 1: Copy Economy & Redundancy (Delete Test)",
        title: "重复与非必要文字体检（删字测试）",
        how: "结合 `copy_redundancy_signals` 探针与界面逐句做「删字测试」：若把某句副标题、说明文案、caption 或标签删掉，用户依然不会迷茫或犯错，即判为冗余文字并列出「原文 → 删/改后」清单；同时严守底线，绝不建议删除必要的表单 label、高危后果说明与格式约束。",
        look_for: "副标题复读主标题（Echo Subtitle）、解释显而易见按钮的 Botsplaining 废话（在这里您可以/点击下方即可）、Label 与 Placeholder 机械复读、同屏重复说明文案、无信息增量的中英双语硬拼标签。",
    }, {
        id: "FLOW-COHERENCE-WALK",
        stage: "Stage 2: End-to-End Logical Coherence & Flow Continuity",
        title: "逻辑连贯性与端到端任务闭环走查",
        how: "走通 1–3 条核心主链路（入口 → 创建/修改 → 刷新与返回核对持久化/计数 → 取消/删除逃生口），结合 `flow_coherence_signals` 与源码核查每个控件背后是否真实接通状态，执行 `ux-critic assess flow` 输出链路核对表。",
        look_for: "假功能空壳（空 onClick / 死链 href='#' / TODO 弹窗）、跨屏或刷新后状态脱节、列表计数徽章与实际条目打架、同一概念在不同页面/弹窗叫法分裂、进入二级页无返回出口、0 选中却可点批量删除等前置逻辑失控。",
    }, {
        id: "TASTE-SUBTRACTION-CRAFT",
        stage: "Stage 1: 90+ Taste Anchors, Structural Subtraction & Micro-Craft",
        title: "标杆对标、结构级减法与微观工艺审判",
        how: "对照当前界面模态标杆（Linear / Things 3 / Raycast / Stripe）与个人品味档案，至少提出 1–2 条「结构级减法建议」（砍掉或折叠非核心模块、压低壳内容比 Chrome < 45%），并核查同心圆角（R_outer ≈ R_inner + padding）、数字 tabular-nums 对齐与标题 text-wrap: balance。",
        look_for: "只做局部调色却不敢删掉占屏噪音模块、壳子吃掉近半首屏、外圆角 <= 内圆角套娃显廉价、动态数字/表格缺少 tabular-nums 跳动。",
    });
    return items;
}
