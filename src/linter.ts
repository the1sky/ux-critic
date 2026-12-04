/** Deterministic Critique Quality Linter — rejects platitudes and enforces evidence + dual-Why. */

import { AuditSession, Finding, ProjectTasteContract } from "./models.js";

const BANNED_PLATITUDES: RegExp[] = [
  /整体(来看|来说)?(比较|还)?(简洁|美观|不错|良好)/i,
  /建议进一步优化(用户)?体验/i,
  /可以(考虑)?优化(一下)?(界面|视觉|交互|用户体验)/i,
  /提升(整体)?(用户)?体验/i,
  /增强用户粘性/i,
  /\boverall\s+(looks|is)\s+(good|clean|nice)\b/i,
  /\bconsider\s+improving\s+(the\s+)?(ux|user experience|ui)\b/i,
  /\benhance\s+(overall\s+)?(ux|user experience)\b/i,
  /\bcould\s+be\s+better\b/i,
];

const VAGUE_ONLY_RECOMMENDATIONS: RegExp[] = [
  /^建议优化.{0,8}$/i,
  /^优化.{0,8}$/i,
  /^improve\s+.{0,16}$/i,
  /^optimize\s+.{0,16}$/i,
];

export interface LintResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

function norm(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

export function lintFinding(
  finding: Finding,
  contract?: ProjectTasteContract,
  sessionCalibrated = true,
): LintResult {
  const res: LintResult = { ok: true, errors: [], warnings: [] };
  const addError = (msg: string) => {
    res.ok = false;
    res.errors.push(msg);
  };
  const addWarning = (msg: string) => {
    res.warnings.push(msg);
  };

  // 1. Anti-banal platitude scan
  const fieldsToScan: Array<[string, string]> = [
    ["what", finding.what],
    ["why.user_impact", finding.why.user_impact],
    ["why.product_impact", finding.why.product_impact],
    ["recommendation.quick_win", finding.recommendation.quick_win],
    ["recommendation.ideal_fix", finding.recommendation.ideal_fix],
  ];
  for (const [fname, value] of fieldsToScan) {
    for (const pattern of BANNED_PLATITUDES) {
      if (pattern.test(value)) {
        addError(
          `[${fname}] 包含禁用空话/客套模板 (匹配 '${pattern.source}')。请直接指出具体病灶、具体位置与可落地改法。`,
        );
      }
    }
  }

  // 2. Substance checks
  if (finding.what.trim().length < 10) {
    addError("[what] 描述过短（<10字符），必须精准说明观察到的具体问题。");
  }
  if (finding.taste_principle.trim().length < 3) {
    addError("[taste_principle] 必须指明违背的具体体验原则或底线。");
  }

  // 3. Evidence Gate
  const ev = finding.evidence;
  const hasEvidence =
    ev.repro_steps.length > 0 ||
    ev.screenshots.length > 0 ||
    ev.step_ids.length > 0 ||
    Object.keys(ev.probe_metrics).length > 0 ||
    Boolean(ev.target_selector && ev.target_selector.trim()) ||
    Boolean(ev.observed_quote && ev.observed_quote.trim());

  if (!hasEvidence) {
    addError(
      "[evidence] 违反「无证据不挑刺」纪律：至少提供 repro_steps / screenshots / step_ids / probe_metrics / target_selector / observed_quote 之一。",
    );
  }

  // 4. Dual-Layer Why Gate
  const uWhy = finding.why.user_impact.trim();
  const pWhy = finding.why.product_impact.trim();
  if (uWhy.length < 15) {
    addError("[why.user_impact] 过短（<15字符）：必须解释用户的心理预期落差、认知负担或情绪摩擦。");
  }
  if (pWhy.length < 15) {
    addError("[why.product_impact] 过短（<15字符）：必须解释对产品/业务的具体后果（跳出、误操作、廉价感、脏数据等）。");
  }
  if (uWhy && norm(uWhy) === norm(pWhy)) {
    addError("[why] user_impact 与 product_impact 内容重复，必须分别从「用户心理行为」和「产品后果」两层拆解。");
  }
  if (uWhy && norm(uWhy) === norm(finding.what)) {
    addError("[why.user_impact] 只是在复述 what，没有解释背后的原因 (Why)。");
  }

  // 5. Actionable Recommendation Gate
  const qw = finding.recommendation.quick_win.trim();
  const ideal = finding.recommendation.ideal_fix.trim();
  if (qw.length < 12) {
    addError("[recommendation.quick_win] 过短（<12字符）：必须给出具体可立刻执行的低成本改法（精确到文案/状态/样式/交互）。");
  }
  if (ideal.length < 12) {
    addError("[recommendation.ideal_fix] 过短（<12字符）：必须给出体验最优解。");
  }
  if (qw && norm(qw) === norm(ideal)) {
    addWarning("[recommendation] quick_win 与 ideal_fix 完全一致，建议区分低成本止血改法与高品味最优解。");
  }
  for (const pat of VAGUE_ONLY_RECOMMENDATIONS) {
    if (pat.test(qw)) addError("[recommendation.quick_win] 过于笼统，请给出具体改动方案。");
    if (pat.test(ideal)) addError("[recommendation.ideal_fix] 过于笼统，请给出具体改动方案。");
  }

  // 6. Verification Hint Gate
  if (finding.verification_hint.trim().length < 12) {
    addError("[verification_hint] 过短（<12字符）：必须给出下游 Agent 可执行的验收条件（改完后怎么证明修好了）。");
  }

  // 7. Context alignment warning
  if (sessionCalibrated && finding.context_link.trim().length < 6) {
    addWarning(
      "[context_link] 建议补充该问题与当前产品 5 轴定位（或普适体验底线）的具体关联，避免脱离语境批评。",
    );
  }

  // 8. Layer 3 Intentional Tradeoff Protection
  if (contract && contract.intentional_tradeoffs.length > 0) {
    const combined = norm(`${finding.what} ${qw} ${ideal} ${finding.taste_principle}`);
    for (const tradeoff of contract.intentional_tradeoffs) {
      const matched = tradeoff.keywords.filter((kw) => kw && combined.includes(norm(kw)));
      if (matched.length > 0 && !finding.tradeoff_override_reason) {
        addError(
          `[intentional_tradeoff:${tradeoff.id}] 该挑刺触及项目声明的「有意为之取舍」（命中关键词: ${JSON.stringify(matched)}；项目理由: ${tradeoff.reason}）。若确认这是失控而非合理取舍，请显式填写 tradeoff_override_reason 说明理由。`,
        );
      }
    }
  }

  return res;
}

export function lintSession(session: AuditSession): LintResult {
  const res: LintResult = { ok: true, errors: [], warnings: [] };
  if (session.context.calibration_mode === "uncalibrated") {
    res.warnings.push(
      "Session 仍处于 uncalibrated 状态：请先执行 Stage 0 `ux-critic session calibrate` 明确 5 轴产品定位假设。",
    );
  }
  if (session.findings.length > 10) {
    res.warnings.push(
      `当前共有 ${session.findings.length} 条 findings（超过建议上限 10 条）。遵循 Signal over Noise 原则，请去重合并并聚焦最扎眼的 Top 5-10 问题。`,
    );
  }

  const seen = new Set<string>();
  for (const finding of session.findings) {
    if (seen.has(finding.id)) {
      res.ok = false;
      res.errors.push(`发现重复 Finding ID: ${finding.id}`);
    }
    seen.add(finding.id);
    const fRes = lintFinding(
      finding,
      session.contract,
      session.context.calibration_mode !== "uncalibrated",
    );
    if (!fRes.ok) res.ok = false;
    for (const err of fRes.errors) res.errors.push(`${finding.id}: ${err}`);
    for (const warn of fRes.warnings) res.warnings.push(`${finding.id}: ${warn}`);
  }
  return res;
}
