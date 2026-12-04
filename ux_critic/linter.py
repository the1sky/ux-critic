"""Deterministic Critique Quality Linter — rejects generic platitudes and enforces evidence + dual-Why."""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from .models import AuditSession, Finding, ProjectTasteContract

# Banned generic filler phrases (Chinese + English) that signal low-taste platitudes.
BANNED_PLATITUDES: list[str] = [
    r"整体(来看|来说)?(比较|还)?(简洁|美观|不错|良好)",
    r"建议进一步优化(用户)?体验",
    r"可以(考虑)?优化(一下)?(界面|视觉|交互|用户体验)",
    r"提升(整体)?(用户)?体验",
    r"增强用户粘性",
    r"\boverall\s+(looks|is)\s+(good|clean|nice)\b",
    r"\bconsider\s+improving\s+(the\s+)?(ux|user experience|ui)\b",
    r"\benhance\s+(overall\s+)?(ux|user experience)\b",
    r"\bcould\s+be\s+better\b",
]

VAGUE_ONLY_RECOMMENDATIONS: list[str] = [
    r"^建议优化.{0,8}$",
    r"^优化.{0,8}$",
    r"^improve\s+.{0,16}$",
    r"^optimize\s+.{0,16}$",
]


@dataclass
class LintResult:
    ok: bool = True
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)

    def add_error(self, msg: str) -> None:
        self.ok = False
        self.errors.append(msg)

    def add_warning(self, msg: str) -> None:
        self.warnings.append(msg)

    def to_dict(self) -> dict[str, object]:
        return {"ok": self.ok, "errors": self.errors, "warnings": self.warnings}


def _norm(text: str) -> str:
    return re.sub(r"\s+", " ", text.strip().lower())


