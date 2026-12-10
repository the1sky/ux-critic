/** Multi-round Regression Guard, Stop-When-Good Convergence Gate & Anti-Oscillation Lock. */

import fs from "node:fs";
import path from "node:path";
import {
  AuditSession,
  RegressionGuardSummary,
  RegressionGuardSummarySchema,
  RegressionMetricDelta,
  RegressionVisualDelta,
} from "./models.js";
import { computeFrameDiff } from "./visual_probes.js";

function latestProbe(arr: Array<Record<string, unknown>>): Record<string, any> | null {
  return arr.length > 0 ? (arr[arr.length - 1] as Record<string, any>) : null;
}

function collectStaticHighRiskFingerprints(codeProbe: Record<string, any> | null): Map<string, string> {
  const highRules = new Set([
    "THEME-UNDEFINED-CSS-TOKEN",
    "FLOW-NOOP-HANDLER",
    "FLOW-TODO-ALERT",
    "FLOW-DEAD-HREF",
    "MOTION-HARD-MOUNT-PANEL",
  ]);
  const map = new Map<string, string>();
  if (!codeProbe || !Array.isArray(codeProbe.matches)) return map;
  for (const m of codeProbe.matches as Array<Record<string, any>>) {
    const rid = String(m.rule_id || "");
    if (!highRules.has(rid)) continue;
    const fp = `${rid}::${m.file}::${String(m.snippet || "").trim()}`;
    map.set(fp, `[static][${rid}] ${m.file}:${m.line} — ${m.label}`);
  }
  return map;
}

function pushMetricDelta(
  deltas: RegressionMetricDelta[],
  regressions: string[],
  metric: string,
  viewport: string,
  prev: number,
  curr: number,
  regressionTolerance = 0,
): void {
  let direction: RegressionMetricDelta["direction"] = "unchanged";
  if (curr > prev + regressionTolerance) {
    direction = "regressed";
    regressions.push(`[${viewport}][metric_regression] ${metric} 恶化：${prev} → ${curr}`);
  } else if (curr < prev) {
    direction = "improved";
  }
  if (direction !== "unchanged" || curr > 0) {
    deltas.push({ metric, viewport, previous: prev, current: curr, direction });
  }
}

