/** Dual-view report generator (Agent-consumable JSON + human-readable high-taste Markdown). */
import fs from "node:fs";
import path from "node:path";
import { lintSession } from "./linter.js";
import { buildActiveTasteLens } from "./taste_kernel.js";
const SEVERITY_ORDER = {
    P0_BLOCKER: 0,
    P1_FRICTION: 1,
    P2_CRAFT: 2,
    NITPICK: 3,
};
const SEVERITY_BADGE = {
    P0_BLOCKER: "🔴 P0 BLOCKER（体验阻断）",
    P1_FRICTION: "🟠 P1 FRICTION（明显别扭/摩擦）",
    P2_CRAFT: "🟡 P2 CRAFT（品味与工艺打磨）",
    NITPICK: "⚪ NITPICK（挑剔细节）",
};
const SLOP_LEVEL_BADGE = {
    none: "🟢 NONE（几乎无 AI 模板味）",
    mild: "🟡 MILD（轻度 AI 痕迹）",
    moderate: "🟠 MODERATE（中度 AI 模板味）",
    heavy: "🔴 HEAVY（重度 AI 味 / 明显 Vibe-Coded）",
};
export function buildReportJson(session) {
    const lens = buildActiveTasteLens(session.context, session.contract);
    const lint = lintSession(session);
    const sortedFindings = [...session.findings].sort((a, b) => {
        const diff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
        return diff !== 0 ? diff : a.id.localeCompare(b.id);
    });
    const counts = {
        P0_BLOCKER: 0,
        P1_FRICTION: 0,
        P2_CRAFT: 0,
        NITPICK: 0,
    };
    for (const f of sortedFindings) {
        counts[f.severity] += 1;
    }
    const autoFlags = [];
    for (const probe of session.web_probes) {
        const flags = probe.auto_red_flags;
        if (Array.isArray(flags)) {
            for (const fl of flags)
                autoFlags.push(String(fl));
        }
    }
    return {
        session_id: session.session_id,
        generated_at: session.updated_at,
        context: session.context,
        active_taste_lens: lens,
        aesthetic_assessment: session.aesthetic_assessment,
        ai_slop_assessment: session.ai_slop_assessment,
        copy_assessment: session.copy_assessment,
        flow_assessment: session.flow_assessment,
        ai_native_assessment: session.ai_native_assessment,
        regression_guard: session.regression_guard,
        lint_status: lint,
        summary: {
            total_findings: sortedFindings.length,
            severity_counts: counts,
            walkthrough_steps_recorded: session.steps.length,
            web_probes_run: session.web_probes.length,
            code_probes_run: session.code_probes.length,
            auto_red_flags_detected: autoFlags,
        },
        findings: sortedFindings,
        verification_checklist: sortedFindings.map((f) => ({
            finding_id: f.id,
            severity: f.severity,
            category: f.category,
            target_selector: f.evidence.target_selector,
            verification_hint: f.verification_hint,
        })),
        steps: session.steps,
        code_probes: session.code_probes,
    };
}
export function renderReportMarkdown(session) {
    const data = buildReportJson(session);
    const ctx = session.context;
    const lens = data.active_taste_lens;
    const counts = data.summary.severity_counts;
    const sortedFindings = data.findings;
    const lines = [];
    lines.push(`# UX Critic 体验与审美挑刺报告 — \`${ctx.target}\``);
    lines.push("");
    lines.push(`- **Session ID**: \`${session.session_id}\``);
    lines.push(`- **平台形态 / 界面模态**: \`${ctx.platform}\` / **${lens.surface_mode_guidance.label}**`);
    lines.push(`- **语境校准模式**: \`${ctx.calibration_mode}\``);
    if (ctx.summary)
        lines.push(`- **产品定位**: ${ctx.summary}`);
    if (ctx.target_user)
        lines.push(`- **目标用户**: ${ctx.target_user}`);
    lines.push("");
    if (session.regression_guard) {
        const rg = session.regression_guard;
        const statusBadge = {
            converged: "✅ CONVERGED（已收敛达标，建议停手）",
            improved: "📈 IMPROVED（本轮正向改善且零回归）",
            regressed: "🚨 REGRESSED（检测到回归退步，改坏了上一轮优化！）",
            mixed: "ℹ️ MIXED（零回归，仍有遗留项）",
        };
        lines.push(`## 🔄 多轮迭代回归守卫与收敛判定（Round ${rg.round_number} vs \`${rg.previous_session_id}\`）`);
        lines.push("");
        lines.push(`- **本轮状态**: ${statusBadge[rg.status] ?? rg.status}`);
        lines.push(`- **收敛判定**: ${rg.convergence_note}`);
        if (rg.regressions_detected.length > 0) {
            lines.push("- **🚨 检测到回归退步（必须先回滚或修复）**:");
            for (const r of rg.regressions_detected)
                lines.push(`  - ${r}`);
        }
        if (rg.fixed_since_previous.length > 0) {
            lines.push(`- **✅ 较上一轮已修复 (${rg.fixed_since_previous.length} 项)**:`);
            for (const f of rg.fixed_since_previous.slice(0, 10))
                lines.push(`  - ~~${f}~~`);
        }
        if (rg.metric_deltas.length > 0) {
            lines.push("");
            lines.push("| 指标 | 视口 | 上一轮 | 本轮 | 趋势 |");
            lines.push("| :--- | :--- | :--- | :--- | :--- |");
            for (const md of rg.metric_deltas) {
                const icon = md.direction === "regressed" ? "🚨 恶化" : md.direction === "improved" ? "✅ 改善" : "— 持平";
                lines.push(`| \`${md.metric}\` | \`${md.viewport}\` | ${md.previous} | ${md.current} | ${icon} |`);
            }
        }
        if (rg.visual_deltas.length > 0) {
            lines.push("");
            lines.push(`- **视觉像素变化 (vs 上一轮)**: ${rg.visual_deltas.map((v) => `${v.viewport}: ${v.changed_pct}%`).join(" · ")}`);
        }
        if (rg.previous_decisions_locked.length > 0) {
            lines.push("- **🔒 上一轮已锁定决策（禁止左右互搏推翻）**:");
            for (const d of rg.previous_decisions_locked.slice(0, 8))
                lines.push(`  - ${d}`);
        }
        lines.push("");
    }
    lines.push("## 0. 本次评审使用的「品味尺子」（Stage 0 语境契约）");
    lines.push("");
    if (lens.calibration_warning) {
        lines.push(`> ⚠️ ${lens.calibration_warning}`);
        lines.push("");
    }
    lines.push("| 语境轴 | 本次设定 |");
    lines.push("| :--- | :--- |");
    const axisNames = [
        ["user_expertise", "用户熟手度"],
        ["usage_frequency", "使用频次"],
        ["action_risk", "操作风险"],
        ["primary_intent", "核心诉求"],
        ["mobility_context", "设备与场景"],
    ];
    for (const [k, label] of axisNames) {
        lines.push(`| **${label}** | ${lens.axes_summary[k]} |`);
    }
    lines.push(`| **界面模态 (Impeccable)** | ${lens.surface_mode_guidance.label} |`);
    lines.push("");
    if (ctx.assumptions.length > 0) {
        lines.push("**定位假设明示**（若与你的真实定位不同，相关条目的权重应反向调整）：");
        for (const a of ctx.assumptions)
            lines.push(`- ${a}`);
        lines.push("");
    }
    if (session.contract.intentional_tradeoffs.length > 0) {
        lines.push("**已尊重的项目有意取舍（Intentional Tradeoffs）**：");
        for (const t of session.contract.intentional_tradeoffs) {
            lines.push(`- \`${t.id}\`：${t.rule}（理由：${t.reason}）`);
        }
        lines.push("");
    }
    // Dedicated Aesthetic (Impeccable) Assessment Card
    if (session.aesthetic_assessment) {
        const a = session.aesthetic_assessment;
        lines.push("## 🎨 整体审美诊断（Impeccable 维度）");
        lines.push("");
        lines.push(`- **界面模态**: \`${a.surface_mode}\``);
        if (a.signature_keep_list && a.signature_keep_list.length > 0) {
            lines.push("- **✨ 必须保护的创意灵魂与记忆点（DO NOT FLATTEN）**:");
            for (const keep of a.signature_keep_list)
                lines.push(`  - 🛡️ ${keep}`);
        }
        lines.push(`- **整体审美判断**: ${a.overall_verdict}`);
        if (a.typography_and_hierarchy)
            lines.push(`- **排版与字阶**: ${a.typography_and_hierarchy}`);
        if (a.color_and_restraint)
            lines.push(`- **色彩与克制度**: ${a.color_and_restraint}`);
        if (a.spacing_and_rhythm)
            lines.push(`- **留白与空间韵律**: ${a.spacing_and_rhythm}`);
        if (a.strengths.length > 0) {
            lines.push(`- **亮点保留**: ${a.strengths.join("；")}`);
        }
        lines.push("- **最拉低高级感的短板**:");
        for (const gap of a.top_gaps)
            lines.push(`  - ${gap}`);
        if (a.recommended_moves.length > 0) {
            lines.push(`- **推荐设计动作 (Impeccable Moves)**: ${a.recommended_moves.map((m) => `\`${m}\``).join(" · ")}`);
        }
        lines.push("");
    }
    // Dedicated AI Slop (Unslop) Assessment Card
    if (session.ai_slop_assessment) {
        const u = session.ai_slop_assessment;
        lines.push("## 🤖 AI 味专项体检（Unslop + Swap Test）");
        lines.push("");
        lines.push(`- **AI 味等级**: ${SLOP_LEVEL_BADGE[u.slop_level] ?? u.slop_level}`);
        lines.push(`- **换名测试 (Swap Test)**: ${u.swap_test_passed ? "✅ 通过" : "❌ 未通过"} — ${u.swap_test_note}`);
        if (u.tells_detected.length > 0) {
            lines.push("- **命中的典型 AI 味特征 (Tells)**:");
            for (const t of u.tells_detected)
                lines.push(`  - ${t}`);
        }
        if (u.direction_anchor) {
            lines.push(`- **去 AI 味方向锚点**: ${u.direction_anchor}`);
        }
        if (u.recommended_passes.length > 0) {
            lines.push(`- **建议改造顺序 (Unslop Passes)**: ${u.recommended_passes.map((p) => `\`${p}\``).join(" → ")}`);
        }
        lines.push(`- **总体去味建议**: ${u.summary_advice}`);
        lines.push("");
    }
    // Dedicated Copy Economy / Redundancy (Delete Test) Assessment Card
    if (session.copy_assessment) {
        const c = session.copy_assessment;
        const bloatBadge = {
            lean: "🟢 LEAN（精炼克制）",
            mild: "🟡 MILD（轻度冗余）",
            bloated: "🟠 BLOATED（明显啰嗦/复读）",
            severe: "🔴 SEVERE（重度 Botsplaining / 废话堆砌）",
        };
        lines.push("## ✍️ 文字精简与去冗余体检（删字测试 / Delete Test）");
        lines.push("");
        lines.push(`- **文案冗余等级**: ${bloatBadge[c.bloat_level] ?? c.bloat_level}`);
        lines.push(`- **整体判断**: ${c.summary_verdict}`);
        if (c.cut_candidates.length > 0) {
            lines.push("");
            lines.push("| 位置 | 原文 | 建议动作 | 删/改后 | 为什么非必要 |");
            lines.push("| :--- | :--- | :--- | :--- | :--- |");
            for (const item of c.cut_candidates) {
                const sug = item.action === "delete" && !item.suggested ? "*(直接删除)*" : item.suggested.replaceAll("|", "/");
                lines.push(`| ${item.location.replaceAll("|", "/")} | ${item.original.replaceAll("|", "/")} | \`${item.action}\` | ${sug} | ${item.why_unnecessary.replaceAll("|", "/")} |`);
            }
        }
        if (c.preserved_critical_copy.length > 0) {
            lines.push("");
            lines.push(`- **已保护的必要安心信息（切勿误删）**: ${c.preserved_critical_copy.join("；")}`);
        }
        lines.push("");
    }
    // Dedicated Logical Coherence & Flow Continuity Assessment Card
    if (session.flow_assessment) {
        const fl = session.flow_assessment;
        const coherenceBadge = {
            coherent: "🟢 COHERENT（主链路闭环顺滑、前后一致）",
            minor_gaps: "🟡 MINOR GAPS（存在局部衔接摩擦或术语轻微漂移）",
            fragmented: "🟠 FRAGMENTED（多处状态脱节、假控件或死胡同）",
            broken: "🔴 BROKEN（核心链路断裂 / 假功能壳子严重）",
        };
        const statusIcon = {
            coherent: "✅ 连贯",
            friction: "⚠️ 摩擦",
            broken: "❌ 断裂",
        };
        lines.push("## 🔗 逻辑连贯性与任务闭环体检（Flow Coherence）");
        lines.push("");
        lines.push(`- **连贯性等级**: ${coherenceBadge[fl.coherence_level] ?? fl.coherence_level}`);
        lines.push(`- **整体判断**: ${fl.summary_verdict}`);
        if (fl.journeys_tested.length > 0) {
            lines.push("");
            lines.push("| 核心链路 | 入口承诺 | 合理预期 | 实测落点 | 判定 | 断裂类型 |");
            lines.push("| :--- | :--- | :--- | :--- | :--- | :--- |");
            for (const j of fl.journeys_tested) {
                lines.push(`| ${j.journey.replaceAll("|", "/")} | ${j.step_entry.replaceAll("|", "/")} | ${j.expected_outcome.replaceAll("|", "/")} | ${j.actual_outcome.replaceAll("|", "/")} | ${statusIcon[j.status] ?? j.status} | \`${j.break_type}\` |`);
            }
        }
        if (fl.terminology_conflicts.length > 0) {
            lines.push("");
            lines.push(`- **跨屏术语/概念分裂**: ${fl.terminology_conflicts.join("；")}`);
        }
        if (fl.broken_controls_or_dead_ends.length > 0) {
            lines.push(`- **假控件 / 死胡同 / 前置逻辑漏洞**: ${fl.broken_controls_or_dead_ends.join("；")}`);
        }
        if (fl.persistence_and_navigation_note) {
            lines.push(`- **刷新持久化与回退表现**: ${fl.persistence_and_navigation_note}`);
        }
        lines.push("");
    }
    // Dedicated AI-Native UX & Agent Interaction Assessment Card (conditional)
    if (session.ai_native_assessment) {
        const ai = session.ai_native_assessment;
        const maturityBadge = {
            exemplary: "🟢 EXEMPLARY（标杆级 AI 原生交互）",
            usable: "🟡 USABLE（可用，但仍有透明性或护栏打磨空间）",
            black_box: "🟠 BLACK BOX（黑盒等待/孤岛聊天框明显）",
            broken: "🔴 BROKEN（缺护栏易误覆盖或流式体验失控）",
        };
        lines.push("## 🧠 AI 原生交互与 Agent 体验体检（AI-Native UX）");
        lines.push("");
        lines.push(`- **成熟度等级**: ${maturityBadge[ai.maturity_level] ?? ai.maturity_level}`);
        lines.push(`- **整体判断**: ${ai.summary_verdict}`);
        if (ai.glass_box_transparency)
            lines.push(`- **透明思考过程 (GLASS-BOX-AI)**: ${ai.glass_box_transparency}`);
        if (ai.guardrails_and_undo)
            lines.push(`- **人在回路与防误操作护栏 (AI-GUARDRAIL-MISSING)**: ${ai.guardrails_and_undo}`);
        if (ai.context_integration)
            lines.push(`- **上下文融合与结构化交付 (CHAT-ISOLATION-SMELL)**: ${ai.context_integration}`);
        if (ai.streaming_stability)
            lines.push(`- **流式渲染稳定性 (STREAMING-CLS)**: ${ai.streaming_stability}`);
        if (ai.top_ai_ux_gaps.length > 0) {
            lines.push("- **核心 AI 体验短板**:");
            for (const gap of ai.top_ai_ux_gaps)
                lines.push(`  - ${gap}`);
        }
        lines.push("");
    }
    lines.push("## 1. 评审总览");
    lines.push("");
    lines.push(`共记录 **${sortedFindings.length} 条** 有效体验/审美/AI味问题： 🔴 P0 \`${counts.P0_BLOCKER}\` | 🟠 P1 \`${counts.P1_FRICTION}\` | 🟡 P2 \`${counts.P2_CRAFT}\` | ⚪ Nitpick \`${counts.NITPICK}\``);
    lines.push("");
    if (sortedFindings.length > 0) {
        lines.push("| ID | 严重度 | 维度 | 核心病灶 (What) | 影响视口 |");
        lines.push("| :--- | :--- | :--- | :--- | :--- |");
        for (const f of sortedFindings) {
            lines.push(`| \`${f.id}\` | ${f.severity} | \`${f.category}\` | ${f.what.replaceAll("|", "/")} | \`${f.viewport}\` |`);
        }
        lines.push("");
    }
    else {
        lines.push("> 尚未向账本提交 Findings。请使用 `ux-critic finding add` 记录经过证据校验的挑刺条目。");
        lines.push("");
    }
    lines.push("## 2. 详细挑刺清单（What / Why / How）");
    lines.push("");
    for (const f of sortedFindings) {
        lines.push(`### ${f.id} · ${SEVERITY_BADGE[f.severity]} — ${f.taste_principle}`);
        lines.push("");
        lines.push(`- **维度 / 视口**: \`${f.category}\` / \`${f.viewport}\``);
        if (f.context_link)
            lines.push(`- **语境关联**: ${f.context_link}`);
        lines.push(`- **病灶 (What)**: ${f.what}`);
        lines.push("");
        lines.push("**为什么伤体验 (Why)**：");
        lines.push(`- *用户视角*：${f.why.user_impact}`);
        lines.push(`- *产品视角*：${f.why.product_impact}`);
        lines.push("");
        lines.push("**改进建议 (How)**：");
        lines.push(`- **Quick Win（低成本立改）**：${f.recommendation.quick_win}`);
        lines.push(`- **Ideal Fix（体验最优解）**：${f.recommendation.ideal_fix}`);
        lines.push("");
        lines.push("**证据链 (Evidence)**：");
        if (f.evidence.target_selector)
            lines.push(`- 目标元素：\`${f.evidence.target_selector}\``);
        if (f.evidence.observed_quote)
            lines.push(`- 原文摘录：\`${f.evidence.observed_quote}\``);
        if (f.evidence.repro_steps.length > 0) {
            lines.push("- 复现步骤：");
            f.evidence.repro_steps.forEach((rs, idx) => lines.push(`  ${idx + 1}. ${rs}`));
        }
        if (Object.keys(f.evidence.probe_metrics).length > 0) {
            lines.push(`- 实测探针数据：\`${JSON.stringify(f.evidence.probe_metrics)}\``);
        }
        if (f.evidence.screenshots.length > 0) {
            lines.push(`- 截图证据：${f.evidence.screenshots.map((s) => `\`${s}\``).join(", ")}`);
        }
        if (f.evidence.step_ids.length > 0) {
            lines.push(`- 关联走查步骤：${f.evidence.step_ids.map((s) => `\`${s}\``).join(", ")}`);
        }
        lines.push("");
        lines.push(`- **验收条件 (Verification Hint)**：${f.verification_hint}`);
        lines.push("");
        lines.push("---");
        lines.push("");
    }
    const autoFlags = data.summary.auto_red_flags_detected;
    if (autoFlags.length > 0) {
        lines.push("## 3. 自动化探针红旗信号汇总");
        lines.push("");
        for (const flag of autoFlags)
            lines.push(`- ${flag}`);
        lines.push("");
    }
    if (session.steps.length > 0) {
        lines.push("## 4. 交互走查记录（Expected vs Actual）");
        lines.push("");
        lines.push("| Step | Driver | 操作 | 预期 | 实际 | 落差 |");
        lines.push("| :--- | :--- | :--- | :--- | :--- | :--- |");
        for (const s of session.steps) {
            const gapIcon = s.expectation_gap ? "⚠️ 是" : "✅ 否";
            lines.push(`| \`${s.step_id}\` | \`${s.driver}\` | ${s.action} | ${s.expected} | ${s.actual} | ${gapIcon} |`);
        }
        lines.push("");
    }
    return lines.join("\n");
}
function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}
function resolveImageToDataUri(imgPath, baseDir) {
    if (!imgPath)
        return null;
    const candidates = [imgPath];
    if (baseDir && !path.isAbsolute(imgPath)) {
        candidates.push(path.resolve(baseDir, imgPath));
    }
    for (const cand of candidates) {
        try {
            if (!fs.existsSync(cand))
                continue;
            const stat = fs.statSync(cand);
            if (!stat.isFile() || stat.size > 3 * 1024 * 1024)
                continue;
            const ext = path.extname(cand).toLowerCase();
            const mime = ext === ".jpg" || ext === ".jpeg"
                ? "image/jpeg"
                : ext === ".webp"
                    ? "image/webp"
                    : "image/png";
            const b64 = fs.readFileSync(cand).toString("base64");
            return `data:${mime};base64,${b64}`;
        }
        catch {
            continue;
        }
    }
    return null;
}
export function renderReportHtml(session, baseDir) {
    const data = buildReportJson(session);
    const ctx = session.context;
    const lens = data.active_taste_lens;
    const counts = data.summary.severity_counts;
    const sortedFindings = data.findings;
    const autoFlags = data.summary.auto_red_flags_detected;
    // Collect captured visual evidence frames from web probes
    const galleryItems = [];
    const seenSrc = new Set();
    const addFrame = (label, badge, p) => {
        if (!p || seenSrc.has(p))
            return;
        const uri = resolveImageToDataUri(p, baseDir);
        if (!uri)
            return;
        seenSrc.add(p);
        galleryItems.push({ label, badge, src: uri });
    };
    for (const probe of session.web_probes) {
        const viewports = (probe.viewports ?? {});
        for (const [vp, vpData] of Object.entries(viewports)) {
            addFrame(`${vp} 首屏实拍`, vp.toUpperCase(), vpData?.screenshots?.clean);
            addFrame(`${vp} 红框标注 (Set-of-Mark)`, `${vp.toUpperCase()} SoM`, vpData?.screenshots?.som_annotated);
            const sub = vpData?.torture?.submit_feedback_torture;
            if (sub?.tested) {
                addFrame(`${vp} 提交前 (Before)`, "150ms", sub.before_screenshot);
                addFrame(`${vp} 提交后 150ms`, "150ms", sub.after_150ms_screenshot);
                addFrame(`${vp} 帧差分热力图`, "DIFF", sub.visual_diff_150ms?.diff_image);
            }
        }
    }
    if (session.regression_guard?.visual_deltas) {
        for (const vd of session.regression_guard.visual_deltas) {
            addFrame(`${vd.viewport} 较上一轮视觉差异 (${vd.changed_pct}%)`, `ROUND DIFF`, vd.diff_image);
        }
    }
    const regressionHtml = session.regression_guard
        ? (() => {
            const rg = session.regression_guard;
            const badgeCls = rg.status === "regressed"
                ? "status-err"
                : rg.status === "converged"
                    ? "status-ok"
                    : rg.status === "improved"
                        ? "chip-accent"
                        : "status-warn";
            const metricRows = rg.metric_deltas
                .map((m) => {
                const cls = m.direction === "regressed" ? "status-err" : m.direction === "improved" ? "status-ok" : "";
                const label = m.direction === "regressed" ? "🚨 恶化" : m.direction === "improved" ? "✅ 改善" : "— 持平";
                return `<tr>
              <td><code>${escapeHtml(m.metric)}</code></td>
              <td><code>${escapeHtml(m.viewport)}</code></td>
              <td>${escapeHtml(m.previous)}</td>
              <td>${escapeHtml(m.current)}</td>
              <td><span class="chip ${cls}">${label}</span></td>
            </tr>`;
            })
                .join("");
            return `<section class="card">
          <div class="card-head">
            <h2>🔄 多轮迭代回归守卫（Round ${rg.round_number} vs <code>${escapeHtml(rg.previous_session_id)}</code>）</h2>
            <span class="chip ${badgeCls}">${escapeHtml(rg.status.toUpperCase())} · ${escapeHtml(rg.convergence_verdict)}</span>
          </div>
          <div class="card-body">
            <p class="lead">${escapeHtml(rg.convergence_note)}</p>
            ${rg.regressions_detected.length > 0
                ? `<div class="sub-block"><strong>🚨 检测到回归退步（请先修复再继续）：</strong><ul class="flag-list">${rg.regressions_detected.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul></div>`
                : ""}
            ${rg.fixed_since_previous.length > 0
                ? `<div class="guardrail"><strong>✅ 较上一轮已修复 (${rg.fixed_since_previous.length} 项)：</strong>${escapeHtml(rg.fixed_since_previous.slice(0, 6).join("；"))}</div>`
                : ""}
            ${rg.metric_deltas.length > 0
                ? `<div class="table-wrap"><table><thead><tr><th>指标</th><th>视口</th><th>上一轮</th><th>本轮</th><th>趋势</th></tr></thead><tbody>${metricRows}</tbody></table></div>`
                : ""}
            ${rg.previous_decisions_locked.length > 0
                ? `<p class="muted"><strong>🔒 上一轮已锁定决策（禁左右互搏）：</strong>${escapeHtml(rg.previous_decisions_locked.slice(0, 5).join("；"))}</p>`
                : ""}
          </div>
        </section>`;
        })()
        : "";
    const galleryHtml = galleryItems.length > 0
        ? `<section class="card">
          <div class="card-head">
            <h2>📸 真机截屏与探针证据（点击放大）</h2>
            <span class="muted">${galleryItems.length} 张内嵌实拍图 · 离线可直接查看</span>
          </div>
          <div class="gallery-grid">
            ${galleryItems
            .map((item) => `<figure class="shot-card" data-zoom-src="${item.src}" data-zoom-label="${escapeHtml(item.label)}">
                  <div class="shot-img-wrap"><img src="${item.src}" alt="${escapeHtml(item.label)}" loading="lazy" /></div>
                  <figcaption><span class="chip">${escapeHtml(item.badge)}</span><span>${escapeHtml(item.label)}</span></figcaption>
                </figure>`)
            .join("")}
          </div>
        </section>`
        : "";
    const aestheticHtml = session.aesthetic_assessment
        ? (() => {
            const a = session.aesthetic_assessment;
            return `<section class="card">
          <div class="card-head">
            <h2>🎨 整体审美诊断（Impeccable 维度）</h2>
            <span class="chip">Mode: ${escapeHtml(a.surface_mode)}</span>
          </div>
          <div class="card-body">
            ${a.signature_keep_list && a.signature_keep_list.length > 0
                ? `<div class="guardrail"><strong>✨ 必须保护的创意灵魂与记忆点（DO NOT FLATTEN）：</strong>${escapeHtml(a.signature_keep_list.join("；"))}</div>`
                : ""}
            <p class="lead">${escapeHtml(a.overall_verdict)}</p>
            <div class="kv-grid">
              ${a.typography_and_hierarchy ? `<div><strong>排版与字阶</strong><p>${escapeHtml(a.typography_and_hierarchy)}</p></div>` : ""}
              ${a.color_and_restraint ? `<div><strong>色彩与克制度</strong><p>${escapeHtml(a.color_and_restraint)}</p></div>` : ""}
              ${a.spacing_and_rhythm ? `<div><strong>留白与空间韵律</strong><p>${escapeHtml(a.spacing_and_rhythm)}</p></div>` : ""}
            </div>
            ${a.top_gaps.length > 0
                ? `<div class="sub-block"><strong>最拉低高级感的短板</strong><ul>${a.top_gaps.map((g) => `<li>${escapeHtml(g)}</li>`).join("")}</ul></div>`
                : ""}
            ${a.recommended_moves.length > 0
                ? `<div class="chip-row"><span class="muted">推荐设计动作：</span>${a.recommended_moves.map((m) => `<span class="chip chip-accent">${escapeHtml(m)}</span>`).join("")}</div>`
                : ""}
          </div>
        </section>`;
        })()
        : "";
    const unslopHtml = session.ai_slop_assessment
        ? (() => {
            const u = session.ai_slop_assessment;
            const badgeText = SLOP_LEVEL_BADGE[u.slop_level] ?? u.slop_level;
            return `<section class="card">
          <div class="card-head">
            <h2>🤖 AI 味专项体检（Unslop + Swap Test）</h2>
            <span class="chip">${escapeHtml(badgeText)}</span>
          </div>
          <div class="card-body">
            <p class="lead"><strong>换名测试 (Swap Test)：</strong>${u.swap_test_passed ? "✅ 通过" : "❌ 未通过"} — ${escapeHtml(u.swap_test_note)}</p>
            ${u.tells_detected.length > 0
                ? `<div class="chip-row">${u.tells_detected.map((t) => `<span class="chip chip-warn">${escapeHtml(t)}</span>`).join("")}</div>`
                : ""}
            ${u.direction_anchor ? `<p><strong>去 AI 味方向锚点：</strong>${escapeHtml(u.direction_anchor)}</p>` : ""}
            ${u.recommended_passes.length > 0
                ? `<p><strong>建议改造顺序：</strong>${u.recommended_passes.map((p) => `<code>${escapeHtml(p)}</code>`).join(" → ")}</p>`
                : ""}
            <p class="muted">${escapeHtml(u.summary_advice)}</p>
          </div>
        </section>`;
        })()
        : "";
    const copyHtml = session.copy_assessment
        ? (() => {
            const c = session.copy_assessment;
            const rows = c.cut_candidates
                .map((item) => {
                const sugHtml = item.action === "delete" && !item.suggested
                    ? `<span class="diff-del-badge">直接删除</span>`
                    : `<span class="diff-add">${escapeHtml(item.suggested)}</span>`;
                return `<tr>
              <td>${escapeHtml(item.location)}</td>
              <td><del class="diff-del">${escapeHtml(item.original)}</del></td>
              <td><code>${escapeHtml(item.action)}</code></td>
              <td>${sugHtml}</td>
              <td class="muted">${escapeHtml(item.why_unnecessary)}</td>
            </tr>`;
            })
                .join("");
            return `<section class="card">
          <div class="card-head">
            <h2>✍️ 文字精简与去冗余体检（删字测试 / Delete Test）</h2>
            <span class="chip">Bloat: ${escapeHtml(c.bloat_level.toUpperCase())}</span>
          </div>
          <div class="card-body">
            <p class="lead">${escapeHtml(c.summary_verdict)}</p>
            ${c.cut_candidates.length > 0
                ? `<div class="table-wrap"><table><thead><tr><th>位置</th><th>原文（建议删/改）</th><th>动作</th><th>删/改后</th><th>为什么非必要</th></tr></thead><tbody>${rows}</tbody></table></div>`
                : ""}
            ${c.preserved_critical_copy.length > 0
                ? `<p class="guardrail"><strong>🛡️ 已保护的必要安心信息（切勿误删）：</strong>${escapeHtml(c.preserved_critical_copy.join("；"))}</p>`
                : ""}
          </div>
        </section>`;
        })()
        : "";
    const flowHtml = session.flow_assessment
        ? (() => {
            const fl = session.flow_assessment;
            const statusCls = {
                coherent: "status-ok",
                friction: "status-warn",
                broken: "status-err",
            };
            const statusTxt = {
                coherent: "✅ 连贯",
                friction: "⚠️ 摩擦",
                broken: "❌ 断裂",
            };
            const rows = fl.journeys_tested
                .map((j) => `<tr>
              <td><strong>${escapeHtml(j.journey)}</strong></td>
              <td>${escapeHtml(j.step_entry)}</td>
              <td>${escapeHtml(j.expected_outcome)}</td>
              <td>${escapeHtml(j.actual_outcome)}</td>
              <td><span class="chip ${statusCls[j.status] ?? ""}">${statusTxt[j.status] ?? escapeHtml(j.status)}</span></td>
              <td><code>${escapeHtml(j.break_type)}</code></td>
            </tr>`)
                .join("");
            return `<section class="card">
          <div class="card-head">
            <h2>🔗 逻辑连贯性与任务闭环体检（Flow Coherence）</h2>
            <span class="chip">Coherence: ${escapeHtml(fl.coherence_level.toUpperCase())}</span>
          </div>
          <div class="card-body">
            <p class="lead">${escapeHtml(fl.summary_verdict)}</p>
            ${fl.journeys_tested.length > 0
                ? `<div class="table-wrap"><table><thead><tr><th>核心链路</th><th>入口承诺</th><th>合理预期</th><th>实测落点</th><th>判定</th><th>断裂类型</th></tr></thead><tbody>${rows}</tbody></table></div>`
                : ""}
            ${fl.terminology_conflicts.length > 0 ? `<p><strong>术语/概念分裂：</strong>${escapeHtml(fl.terminology_conflicts.join("；"))}</p>` : ""}
            ${fl.broken_controls_or_dead_ends.length > 0 ? `<p><strong>假控件 / 死胡同 / 前置漏洞：</strong>${escapeHtml(fl.broken_controls_or_dead_ends.join("；"))}</p>` : ""}
            ${fl.persistence_and_navigation_note ? `<p class="muted"><strong>刷新与回退表现：</strong>${escapeHtml(fl.persistence_and_navigation_note)}</p>` : ""}
          </div>
        </section>`;
        })()
        : "";
    const aiNativeHtml = session.ai_native_assessment
        ? (() => {
            const ai = session.ai_native_assessment;
            const levelCls = {
                exemplary: "status-ok",
                usable: "chip-accent",
                black_box: "status-warn",
                broken: "status-err",
            };
            return `<section class="card">
          <div class="card-head">
            <h2>🧠 AI 原生交互与 Agent 体验体检（AI-Native UX）</h2>
            <span class="chip ${levelCls[ai.maturity_level] ?? ""}">Maturity: ${escapeHtml(ai.maturity_level.toUpperCase())}</span>
          </div>
          <div class="card-body">
            <p class="lead">${escapeHtml(ai.summary_verdict)}</p>
            <div class="kv-grid">
              ${ai.glass_box_transparency ? `<div><strong>透明思考过程 (GLASS-BOX-AI)</strong><p>${escapeHtml(ai.glass_box_transparency)}</p></div>` : ""}
              ${ai.guardrails_and_undo ? `<div><strong>人在回路与撤销护栏 (AI-GUARDRAIL)</strong><p>${escapeHtml(ai.guardrails_and_undo)}</p></div>` : ""}
              ${ai.context_integration ? `<div><strong>上下文融合与结构化交付</strong><p>${escapeHtml(ai.context_integration)}</p></div>` : ""}
              ${ai.streaming_stability ? `<div><strong>流式渲染稳定性 (STREAMING-CLS)</strong><p>${escapeHtml(ai.streaming_stability)}</p></div>` : ""}
            </div>
            ${ai.top_ai_ux_gaps.length > 0
                ? `<div class="sub-block"><strong>核心 AI 体验短板</strong><ul>${ai.top_ai_ux_gaps.map((g) => `<li>${escapeHtml(g)}</li>`).join("")}</ul></div>`
                : ""}
          </div>
        </section>`;
        })()
        : "";
    const findingsHtml = sortedFindings.length > 0
        ? sortedFindings
            .map((f) => `<article class="finding-card" data-sev="${escapeHtml(f.severity)}">
              <div class="finding-head">
                <div class="finding-title">
                  <span class="sev-pill sev-${escapeHtml(f.severity)}">${escapeHtml(f.id)} · ${escapeHtml(f.severity)}</span>
                  <h3>${escapeHtml(f.taste_principle)}</h3>
                </div>
                <div class="chip-row">
                  <span class="chip">${escapeHtml(f.category)}</span>
                  <span class="chip">${escapeHtml(f.viewport)}</span>
                </div>
              </div>
              <p class="what"><strong>病灶 (What)：</strong>${escapeHtml(f.what)}</p>
              <div class="two-col">
                <div class="sub-card">
                  <div class="sub-label">👤 用户视角 (Why)</div>
                  <p>${escapeHtml(f.why.user_impact)}</p>
                </div>
                <div class="sub-card">
                  <div class="sub-label">📈 产品视角 (Why)</div>
                  <p>${escapeHtml(f.why.product_impact)}</p>
                </div>
              </div>
              <div class="two-col">
                <div class="sub-card fix-quick">
                  <div class="sub-label">⚡ Quick Win（立改方案）</div>
                  <p>${escapeHtml(f.recommendation.quick_win)}</p>
                </div>
                <div class="sub-card fix-ideal">
                  <div class="sub-label">✨ Ideal Fix（最优解）</div>
                  <p>${escapeHtml(f.recommendation.ideal_fix)}</p>
                </div>
              </div>
              <div class="verify-line"><strong>验收标准：</strong>${escapeHtml(f.verification_hint)}</div>
            </article>`)
            .join("")
        : `<p class="muted">尚未向账本提交结构化 Findings（可在顶部查看自动化探针红旗与截屏证据）。</p>`;
    const redFlagsHtml = autoFlags.length > 0
        ? `<section class="card">
          <div class="card-head">
            <h2>🚩 自动化探针红旗信号汇总</h2>
            <span class="muted">${autoFlags.length} 条</span>
          </div>
          <div class="card-body">
            <ul class="flag-list">${autoFlags.map((fl) => `<li>${escapeHtml(fl)}</li>`).join("")}</ul>
          </div>
        </section>`
        : "";
    const previewPath = baseDir ? path.join(baseDir, "preview.html") : null;
    const hasPreview = Boolean(previewPath && fs.existsSync(previewPath));
    return `<!DOCTYPE html>
<html lang="zh-CN" data-theme="light">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>UX Critic 可视化体验报告 — ${escapeHtml(ctx.target)}</title>
  <style>
    :root, [data-theme="light"] {
      --bg: #f5f7fa;
      --surface: #ffffff;
      --surface-2: #f8fafc;
      --border: #e2e8f0;
      --text: #0f172a;
      --muted: #475569;
      --accent: #2563eb;
      --accent-soft: #eff6ff;
      --ok: #15803d;
      --ok-bg: #f0fdf4;
      --warn: #b45309;
      --warn-bg: #fffbeb;
      --err: #b91c1c;
      --err-bg: #fef2f2;
      --shadow: 0 4px 16px -4px rgba(15, 23, 42, 0.08);
    }
    [data-theme="dark"] {
      --bg: #0f1218;
      --surface: #171b24;
      --surface-2: #1e2430;
      --border: #2a3242;
      --text: #f1f5f9;
      --muted: #94a3b8;
      --accent: #60a5fa;
      --accent-soft: rgba(96, 165, 250, 0.14);
      --ok: #4ade80;
      --ok-bg: rgba(74, 222, 128, 0.12);
      --warn: #fbbf24;
      --warn-bg: rgba(251, 191, 36, 0.12);
      --err: #f87171;
      --err-bg: rgba(248, 113, 113, 0.14);
      --shadow: 0 8px 24px -6px rgba(0, 0, 0, 0.45);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Noto Sans SC", sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.55;
      font-size: 14px;
    }
    .container { max-width: 1120px; margin: 0 auto; padding: 20px 18px 48px; display: flex; flex-direction: column; gap: 18px; }
    .topbar {
      position: sticky; top: 0; z-index: 20;
      background: var(--surface); border-bottom: 1px solid var(--border);
      padding: 12px 18px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
    }
    .topbar-title { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .topbar-title h1 { margin: 0; font-size: 16px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 560px; }
    .brand-tag { background: var(--accent); color: #fff; padding: 2px 8px; border-radius: 6px; font-size: 12px; font-weight: 700; }
    .topbar-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .btn {
      border: 1px solid var(--border); background: var(--surface-2); color: var(--text);
      padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 600; cursor: pointer; text-decoration: none;
    }
    .btn-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
    .summary-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
    .metric {
      background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; box-shadow: var(--shadow);
    }
    .metric .m-label { font-size: 12px; color: var(--muted); }
    .metric .m-val { font-size: 20px; font-weight: 700; margin-top: 2px; }
    .card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 12px; overflow: hidden; box-shadow: var(--shadow);
    }
    .card-head {
      padding: 12px 16px; border-bottom: 1px solid var(--border);
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;
    }
    .card-head h2 { margin: 0; font-size: 15px; font-weight: 700; }
    .card-body { padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; }
    .lead { margin: 0; font-size: 14px; font-weight: 500; }
    .muted { color: var(--muted); font-size: 12px; }
    .chip-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .chip {
      display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px;
      font-size: 12px; background: var(--surface-2); border: 1px solid var(--border); color: var(--text);
    }
    .chip-accent { background: var(--accent-soft); color: var(--accent); border-color: transparent; font-weight: 600; }
    .chip-warn { background: var(--warn-bg); color: var(--warn); border-color: transparent; }
    .status-ok { background: var(--ok-bg); color: var(--ok); border-color: transparent; font-weight: 600; }
    .status-warn { background: var(--warn-bg); color: var(--warn); border-color: transparent; font-weight: 600; }
    .status-err { background: var(--err-bg); color: var(--err); border-color: transparent; font-weight: 600; }
    .gallery-grid { padding: 14px 16px; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
    .shot-card {
      margin: 0; border: 1px solid var(--border); border-radius: 10px; overflow: hidden;
      background: var(--surface-2); cursor: zoom-in; transition: transform 160ms ease, box-shadow 160ms ease;
    }
    .shot-card:hover { transform: translateY(-2px); box-shadow: var(--shadow); }
    .shot-img-wrap { height: 180px; overflow: hidden; background: var(--bg); display: flex; align-items: center; justify-content: center; }
    .shot-img-wrap img { width: 100%; height: 100%; object-fit: cover; object-position: top; }
    .shot-card figcaption { padding: 8px 10px; font-size: 12px; display: flex; align-items: center; gap: 8px; }
    .kv-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
    .kv-grid p { margin: 4px 0 0; font-size: 13px; color: var(--muted); }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--border); vertical-align: top; }
    th { font-size: 12px; color: var(--muted); background: var(--surface-2); }
    .diff-del { color: var(--err); background: var(--err-bg); padding: 1px 4px; border-radius: 4px; }
    .diff-del-badge { color: var(--err); font-size: 12px; font-weight: 600; }
    .diff-add { color: var(--ok); background: var(--ok-bg); padding: 1px 6px; border-radius: 4px; font-weight: 500; }
    .guardrail { margin: 0; padding: 8px 12px; border-radius: 8px; background: var(--ok-bg); color: var(--ok); font-size: 12px; }
    .filter-bar { display: flex; flex-wrap: wrap; gap: 6px; }
    .filter-btn { border: 1px solid var(--border); background: var(--surface-2); color: var(--muted); padding: 4px 10px; border-radius: 999px; font-size: 12px; cursor: pointer; }
    .filter-btn.active { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
    .finding-card { border: 1px solid var(--border); border-radius: 10px; padding: 14px; background: var(--surface-2); display: flex; flex-direction: column; gap: 10px; }
    .finding-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; }
    .finding-title { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .finding-title h3 { margin: 0; font-size: 14px; }
    .sev-pill { padding: 2px 8px; border-radius: 6px; font-size: 12px; font-weight: 700; }
    .sev-P0_BLOCKER { background: var(--err-bg); color: var(--err); }
    .sev-P1_FRICTION { background: var(--warn-bg); color: var(--warn); }
    .sev-P2_CRAFT { background: var(--accent-soft); color: var(--accent); }
    .sev-NITPICK { background: var(--surface); color: var(--muted); border: 1px solid var(--border); }
    .what { margin: 0; }
    .two-col { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px; }
    .sub-card { background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; }
    .sub-card p { margin: 4px 0 0; font-size: 13px; color: var(--muted); }
    .sub-label { font-size: 12px; font-weight: 700; }
    .fix-quick { border-left: 3px solid var(--ok); }
    .fix-ideal { border-left: 3px solid var(--accent); }
    .verify-line { font-size: 12px; color: var(--muted); }
    .flag-list { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; font-size: 13px; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; background: var(--surface-2); padding: 1px 5px; border-radius: 4px; border: 1px solid var(--border); }
    .lightbox {
      position: fixed; inset: 0; z-index: 50; background: rgba(0, 0, 0, 0.82);
      display: none; align-items: center; justify-content: center; padding: 24px; cursor: zoom-out;
    }
    .lightbox.open { display: flex; }
    .lightbox-inner { max-width: 94vw; max-height: 90vh; display: flex; flex-direction: column; gap: 8px; align-items: center; }
    .lightbox img { max-width: 94vw; max-height: 84vh; border-radius: 8px; background: #fff; }
    .lightbox-cap { color: #f8fafc; font-size: 13px; }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-title">
      <span class="brand-tag">UX Critic</span>
      <h1>${escapeHtml(ctx.target)}</h1>
      <span class="chip">${escapeHtml(ctx.platform)} · ${escapeHtml(lens.resolved_surface_mode)}</span>
    </div>
    <div class="topbar-actions">
      ${hasPreview ? `<a class="btn btn-primary" href="./preview.html" target="_blank">✨ 打开交互式 Before/After 预演</a>` : ""}
      <button id="theme-toggle" class="btn" type="button">🌙 切换暗色主题</button>
    </div>
  </header>

  <main class="container">
    <section class="summary-strip">
      <div class="metric"><div class="m-label">总计有效挑刺</div><div class="m-val">${sortedFindings.length}</div></div>
      <div class="metric"><div class="m-label">🔴 P0 阻断</div><div class="m-val" style="color: var(--err);">${counts.P0_BLOCKER}</div></div>
      <div class="metric"><div class="m-label">🟠 P1 明显摩擦</div><div class="m-val" style="color: var(--warn);">${counts.P1_FRICTION}</div></div>
      <div class="metric"><div class="m-label">🟡 P2 工艺打磨</div><div class="m-val" style="color: var(--accent);">${counts.P2_CRAFT}</div></div>
      <div class="metric"><div class="m-label">🚩 自动红旗探针</div><div class="m-val">${autoFlags.length}</div></div>
    </section>

    ${regressionHtml}
    ${galleryHtml}
    ${aestheticHtml}
    ${unslopHtml}
    ${copyHtml}
    ${flowHtml}
    ${aiNativeHtml}

    <section class="card">
      <div class="card-head">
        <h2>🔍 详细挑刺清单（What / Why / How）</h2>
        <div class="filter-bar" role="group" aria-label="严重度筛选">
          <button type="button" class="filter-btn active" data-filter="ALL">全部 (${sortedFindings.length})</button>
          <button type="button" class="filter-btn" data-filter="P0_BLOCKER">🔴 P0 (${counts.P0_BLOCKER})</button>
          <button type="button" class="filter-btn" data-filter="P1_FRICTION">🟠 P1 (${counts.P1_FRICTION})</button>
          <button type="button" class="filter-btn" data-filter="P2_CRAFT">🟡 P2 (${counts.P2_CRAFT})</button>
          <button type="button" class="filter-btn" data-filter="NITPICK">⚪ Nitpick (${counts.NITPICK})</button>
        </div>
      </div>
      <div class="card-body">${findingsHtml}</div>
    </section>

    ${redFlagsHtml}
  </main>

  <div id="lightbox" class="lightbox" role="dialog" aria-modal="true" aria-label="截图放大预览">
    <div class="lightbox-inner">
      <img id="lightbox-img" src="" alt="" />
      <div id="lightbox-cap" class="lightbox-cap"></div>
    </div>
  </div>

  <script>
    (function () {
      const root = document.documentElement;
      const themeBtn = document.getElementById('theme-toggle');
      themeBtn.addEventListener('click', () => {
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        themeBtn.textContent = next === 'dark' ? '☀️ 切换浅色主题' : '🌙 切换暗色主题';
      });

      document.querySelectorAll('.filter-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const f = btn.getAttribute('data-filter');
          document.querySelectorAll('.filter-btn').forEach((b) => b.classList.toggle('active', b === btn));
          document.querySelectorAll('.finding-card').forEach((card) => {
            const match = f === 'ALL' || card.getAttribute('data-sev') === f;
            card.style.display = match ? '' : 'none';
          });
        });
      });

      const lb = document.getElementById('lightbox');
      const lbImg = document.getElementById('lightbox-img');
      const lbCap = document.getElementById('lightbox-cap');
      document.querySelectorAll('.shot-card').forEach((card) => {
        card.addEventListener('click', () => {
          lbImg.src = card.getAttribute('data-zoom-src') || '';
          lbCap.textContent = card.getAttribute('data-zoom-label') || '';
          lb.classList.add('open');
        });
      });
      lb.addEventListener('click', () => lb.classList.remove('open'));
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') lb.classList.remove('open');
      });
    })();
  </script>
</body>
</html>`;
}
export function writeReports(session, outDir, mdName = "report.md", jsonName = "report.json", htmlName = "report.html") {
    fs.mkdirSync(outDir, { recursive: true });
    const mdPath = path.join(outDir, mdName);
    const jsonPath = path.join(outDir, jsonName);
    const htmlPath = path.join(outDir, htmlName);
    const reportObj = buildReportJson(session);
    fs.writeFileSync(jsonPath, JSON.stringify(reportObj, null, 2), "utf-8");
    fs.writeFileSync(mdPath, renderReportMarkdown(session), "utf-8");
    fs.writeFileSync(htmlPath, renderReportHtml(session, outDir), "utf-8");
    return { markdown: mdPath, json: jsonPath, html: htmlPath };
}