def lint_finding(
    finding: Finding,
    contract: ProjectTasteContract | None = None,
    session_calibrated: bool = True,
) -> LintResult:
    """Validate one Finding against ux-critic's strict evidence & taste discipline."""
    res = LintResult()

    # 1. Anti-banal platitude scan
    fields_to_scan = {
        "what": finding.what,
        "why.user_impact": finding.why.user_impact,
        "why.product_impact": finding.why.product_impact,
        "recommendation.quick_win": finding.recommendation.quick_win,
        "recommendation.ideal_fix": finding.recommendation.ideal_fix,
    }
    for fname, value in fields_to_scan.items():
        for pattern in BANNED_PLATITUDES:
            if re.search(pattern, value, flags=re.IGNORECASE):
                res.add_error(
                    f"[{fname}] 包含禁用空话/客套模板 (匹配 '{pattern}')。请直接指出具体病灶、具体位置与可落地改法。"
                )

    # 2. Substance checks
    if len(finding.what.strip()) < 10:
        res.add_error("[what] 描述过短（<10字符），必须精准说明观察到的具体问题。")

    if len(finding.taste_principle.strip()) < 3:
        res.add_error("[taste_principle] 必须指明违背的具体体验原则或底线。")

    # 3. Evidence Gate: at least one concrete proof anchor
    ev = finding.evidence
    has_evidence = any(
        [
            bool(ev.repro_steps),
            bool(ev.screenshots),
            bool(ev.step_ids),
            bool(ev.probe_metrics),
            bool(ev.target_selector and ev.target_selector.strip()),
            bool(ev.observed_quote and ev.observed_quote.strip()),
        ]
    )
    if not has_evidence:
        res.add_error(
            "[evidence] 违反「无证据不挑刺」纪律：至少提供 repro_steps / screenshots / step_ids / probe_metrics / target_selector / observed_quote 之一。"
        )

    # 4. Dual-Layer Why Gate
    u_why = finding.why.user_impact.strip()
    p_why = finding.why.product_impact.strip()
    if len(u_why) < 15:
        res.add_error("[why.user_impact] 过短（<15字符）：必须解释用户的心理预期落差、认知负担或情绪摩擦。")
    if len(p_why) < 15:
        res.add_error("[why.product_impact] 过短（<15字符）：必须解释对产品/业务的具体后果（跳出、误操作、廉价感、脏数据等）。")
    if _norm(u_why) == _norm(p_why) and u_why:
        res.add_error("[why] user_impact 与 product_impact 内容重复，必须分别从「用户心理行为」和「产品后果」两层拆解。")
    if _norm(u_why) == _norm(finding.what):
        res.add_error("[why.user_impact] 只是在复述 what，没有解释背后的原因 (Why)。")

    # 5. Actionable Recommendation Gate (Quick Win + Ideal Fix)
    qw = finding.recommendation.quick_win.strip()
    ideal = finding.recommendation.ideal_fix.strip()
    if len(qw) < 12:
        res.add_error("[recommendation.quick_win] 过短（<12字符）：必须给出具体可立刻执行的低成本改法（精确到文案/状态/样式/交互）。")
    if len(ideal) < 12:
        res.add_error("[recommendation.ideal_fix] 过短（<12字符）：必须给出体验最优解。")
    if _norm(qw) == _norm(ideal) and qw:
        res.add_warning("[recommendation] quick_win 与 ideal_fix 完全一致，建议区分低成本止血改法与高品味最优解。")
    for pat in VAGUE_ONLY_RECOMMENDATIONS:
        if re.match(pat, qw, flags=re.IGNORECASE):
            res.add_error("[recommendation.quick_win] 过于笼统，请给出具体改动方案。")
        if re.match(pat, ideal, flags=re.IGNORECASE):
            res.add_error("[recommendation.ideal_fix] 过于笼统，请给出具体改动方案。")

    # 6. Verification Hint Gate (for downstream Coding Agent loop)
    if len(finding.verification_hint.strip()) < 12:
        res.add_error("[verification_hint] 过短（<12字符）：必须给出下游 Agent 可执行的验收条件（改完后怎么证明修好了）。")

    # 7. Context alignment warning
    if session_calibrated and len(finding.context_link.strip()) < 6:
        res.add_warning(
            "[context_link] 建议补充该问题与当前产品 5 轴定位（或普适体验底线）的具体关联，避免脱离语境批评。"
        )

    # 8. Layer 3 Intentional Tradeoff Conflict Check
    if contract and contract.intentional_tradeoffs:
        combined = _norm(f"{finding.what} {qw} {ideal} {finding.taste_principle}")
        for tradeoff in contract.intentional_tradeoffs:
            matched_kws = [kw for kw in tradeoff.keywords if kw and _norm(kw) in combined]
            if matched_kws and not finding.tradeoff_override_reason:
                res.add_error(
                    f"[intentional_tradeoff:{tradeoff.id}] 该挑刺触及项目声明的「有意为之取舍」"
                    f"（命中关键词: {matched_kws}；项目理由: {tradeoff.reason}）。"
                    "若确认这是失控而非合理取舍，请显式填写 tradeoff_override_reason 说明理由。"
                )

    return res


def lint_session(session: AuditSession) -> LintResult:
    """Run quality checks across the full audit session."""
    res = LintResult()
    if session.context.calibration_mode == "uncalibrated":
        res.add_warning(
            "Session 仍处于 uncalibrated 状态：请先执行 Stage 0 `ux-critic session calibrate` 明确 5 轴产品定位假设。"
        )

    if len(session.findings) > 10:
        res.add_warning(
            f"当前共有 {len(session.findings)} 条 findings（超过建议上限 10 条）。遵循 Signal over Noise 原则，请去重合并并聚焦最扎眼的 Top 5-10 问题。"
        )

    seen_ids: set[str] = set()
    for finding in session.findings:
        if finding.id in seen_ids:
            res.add_error(f"发现重复 Finding ID: {finding.id}")
        seen_ids.add(finding.id)
        f_res = lint_finding(
            finding,
            contract=session.contract,
            session_calibrated=session.context.calibration_mode != "uncalibrated",
        )
        for err in f_res.errors:
            res.add_error(f"{finding.id}: {err}")
        for warn in f_res.warnings:
            res.add_warning(f"{finding.id}: {warn}")

    return res
