"""Dual-view report generator (Agent-consumable JSON + human-readable high-taste Markdown)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from .linter import lint_session
from .models import AuditSession, Severity
from .taste_kernel import build_active_taste_lens

SEVERITY_ORDER = {
    Severity.P0_BLOCKER: 0,
    Severity.P1_FRICTION: 1,
    Severity.P2_CRAFT: 2,
    Severity.NITPICK: 3,
}

SEVERITY_BADGE = {
    Severity.P0_BLOCKER: "🔴 P0 BLOCKER（体验阻断）",
    Severity.P1_FRICTION: "🟠 P1 FRICTION（明显别扭/摩擦）",
    Severity.P2_CRAFT: "🟡 P2 CRAFT（品味与工艺打磨）",
    Severity.NITPICK: "⚪ NITPICK（挑剔细节）",
}


def build_report_json(session: AuditSession) -> dict[str, Any]:
    """Build structured machine-readable report for downstream Coding Agents."""
    lens = build_active_taste_lens(session.context, session.contract)
    lint = lint_session(session)
    sorted_findings = sorted(session.findings, key=lambda f: (SEVERITY_ORDER[f.severity], f.id))

    counts = {sev.value: 0 for sev in Severity}
    for f in sorted_findings:
        counts[f.severity.value] += 1

    auto_flags: list[str] = []
    for probe in session.web_probes:
        auto_flags.extend(probe.get("auto_red_flags", []))

    return {
        "session_id": session.session_id,
        "generated_at": session.updated_at,
        "context": session.context.model_dump(),
        "active_taste_lens": lens,
        "lint_status": lint.to_dict(),
        "summary": {
            "total_findings": len(sorted_findings),
            "severity_counts": counts,
            "walkthrough_steps_recorded": len(session.steps),
            "web_probes_run": len(session.web_probes),
            "auto_red_flags_detected": auto_flags,
        },
        "findings": [f.model_dump() for f in sorted_findings],
        "verification_checklist": [
            {
                "finding_id": f.id,
                "severity": f.severity.value,
                "target_selector": f.evidence.target_selector,
                "verification_hint": f.verification_hint,
            }
            for f in sorted_findings
        ],
        "steps": [s.model_dump() for s in session.steps],
    }


def render_report_markdown(session: AuditSession) -> str:
    """Render a crisp, opinionated, evidence-backed Markdown UX critique report."""
    data = build_report_json(session)
    ctx = session.context
    lens = data["active_taste_lens"]
    counts = data["summary"]["severity_counts"]
    sorted_findings = sorted(session.findings, key=lambda f: (SEVERITY_ORDER[f.severity], f.id))

    lines: list[str] = []
    lines.append(f"# UX Critic 体验挑刺报告 — `{ctx.target}`")
    lines.append("")
    lines.append(f"- **Session ID**: `{session.session_id}`")
    lines.append(f"- **平台形态**: `{ctx.platform.value}`")
    lines.append(f"- **语境校准模式**: `{ctx.calibration_mode}`")
    if ctx.summary:
        lines.append(f"- **产品定位**: {ctx.summary}")
    if ctx.target_user:
        lines.append(f"- **目标用户**: {ctx.target_user}")
    lines.append("")

    # Stage 0 Context Banner
    lines.append("## 0. 本次评审使用的「品味尺子」（Stage 0 语境契约）")
    lines.append("")
    if lens.get("calibration_warning"):
        lines.append(f"> ⚠️ {lens['calibration_warning']}")
        lines.append("")
    lines.append("| 语境轴 | 本次设定 |")
    lines.append("| :--- | :--- |")
    axis_names = {
        "user_expertise": "用户熟手度",
        "usage_frequency": "使用频次",
        "action_risk": "操作风险",
        "primary_intent": "核心诉求",
        "mobility_context": "设备与场景",
    }
    for k, label in axis_names.items():
        lines.append(f"| **{label}** | {lens['axes_summary'][k]} |")
    lines.append("")
    if ctx.assumptions:
        lines.append("**定位假设明示**（若与你的真实定位不同，相关条目的权重应反向调整）：")
        for a in ctx.assumptions:
            lines.append(f"- {a}")
        lines.append("")
    if session.contract.intentional_tradeoffs:
        lines.append("**已尊重的项目有意取舍（Intentional Tradeoffs）**：")
        for t in session.contract.intentional_tradeoffs:
            lines.append(f"- `{t.id}`：{t.rule}（理由：{t.reason}）")
        lines.append("")

    # Executive Summary
    lines.append("## 1. 评审总览")
    lines.append("")
    lines.append(
        f"共记录 **{len(sorted_findings)} 条** 有效体验问题："
        f" 🔴 P0 `{counts['P0_BLOCKER']}` |"
        f" 🟠 P1 `{counts['P1_FRICTION']}` |"
        f" 🟡 P2 `{counts['P2_CRAFT']}` |"
        f" ⚪ Nitpick `{counts['NITPICK']}`"
    )
    lines.append("")

    if sorted_findings:
        lines.append("| ID | 严重度 | 维度 | 核心病灶 (What) | 影响视口 |")
        lines.append("| :--- | :--- | :--- | :--- | :--- |")
        for f in sorted_findings:
            lines.append(
                f"| `{f.id}` | {f.severity.value} | `{f.category.value}` | {f.what.replace('|', '/')} | `{f.viewport}` |"
            )
        lines.append("")
    else:
        lines.append("> 尚未向账本提交 Findings。请使用 `ux-critic finding add` 记录经过证据校验的挑刺条目。")
        lines.append("")

    # Detailed Findings
    lines.append("## 2. 详细挑刺清单（What / Why / How）")
    lines.append("")
    for f in sorted_findings:
        lines.append(f"### {f.id} · {SEVERITY_BADGE[f.severity]} — {f.taste_principle}")
        lines.append("")
        lines.append(f"- **维度 / 视口**: `{f.category.value}` / `{f.viewport}`")
        if f.context_link:
            lines.append(f"- **语境关联**: {f.context_link}")
        lines.append(f"- **病灶 (What)**: {f.what}")
        lines.append("")
        lines.append("**为什么伤体验 (Why)**：")
        lines.append(f"- *用户视角*：{f.why.user_impact}")
        lines.append(f"- *产品视角*：{f.why.product_impact}")
        lines.append("")
        lines.append("**改进建议 (How)**：")
        lines.append(f"- **Quick Win（低成本立改）**：{f.recommendation.quick_win}")
        lines.append(f"- **Ideal Fix（体验最优解）**：{f.recommendation.ideal_fix}")
        lines.append("")
        lines.append("**证据链 (Evidence)**：")
        if f.evidence.target_selector:
            lines.append(f"- 目标元素：`{f.evidence.target_selector}`")
        if f.evidence.observed_quote:
            lines.append(f"- 原文摘录：`{f.evidence.observed_quote}`")
        if f.evidence.repro_steps:
            lines.append("- 复现步骤：")
            for idx, rs in enumerate(f.evidence.repro_steps, 1):
                lines.append(f"  {idx}. {rs}")
        if f.evidence.probe_metrics:
            lines.append(f"- 实测探针数据：`{json.dumps(f.evidence.probe_metrics, ensure_ascii=False)}`")
        if f.evidence.screenshots:
            lines.append(f"- 截图证据：{', '.join(f'`{s}`' for s in f.evidence.screenshots)}")
        if f.evidence.step_ids:
            lines.append(f"- 关联走查步骤：{', '.join(f'`{s}`' for s in f.evidence.step_ids)}")
        lines.append("")
        lines.append(f"- **验收条件 (Verification Hint)**：{f.verification_hint}")
        lines.append("")
        lines.append("---")
        lines.append("")

    # Automated Red Flags & Walkthrough Trace
    if data["summary"]["auto_red_flags_detected"]:
        lines.append("## 3. 自动化探针红旗信号汇总")
        lines.append("")
        for flag in data["summary"]["auto_red_flags_detected"]:
            lines.append(f"- {flag}")
        lines.append("")

    if session.steps:
        lines.append("## 4. 交互走查记录（Expected vs Actual）")
        lines.append("")
        lines.append("| Step | Driver | 操作 | 预期 | 实际 | 落差 |")
        lines.append("| :--- | :--- | :--- | :--- | :--- | :--- |")
        for s in session.steps:
            gap_icon = "⚠️ 是" if s.expectation_gap else "✅ 否"
            lines.append(
                f"| `{s.step_id}` | `{s.driver}` | {s.action} | {s.expected} | {s.actual} | {gap_icon} |"
            )
        lines.append("")

    return "\n".join(lines)


def write_reports(
    session: AuditSession,
    out_dir: str | Path,
    md_name: str = "report.md",
    json_name: str = "report.json",
) -> dict[str, str]:
    """Write both Markdown and JSON reports to out_dir."""
    out_p = Path(out_dir)
    out_p.mkdir(parents=True, exist_ok=True)
    md_path = out_p / md_name
    json_path = out_p / json_name

    report_dict = build_report_json(session)
    json_path.write_text(json.dumps(report_dict, ensure_ascii=False, indent=2), encoding="utf-8")
    md_path.write_text(render_report_markdown(session), encoding="utf-8")
    return {"markdown": str(md_path), "json": str(json_path)}
