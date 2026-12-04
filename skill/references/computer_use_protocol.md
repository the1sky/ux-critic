# Computer Use 协同评测协议（Desktop / Mobile Simulator / Native App）

当你（如 Codex、Claude Computer Use 或其他具备 GUI 截屏与键鼠操控能力的 Agent）需要评测**非网页应用**（macOS/Windows 原生应用、Electron 客户端、iOS Simulator、Android 模拟器、游戏或 Figma 原型）时，使用本协议将 **Computer Use（手和眼）** 与 **`ux-critic` CLI（品味大脑 + 证据账本 + 像素探针 + Linter）** 结合。

## 为什么不要只用 Computer Use 裸测？
1. **避免长链路失忆**：多轮截屏后上下文很容易丢掉早期发现，用 `ux-critic step record` 持久化每一步证据。
2. **补齐无 DOM 时的硬证据**：肉眼很难量化“点完 150ms 有没有反馈”或“这段浅灰字对比度达不达标”，用 `ux-critic visual diff` / `contrast` / `crop` 拿客观数据。
3. **强制挑刺质量**：用 `ux-critic finding add` 的 Linter 拦截空话，确保每条输出都能直接指导修复。

---

## 协同操作 5 步法

### 第 1 步：建账本 & 拿端专属剧本
```bash
# desktop / mobile / ai_native
ux-critic session init --target "MyDesktopApp" --platform desktop
# 用 Computer Use 看一眼首屏后立刻完成 Stage 0 5 轴校准：
ux-critic session calibrate <session_id> --mode inferred \
  --summary "..." --target-user "..." \
  --axis-expertise 4 --axis-frequency 5 --axis-risk 3 --axis-intent 1 --axis-mobility 1
```
CLI 返回的 `playbook` 会列出该平台必须做的破坏性测试（例如桌面端的最小窗口拖拽、快捷键/撤销、深浅色对比度；移动端的软键盘遮挡、拇指热区、侧滑返回）。

### 第 2 步：首屏审判 + 局部像素取证
- 用 Computer Use 截下当前应用主窗口图 `frames/screen_01.png`。
- 若怀疑某处文字太浅看不清，估算其像素框 `x,y,w,h` 并实测 WCAG 对比度：
  ```bash
  ux-critic visual contrast frames/screen_01.png --box 120,420,260,36
  ```
- 若发现对齐错位、文字被裁切一半，立刻放大裁剪留证：
  ```bash
  ux-critic visual crop frames/screen_01.png --box 120,420,260,36 \
    --out frames/crop_01.png --scale 2 \
    --highlight-out frames/callout_01.png --label "Clipped"
  ```

### 第 3 步：关键交互「Before / After 150ms」帧差分
每执行一个核心点击/提交/快捷键动作：
1. 操作前先存图 `before.png`；
2. Computer Use 执行点击或快捷键，立刻（~150ms）存图 `after.png`；
3. 调用账本记录步骤（CLI 自动运行像素 diff，若 `<0.15%` 变化会自动标红 `likely_frozen: true`）：
   ```bash
   ux-critic step record <session_id> --driver computer_use \
     --viewport "1280x800" \
     --action "点击右上角‘同步’按钮" \
     --expected "按钮立刻出现旋转加载指示或禁用态" \
     --actual "点击后画面无任何变化，持续约 2 秒才突然刷新" \
     --before frames/sync_before.png \
     --after frames/sync_after.png \
     --gap
   ```

### 第 4 步：执行端专属破坏性折磨
严格按 `playbook` 至少完成 3 项折磨测试：
- **桌面端**：把窗口拖到最小宽度截屏；尝试 `Esc` / `Cmd+Z` / `Tab`；粘贴超长字符串；切深浅色模式。
- **移动端模拟器**：点中下部输入框弹起软键盘截屏看是否遮挡主按钮；测试侧滑返回是否丢草稿；切弱网看错误恢复。

### 第 5 步：提交 Finding 过 Linter & 出双视图报告
逐条调用 `ux-critic finding add <session_id> --json '...'`（必须引用前面存下的 `step_ids`、`screenshots` 和 `probe_metrics`），最后执行：
```bash
ux-critic finding lint <session_id>
ux-critic report render <session_id>
```
