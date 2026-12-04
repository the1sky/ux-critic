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
        lint_status: lint,
        summary: {
            total_findings: sortedFindings.length,
            severity_counts: counts,
            walkthrough_steps_recorded: session.steps.length,
            web_probes_run: session.web_probes.length,
            auto_red_flags_detected: autoFlags,
        },
        findings: sortedFindings,
        verification_checklist: sortedFindings.map((f) => ({
            finding_id: f.id,
            severity: f.severity,
            target_selector: f.evidence.target_selector,
            verification_hint: f.verification_hint,
        })),
        steps: session.steps,
    };
}
export function renderReportMarkdown(session) {
    const data = buildReportJson(session);
    const ctx = session.context;
    const lens = data.active_taste_lens;
    const counts = data.summary.severity_counts;
    const sortedFindings = data.findings;
    const lines = [];
    lines.push(`# UX Critic 体验挑刺报告 — \`${ctx.target}\``);
    lines.push("");
    lines.push(`- **Session ID**: \`${session.session_id}\``);
    lines.push(`- **平台形态**: \`${ctx.platform}\``);
    lines.push(`- **语境校准模式**: \`${ctx.calibration_mode}\``);
    if (ctx.summary)
        lines.push(`- **产品定位**: ${ctx.summary}`);
    if (ctx.target_user)
        lines.push(`- **目标用户**: ${ctx.target_user}`);
    lines.push("");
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
    lines.push("## 1. 评审总览");
    lines.push("");
    lines.push(`共记录 **${sortedFindings.length} 条** 有效体验问题： 🔴 P0 \`${counts.P0_BLOCKER}\` | 🟠 P1 \`${counts.P1_FRICTION}\` | 🟡 P2 \`${counts.P2_CRAFT}\` | ⚪ Nitpick \`${counts.NITPICK}\``);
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
export function writeReports(session, outDir, mdName = "report.md", jsonName = "report.json") {
    fs.mkdirSync(outDir, { recursive: true });
    const mdPath = path.join(outDir, mdName);
    const jsonPath = path.join(outDir, jsonName);
    const reportObj = buildReportJson(session);
    fs.writeFileSync(jsonPath, JSON.stringify(reportObj, null, 2), "utf-8");
    fs.writeFileSync(mdPath, renderReportMarkdown(session), "utf-8");
    return { markdown: mdPath, json: jsonPath };
}