export async function computeRegressionGuard(
  previous: AuditSession,
  current: AuditSession,
  diffFramesDir: string,
  roundNumber = 2,
): Promise<RegressionGuardSummary> {
  const prevWeb = latestProbe(previous.web_probes);
  const currWeb = latestProbe(current.web_probes);
  const prevCode = latestProbe(previous.code_probes);
  const currCode = latestProbe(current.code_probes);

  const regressions: string[] = [];
  const fixed: string[] = [];
  const persisting: string[] = [];
  const metricDeltas: RegressionMetricDelta[] = [];
  const visualDeltas: RegressionVisualDelta[] = [];

  // 1. Red-flag comparison (Web)
  const prevFlags: string[] = Array.isArray(prevWeb?.auto_red_flags) ? prevWeb.auto_red_flags : [];
  const currFlags: string[] = Array.isArray(currWeb?.auto_red_flags) ? currWeb.auto_red_flags : [];
  const prevFlagSet = new Set(prevFlags);
  const currFlagSet = new Set(currFlags);

  for (const fl of currFlags) {
    if (!prevFlagSet.has(fl)) {
      regressions.push(fl);
    } else {
      persisting.push(fl);
    }
  }
  for (const fl of prevFlags) {
    if (!currFlagSet.has(fl)) {
      fixed.push(fl);
    }
  }

  // 2. Quantitative DOM / Runtime / Torture regression checks + Visual Screenshot Diff per viewport
  const prevVps = (prevWeb?.viewports ?? {}) as Record<string, any>;
  const currVps = (currWeb?.viewports ?? {}) as Record<string, any>;

  for (const [vp, currVp] of Object.entries(currVps)) {
    const prevVp = prevVps[vp];
    if (!prevVp) continue;

    const pt = prevVp.telemetry ?? {};
    const ct = currVp.telemetry ?? {};

    if (typeof pt.horizontal_overflow_px === "number" && typeof ct.horizontal_overflow_px === "number") {
      pushMetricDelta(metricDeltas, regressions, "horizontal_overflow_px", vp, pt.horizontal_overflow_px, ct.horizontal_overflow_px, 4);
    }
    if (Array.isArray(pt.low_contrast_suspects) && Array.isArray(ct.low_contrast_suspects)) {
      pushMetricDelta(metricDeltas, regressions, "low_contrast_suspects", vp, pt.low_contrast_suspects.length, ct.low_contrast_suspects.length, 0);
    }
    if (vp === "mobile" && typeof pt.undersized_tap_targets_count === "number" && typeof ct.undersized_tap_targets_count === "number") {
      pushMetricDelta(
        metricDeltas,
        regressions,
        "undersized_tap_targets_count",
        vp,
        pt.undersized_tap_targets_count,
        ct.undersized_tap_targets_count,
        0,
      );
    }

    const prevErrs =
      (prevVp.runtime_errors?.console_errors?.length ?? 0) +
      (prevVp.runtime_errors?.page_errors?.length ?? 0) +
      (prevVp.runtime_errors?.failed_requests?.length ?? 0);
    const currErrs =
      (currVp.runtime_errors?.console_errors?.length ?? 0) +
      (currVp.runtime_errors?.page_errors?.length ?? 0) +
      (currVp.runtime_errors?.failed_requests?.length ?? 0);
    pushMetricDelta(metricDeltas, regressions, "runtime_errors", vp, prevErrs, currErrs, 0);

    if (typeof pt.ai_slop_signals?.slop_score_raw === "number" && typeof ct.ai_slop_signals?.slop_score_raw === "number") {
      pushMetricDelta(metricDeltas, regressions, "slop_score_raw", vp, pt.ai_slop_signals.slop_score_raw, ct.ai_slop_signals.slop_score_raw, 10);
    }
    if (
      typeof pt.copy_redundancy_signals?.redundancy_score_raw === "number" &&
      typeof ct.copy_redundancy_signals?.redundancy_score_raw === "number"
    ) {
      pushMetricDelta(
        metricDeltas,
        regressions,
        "copy_redundancy_score",
        vp,
        pt.copy_redundancy_signals.redundancy_score_raw,
        ct.copy_redundancy_signals.redundancy_score_raw,
        10,
      );
    }
    if (
      typeof pt.flow_coherence_signals?.coherence_risk_score_raw === "number" &&
      typeof ct.flow_coherence_signals?.coherence_risk_score_raw === "number"
    ) {
      pushMetricDelta(
        metricDeltas,
        regressions,
        "flow_coherence_risk_score",
        vp,
        pt.flow_coherence_signals.coherence_risk_score_raw,
        ct.flow_coherence_signals.coherence_risk_score_raw,
        0,
      );
    }

    // Boolean hard-gate regressions
    const prevRm = pt.motion_physics_signals?.reduced_motion_audit;
    const currRm = ct.motion_physics_signals?.reduced_motion_audit;
    if (prevRm?.tested && currRm?.tested && prevRm.respected === true && currRm.respected === false) {
      regressions.push(`[${vp}][REDUCED-MOTION-RESPECT] 上一轮已通过 prefers-reduced-motion 降级，本轮改坏了`);
    }

    const prevReload = prevVp.torture?.reload_persistence_check;
    const currReload = currVp.torture?.reload_persistence_check;
    if (prevReload?.tested && currReload?.tested && prevReload.persisted_after_reload === true && currReload.persisted_after_reload === false) {
      regressions.push(`[${vp}][FLOW-PERSISTENCE] 上一轮刷新持久化正常，本轮改坏导致刷新丢失数据`);
    }

    // Visual diff against previous round clean screenshot
    const prevClean = prevVp.screenshots?.clean as string | undefined;
    const currClean = currVp.screenshots?.clean as string | undefined;
    if (prevClean && currClean && fs.existsSync(prevClean) && fs.existsSync(currClean)) {
      try {
        fs.mkdirSync(diffFramesDir, { recursive: true });
        const diffOut = path.join(diffFramesDir, `${vp}_vs_prev_round_diff.png`);
        const diffRes = await computeFrameDiff(prevClean, currClean, diffOut);
        visualDeltas.push({
          viewport: vp,
          previous_image: prevClean,
          current_image: currClean,
          diff_image: diffRes.diff_image,
          changed_pct: Math.round(diffRes.changed_ratio * 10000) / 100,
        });
      } catch {
        // ignore image dimension mismatch or unreadable frame
      }
    }
  }

  // 3. Static code probe regression checks (high-risk bugs + token escape count)
  const prevStaticHigh = collectStaticHighRiskFingerprints(prevCode);
  const currStaticHigh = collectStaticHighRiskFingerprints(currCode);
  for (const [fp, msg] of currStaticHigh.entries()) {
    if (!prevStaticHigh.has(fp)) {
      regressions.push(msg);
    } else {
      persisting.push(msg);
    }
  }
  for (const [fp, msg] of prevStaticHigh.entries()) {
    if (!currStaticHigh.has(fp)) {
      fixed.push(msg);
    }
  }

  if (
    typeof prevCode?.token_governance?.token_escape_count === "number" &&
    typeof currCode?.token_governance?.token_escape_count === "number"
  ) {
    pushMetricDelta(
      metricDeltas,
      regressions,
      "token_escape_count",
      "src",
      prevCode.token_governance.token_escape_count,
      currCode.token_governance.token_escape_count,
      0,
    );
  }

  // 4. Deduplicate regressions & collect Anti-Oscillation locked decisions from previous round
  const uniqueRegressions = Array.from(new Set(regressions));
  const uniqueFixed = Array.from(new Set(fixed));
  const uniquePersisting = Array.from(new Set(persisting));

  const lockedDecisions: string[] = [];
  if (previous.aesthetic_assessment?.signature_keep_list?.length) {
    for (const k of previous.aesthetic_assessment.signature_keep_list) {
      lockedDecisions.push(`[DO NOT FLATTEN] ${k}`);
    }
  }
  for (const t of previous.contract.intentional_tradeoffs) {
    lockedDecisions.push(`[Intentional Tradeoff ${t.id}] ${t.rule}`);
  }
  for (const f of previous.findings.slice(0, 8)) {
    lockedDecisions.push(`[上轮已指正 ${f.id}] ${f.what} → 建议方向：${f.recommendation.quick_win}`);
  }

  // 5. Convergence & Stop-When-Good Gate
  const currTokenEscapes =
    typeof currCode?.token_governance?.token_escape_count === "number"
      ? currCode.token_governance.token_escape_count
      : 0;

  let status: RegressionGuardSummary["status"];
  let convergenceVerdict: RegressionGuardSummary["convergence_verdict"];
  let convergenceNote: string;

  if (uniqueRegressions.length > 0) {
    status = "regressed";
    convergenceVerdict = "fix_regressions_first";
    convergenceNote = `🚨 第 ${roundNumber} 轮检测到 ${uniqueRegressions.length} 项回归退步（改坏了上一轮的已有表现或引入了新硬伤）！请先回滚/修复回归项，严禁继续叠加新的风格改动。`;
  } else if (uniquePersisting.length === 0 && currFlags.length === 0 && currStaticHigh.size === 0 && currTokenEscapes === 0) {
    status = "converged";
    convergenceVerdict = "stop_recommended";
    convergenceNote = `✅ 第 ${roundNumber} 轮复验零回归且自动红旗/高危静态违例全部清零（本轮累计修复 ${uniqueFixed.length} 项）！当前页面已收敛达标，建议直接停手通过，严禁为了找茬而过度折腾。`;
  } else if (uniqueFixed.length > 0) {
    status = "improved";
    convergenceVerdict = "continue_targeted_fixes";
    convergenceNote = `📈 第 ${roundNumber} 轮已修复 ${uniqueFixed.length} 项问题且零回归，仅剩 ${uniquePersisting.length} 项待收敛；请只做定点收口，切勿推翻上一轮已完成的优化。`;
  } else {
    status = "mixed";
    convergenceVerdict = uniquePersisting.length === 0 ? "stop_recommended" : "continue_targeted_fixes";
    convergenceNote =
      uniquePersisting.length === 0
        ? `✅ 第 ${roundNumber} 轮未发现回归或遗留高危红旗，建议收敛停手。`
        : `ℹ️ 第 ${roundNumber} 轮零回归，但仍有 ${uniquePersisting.length} 项遗留问题未解决，建议优先定点关闭这些遗留项。`;
  }

  return RegressionGuardSummarySchema.parse({
    previous_session_id: previous.session_id,
    previous_updated_at: previous.updated_at,
    round_number: roundNumber,
    status,
    convergence_verdict: convergenceVerdict,
    convergence_note: convergenceNote,
    regressions_detected: uniqueRegressions,
    fixed_since_previous: uniqueFixed,
    persisting_red_flags: uniquePersisting,
    metric_deltas: metricDeltas,
    visual_deltas: visualDeltas,
    previous_decisions_locked: lockedDecisions.slice(0, 15),
  });
}
