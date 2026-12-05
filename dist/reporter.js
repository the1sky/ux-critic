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
export function writeReports(session, outDir, mdName = "report.md", jsonName = "report.json") {
    fs.mkdirSync(outDir, { recursive: true });
    const mdPath = path.join(outDir, mdName);
    const jsonPath = path.join(outDir, jsonName);
    const reportObj = buildReportJson(session);
    fs.writeFileSync(jsonPath, JSON.stringify(reportObj, null, 2), "utf-8");
    fs.writeFileSync(mdPath, renderReportMarkdown(session), "utf-8");
    return { markdown: mdPath, json: jsonPath };
}
