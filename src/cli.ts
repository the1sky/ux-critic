#!/usr/bin/env node
/** Commander CLI entry point for ux-critic (pure Node.js/TypeScript + Playwright). */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Command, InvalidArgumentError } from "commander";
import { CiFailOnPolicy, runCiGate, writeWorkflowTemplate } from "./ci_gate.js";
import { runCodeDetect } from "./code_bridge.js";
import { SessionLedger } from "./ledger.js";
import { lintFinding, lintSession } from "./linter.js";
import {
  AestheticAssessmentSchema,
  AiNativeUxAssessmentSchema,
  AiSlopAssessmentSchema,
  ContextAxesSchema,
  CopyAuditAssessmentSchema,
  FindingSchema,
  FlowCoherenceAssessmentSchema,
  PlatformType,
  PlatformTypeSchema,
  ProductContextSchema,
  StepRecordSchema,
  SurfaceModeSchema,
} from "./models.js";
import { buildPlaybook } from "./playbooks.js";
import { computeRegressionGuard } from "./regression_guard.js";
import { buildReportJson, renderReportMarkdown, writeReports } from "./reporter.js";
import { discoverCompanionSkills, installPlaywrightChromium, installSkillFiles } from "./setup_cmd.js";
import {
  appendTasteExemplar,
  buildActiveTasteLens,
  CONTEXT_PRESETS,
  initPersonalTasteProfile,
  loadPersonalTasteProfile,
  loadTasteContract,
  mergeContractIntoContext,
  removeTasteExemplar,
} from "./taste_kernel.js";
import { computeFrameDiff, cropAndAnnotate, measureRegionContrast } from "./visual_probes.js";
import { runWebProbe } from "./web_driver.js";

function emit(data: unknown): void {
  process.stdout.write(`${JSON.stringify(data, null, 2)}\n`);
}

function parseIntRange(min: number, max: number) {
  return (value: string): number => {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed) || parsed < min || parsed > max) {
      throw new InvalidArgumentError(`Must be an integer between ${min} and ${max}.`);
    }
    return parsed;
  };
}

function parseBox(boxStr: string): [number, number, number, number] {
  const parts = boxStr.split(",").map((s) => s.trim());
  if (parts.length !== 4) {
    throw new InvalidArgumentError("Box must be 'x,y,w,h' (four comma-separated integers).");
  }
  const nums = parts.map((p) => Number.parseInt(p, 10));
  if (nums.some((n) => Number.isNaN(n))) {
    throw new InvalidArgumentError("Box coordinates must be integers.");
  }
  if (nums[2] <= 0 || nums[3] <= 0) {
    throw new InvalidArgumentError("Box width and height must be positive.");
  }
  return [nums[0], nums[1], nums[2], nums[3]];
}

function collect(value: string, previous: string[]): string[] {
  return previous.concat([value]);
}

function getLedger(program: Command): SessionLedger {
  const opts = program.opts<{ sessionsDir?: string }>();
  return new SessionLedger(opts.sessionsDir || process.env.UX_CRITIC_SESSIONS_DIR);
}

function normalizeTarget(rawTarget: string): { normalized: string; looksLikeWeb: boolean } {
  const trimmed = rawTarget.trim();
  if (/^https?:\/\//i.test(trimmed) || /^file:\/\//i.test(trimmed)) {
    return { normalized: trimmed, looksLikeWeb: true };
  }
  if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?(\/.*)?$/i.test(trimmed)) {
    return { normalized: `http://${trimmed}`, looksLikeWeb: true };
  }
  if (/\.(html?|htm)$/i.test(trimmed) && fs.existsSync(path.resolve(trimmed))) {
    return { normalized: pathToFileURL(path.resolve(trimmed)).href, looksLikeWeb: true };
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed) && !trimmed.includes(" ")) {
    return { normalized: `https://${trimmed}`, looksLikeWeb: true };
  }
  return { normalized: trimmed, looksLikeWeb: false };
}

function resolvePresetOrAxes(opts: {
  preset?: string;
  summary?: string;
  targetUser?: string;
  surfaceMode?: string;
  axisExpertise?: number;
  axisFrequency?: number;
  axisRisk?: number;
  axisIntent?: number;
  axisMobility?: number;
}) {
  const presetKey = opts.preset ? String(opts.preset).toLowerCase() : undefined;
  const preset = presetKey ? CONTEXT_PRESETS[presetKey] : undefined;
  if (presetKey && !preset) {
    throw new Error(`Unknown preset '${presetKey}'. Choose: ${Object.keys(CONTEXT_PRESETS).join(", ")}.`);
  }

  const explicitAxes = [
    opts.axisExpertise,
    opts.axisFrequency,
    opts.axisRisk,
    opts.axisIntent,
    opts.axisMobility,
  ].some((v) => v !== undefined);

  const axes = ContextAxesSchema.parse({
    user_expertise: opts.axisExpertise ?? preset?.axes.user_expertise ?? 2,
    usage_frequency: opts.axisFrequency ?? preset?.axes.usage_frequency ?? 3,
    action_risk: opts.axisRisk ?? preset?.axes.action_risk ?? 2,
    primary_intent: opts.axisIntent ?? preset?.axes.primary_intent ?? 2,
    mobility_context: opts.axisMobility ?? preset?.axes.mobility_context ?? 3,
  });

  const surfaceMode = SurfaceModeSchema.parse(
    (opts.surfaceMode && opts.surfaceMode !== "auto"
      ? opts.surfaceMode
      : preset?.surface_mode ?? "auto"
    ).toLowerCase(),
  );

  const summary = opts.summary || preset?.summary || "";
  const targetUser = opts.targetUser || preset?.target_user || "";
  const calibrationMode =
    explicitAxes || Boolean(preset) || Boolean(opts.summary) || Boolean(opts.targetUser)
      ? ("explicit" as const)
      : ("uncalibrated" as const);

  return { axes, surfaceMode, summary, targetUser, calibrationMode };
}

const program = new Command();

program
  .name("ux-critic")
  .description("High-taste, context-aware UX, Aesthetic (Impeccable), AI-Slop (Unslop), Copy Economy, Flow Coherence, Calm UI, AI-Native UX, Creative Preservation, Regression Guard & Design Governance audit engine.")
  .version("0.13.0")
  .option(
    "--sessions-dir <dir>",
    "Directory to store audit sessions (default: ./.ux-critic-sessions or $UX_CRITIC_SESSIONS_DIR).",
  );

// ---------------------------------------------------------------------------
// audit command (1-command effortless default workflow!)
// ---------------------------------------------------------------------------
program
  .command("audit <target>")
  .description("One-command audit: init session + auto Web/AI-slop/aesthetic/copy/flow/calm-ui/motion/ai-native probe + optional code scan + multi-round regression guard + render MD/JSON/HTML reports.")
  .option("--preset <name>", "Quick context preset: saas | landing | console | consumer | docs")
  .option("--platform <platform>", "Platform: web | desktop | mobile | ai_native (auto-detected from target)")
  .option("--surface-mode <mode>", "Impeccable surface mode: auto | persuade | operate | read | experience", "auto")
  .option("--summary <text>", "Optional one-line product positioning.")
  .option("--target-user <text>", "Optional target user persona.")
  .option("--src <path>", "Optional local frontend source path to scan (+ bridge impeccable detect).")
  .option("--viewports <list>", "Comma-separated viewports for web targets.", "desktop,mobile")
  .option("--torture", "Run keyboard, long-text, and double-submit torture tests.", true)
  .option("--no-torture", "Skip torture tests.")
  .option("--compare-with <sessionId>", "Compare against a specific previous session ID for regression checks (auto-detected by default).")
  .option("--no-compare", "Disable automatic comparison against the previous round for this target.")
  .option("--wait-ms <ms>", "Post-load settle wait in ms.", (v) => Number.parseInt(v, 10), 400)
  .option("--config <path>", "Optional Layer 3 .ux-critic.toml / .json contract.")
  .action(async (rawTarget: string, opts) => {
    const ledger = getLedger(program);
    const contract = loadTasteContract(opts.config);
    const { normalized, looksLikeWeb } = normalizeTarget(rawTarget);
    const platform: PlatformType = opts.platform
      ? PlatformTypeSchema.parse(String(opts.platform).toLowerCase())
      : looksLikeWeb
        ? "web"
        : "desktop";

    const resolved = resolvePresetOrAxes(opts);
    const baseContext = ProductContextSchema.parse({
      target: normalized,
      platform,
      surface_mode: resolved.surfaceMode,
      summary: resolved.summary,
      target_user: resolved.targetUser,
      calibration_mode: resolved.calibrationMode,
      axes: resolved.axes,
    });
    const context = mergeContractIntoContext(baseContext, contract);
    const session = ledger.create(context, contract);
    const sid = session.session_id;

    let webProbe: Record<string, any> | null = null;
    if (platform === "web" || (platform === "ai_native" && looksLikeWeb)) {
      const viewports = String(opts.viewports)
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean);
      webProbe = await runWebProbe({
        url: normalized,
        framesDir: ledger.framesDir(sid),
        viewports,
        runTorture: Boolean(opts.torture),
        waitMs: opts.waitMs,
      });
      ledger.appendWebProbe(sid, webProbe);
    }

    let codeProbe: Record<string, unknown> | null = null;
    if (opts.src) {
      codeProbe = runCodeDetect(opts.src);
      ledger.appendCodeProbe(sid, codeProbe);
    }

    let updated = ledger.load(sid);

    // Automatic Multi-Round Regression Guard (compares against previous round for the same target)
    let regressionGuard = null;
    if (opts.compare !== false) {
      const prevLookup = opts.compareWith
        ? { previous: ledger.load(String(opts.compareWith)), roundNumber: 2 }
        : ledger.findPreviousSessionForTarget(normalized, sid);
      if (prevLookup) {
        regressionGuard = await computeRegressionGuard(
          prevLookup.previous,
          updated,
          ledger.framesDir(sid),
          prevLookup.roundNumber,
        );
        updated = ledger.setRegressionGuard(sid, regressionGuard);
      }
    }

    const files = writeReports(updated, ledger.sessionDir(sid));
    const lens = buildActiveTasteLens(updated.context, updated.contract);
    const companionSkills = discoverCompanionSkills();

    const screenshots: Record<string, unknown> = {};
    let aiSlopOverview: Record<string, unknown> | null = null;
    let copyRedundancyOverview: Record<string, unknown> | null = null;
    let flowCoherenceOverview: Record<string, unknown> | null = null;
    let microCraftOverview: Record<string, unknown> | null = null;
    let calmUiOverview: Record<string, any> | null = null;
    let motionPhysicsOverview: Record<string, any> | null = null;
    let aiNativeOverview: Record<string, any> | null = null;
    let protectedSignatureElements: Array<Record<string, unknown>> = [];

    if (webProbe?.viewports) {
      for (const [vp, vpData] of Object.entries(webProbe.viewports as Record<string, any>)) {
        screenshots[vp] = vpData.screenshots;
        if (protectedSignatureElements.length === 0 && Array.isArray(vpData.telemetry?.protected_signature_elements)) {
          protectedSignatureElements = vpData.telemetry.protected_signature_elements;
        }
        if (!aiSlopOverview && vpData.telemetry?.ai_slop_signals) {
          aiSlopOverview = {
            slop_score_raw: vpData.telemetry.ai_slop_signals.slop_score_raw,
            slop_level_hint: vpData.telemetry.ai_slop_signals.slop_level_hint,
            ai_buzzwords: vpData.telemetry.ai_slop_signals.ai_buzzwords,
          };
        }
        if (!copyRedundancyOverview && vpData.telemetry?.copy_redundancy_signals) {
          copyRedundancyOverview = vpData.telemetry.copy_redundancy_signals;
        }
        if (!flowCoherenceOverview && vpData.telemetry?.flow_coherence_signals) {
          flowCoherenceOverview = {
            ...vpData.telemetry.flow_coherence_signals,
            runtime_errors: vpData.runtime_errors ?? null,
            reload_persistence_check: vpData.torture?.reload_persistence_check ?? null,
          };
        }
        if (!microCraftOverview && vpData.telemetry?.aesthetic_signals) {
          microCraftOverview = {
            heading_to_body_ratio: vpData.telemetry.aesthetic_signals.heading_to_body_ratio,
            chrome_area_ratio: vpData.telemetry.aesthetic_signals.chrome_area_ratio,
            chromatic_accent_buckets: vpData.telemetry.aesthetic_signals.chromatic_accent_buckets,
            missing_tabular_nums_suspects: vpData.telemetry.aesthetic_signals.missing_tabular_nums_suspects,
            concentric_radius_suspects: vpData.telemetry.aesthetic_signals.concentric_radius_suspects,
          };
        }
        const cs = vpData.telemetry?.calm_ui_signals;
        if (cs) {
          if (!calmUiOverview) {
            calmUiOverview = {
              glass_legibility_hazards: [...(cs.glass_legibility_hazards ?? [])],
              infinite_animations_count: cs.infinite_animations_count ?? 0,
              infinite_animations: [...(cs.infinite_animations ?? [])],
              blocking_cold_overlays: [...(cs.blocking_cold_overlays ?? [])],
              fluid_type_breaks: (cs.fluid_type_breaks ?? []).map((b: Record<string, unknown>) => ({
                viewport: vp,
                ...b,
              })),
            };
          } else {
            calmUiOverview.infinite_animations_count = Math.max(
              calmUiOverview.infinite_animations_count,
              cs.infinite_animations_count ?? 0,
            );
            if (Array.isArray(cs.fluid_type_breaks)) {
              for (const b of cs.fluid_type_breaks) {
                calmUiOverview.fluid_type_breaks.push({ viewport: vp, ...b });
              }
            }
            if (calmUiOverview.glass_legibility_hazards.length === 0 && Array.isArray(cs.glass_legibility_hazards)) {
              calmUiOverview.glass_legibility_hazards.push(...cs.glass_legibility_hazards);
            }
          }
        }
        const ms = vpData.telemetry?.motion_physics_signals;
        if (ms && !motionPhysicsOverview) {
          motionPhysicsOverview = ms;
        }
        const ans = vpData.telemetry?.ai_native_signals;
        if (ans) {
          if (!aiNativeOverview) {
            aiNativeOverview = { ...ans };
          } else {
            const merged: Record<string, any> =
              ans.ai_surface_detected && !aiNativeOverview.ai_surface_detected ? { ...ans } : aiNativeOverview;
            if ((ans.streaming_cls?.cls_score ?? 0) > (merged.streaming_cls?.cls_score ?? 0)) {
              merged.streaming_cls = ans.streaming_cls;
            }
            aiNativeOverview = merged;
          }
        }
      }
    }

    const personalProfile = lens.layer0_personal_taste_profile;
    const nextSteps = [
      "【Step 0.5 反平庸护栏】先锁定 2–4 个「最值得保留的创意亮点（DO NOT FLATTEN）」并尊重 protected_signature_elements；坚持「保创意、只修副作用」，每条视觉建议必过平庸化自检（详见 references/creative_preservation.md）",
      "若 companion_skills 中 impeccable / unslop / unslop_ui / ux_writing 为 installed=true，必须先读取对应 skill_path 再做审美/AI味/文案精简评审与代码修复",
      "对可交互页面/App 走通 1–3 条核心端到端主链路（含刷新/回退持久化与跨屏术语核对），结合 flow_coherence_overview 输出链路闭环核对表",
      "对照 benchmark_anchors 与 personal_taste_profile（只学秩序与工艺精度，绝不抄冷淡皮肤），给出结构级减法与 90+ 微观工艺核查",
      "若 Top P0/P1 涉及视觉/创意配色光影/非常规排版/特色动效，按 references/visual_preview_protocol.md 生成「改前 vs 改后」交互预演 HTML（方案 A 必须保创意+修副作用，方案 B 供克制收敛对比；用户拍板后用 `ux-critic taste learn` 沉淀记忆）",
    ];
    if (aiNativeOverview?.ai_surface_detected || platform === "ai_native") {
      nextSteps.splice(
        3,
        0,
        "检测到 AI 交互界面：按 references/ai_native_and_calm_ui.md 增补 AI-Native UX 体检（GLASS-BOX-AI / AI-GUARDRAIL-MISSING / CHAT-ISOLATION-SMELL / STREAMING-CLS）",
      );
    }
    if (regressionGuard?.convergence_verdict === "fix_regressions_first") {
      nextSteps.unshift(
        `🚨 【多轮回归警报】较上一轮 (${regressionGuard.previous_session_id}) 检测到 ${regressionGuard.regressions_detected.length} 项回归退步！必须先回滚或修复回归项，严禁继续新增风格改动。`,
      );
    } else if (regressionGuard?.convergence_verdict === "stop_recommended") {
      nextSteps.unshift(
        `✅ 【收敛即止 · Stop-When-Good】第 ${regressionGuard.round_number} 轮复验零回归且自动红旗清零！建议直接宣布通过停手，严禁为了找茬而硬凑毛病或推翻上一轮优化。`,
      );
    }

    emit({
      session_id: sid,
      target: normalized,
      platform,
      surface_mode: lens.resolved_surface_mode,
      benchmark_anchors: lens.surface_mode_guidance.benchmark_anchors,
      regression_guard: regressionGuard,
      protected_signature_elements: protectedSignatureElements,
      personal_taste_profile: {
        loaded: Boolean(personalProfile.source_path),
        source_path: personalProfile.source_path,
        favorite_benchmarks: personalProfile.favorite_benchmarks,
        exemplars_count: personalProfile.exemplars.length,
        aesthetic_stances: personalProfile.aesthetic_stances,
        exemplars: personalProfile.exemplars.slice(-8),
      },
      companion_skills: companionSkills,
      reports: files,
      auto_red_flags: webProbe?.auto_red_flags ?? [],
      ai_slop_overview: aiSlopOverview,
      copy_redundancy_overview: copyRedundancyOverview,
      flow_coherence_overview: flowCoherenceOverview,
      micro_craft_overview: microCraftOverview,
      calm_ui_overview: calmUiOverview,
      motion_physics_overview: motionPhysicsOverview,
      ai_native_overview: aiNativeOverview,
      screenshots,
      code_probe_summary: codeProbe
        ? {
            files_scanned: codeProbe.files_scanned,
            protected_creative_markers_count: codeProbe.protected_creative_markers_count ?? 0,
            protected_creative_markers: codeProbe.protected_creative_markers ?? [],
            builtin_static_findings_count: codeProbe.builtin_static_findings_count,
            counts_by_rule: codeProbe.counts_by_rule ?? {},
            token_governance: codeProbe.token_governance ?? null,
            structural_highlights: Array.isArray(codeProbe.matches)
              ? (codeProbe.matches as Array<Record<string, unknown>>)
                  .filter((m) => /^(?:MOTION-|THEME-|FLOW-|TOKEN-)/.test(String(m.rule_id || "")))
                  .slice(0, 15)
              : [],
            impeccable_cli_available: (codeProbe.impeccable_cli as Record<string, unknown>)?.available ?? false,
          }
        : null,
      playbook: webProbe ? undefined : buildPlaybook(updated.context),
      next_steps: nextSteps,
    });
  });

// ---------------------------------------------------------------------------
// session group
// ---------------------------------------------------------------------------
const sessionCmd = program.command("session").description("Manage UX audit sessions and Stage 0 context calibration.");

sessionCmd
  .command("init")
  .description("Initialize a new UX audit session and compute the calibrated Taste Lens + Playbook.")
  .requiredOption("--target <target>", "URL, desktop app name, or product target being audited.")
  .option("--preset <name>", "Quick context preset: saas | landing | console | consumer | docs")
  .option("--platform <platform>", "Platform: web | desktop | mobile | ai_native", "web")
  .option("--surface-mode <mode>", "Impeccable surface mode: auto | persuade | operate | read | experience", "auto")
  .option("--summary <text>", "One-line description of what this product does.", "")
  .option("--target-user <text>", "Primary target user persona.", "")
  .option("--axis-expertise <1-5>", "1=novice .. 5=power user", parseIntRange(1, 5))
  .option("--axis-frequency <1-5>", "1=rare/one-off .. 5=daily high-freq", parseIntRange(1, 5))
  .option("--axis-risk <1-5>", "1=reversible .. 5=high-stakes irreversible", parseIntRange(1, 5))
  .option("--axis-intent <1-5>", "1=pure efficiency .. 5=brand/conversion", parseIntRange(1, 5))
  .option("--axis-mobility <1-5>", "1=desktop focused .. 5=mobile on-the-go", parseIntRange(1, 5))
  .option("--assumption <text>", "Explicit positioning assumption (repeatable).", collect, [])
  .option("--config <path>", "Path to Layer 3 .ux-critic.toml / .json contract.")
  .action((opts) => {
    const ledger = getLedger(program);
    const contract = loadTasteContract(opts.config);
    const resolved = resolvePresetOrAxes(opts);

    const baseContext = ProductContextSchema.parse({
      target: opts.target,
      platform: PlatformTypeSchema.parse(String(opts.platform).toLowerCase()),
      surface_mode: resolved.surfaceMode,
      summary: resolved.summary,
      target_user: resolved.targetUser,
      calibration_mode: resolved.calibrationMode,
      axes: resolved.axes,
      assumptions: opts.assumption,
    });
    const context = mergeContractIntoContext(baseContext, contract);
    const session = ledger.create(context, contract);

    emit({
      session_id: session.session_id,
      session_dir: ledger.sessionDir(session.session_id),
      companion_skills: discoverCompanionSkills(),
      context: session.context,
      active_taste_lens: buildActiveTasteLens(session.context, session.contract),
      playbook: buildPlaybook(session.context),
    });
  });

sessionCmd
  .command("calibrate [sessionId]")
  .description("Calibrate Stage 0 5-axis product context and surface mode (defaults to latest session).")
  .option("--preset <name>", "Quick context preset: saas | landing | console | consumer | docs")
  .option("--summary <text>", "Updated product positioning summary.")
  .option("--target-user <text>", "Updated target user description.")
  .option("--surface-mode <mode>", "Impeccable surface mode: auto | persuade | operate | read | experience")
  .option("--mode <mode>", "Calibration mode: explicit | inferred", "inferred")
  .option("--axis-expertise <1-5>", "1=novice .. 5=power user", parseIntRange(1, 5))
  .option("--axis-frequency <1-5>", "1=rare/one-off .. 5=daily high-freq", parseIntRange(1, 5))
  .option("--axis-risk <1-5>", "1=reversible .. 5=high-stakes irreversible", parseIntRange(1, 5))
  .option("--axis-intent <1-5>", "1=pure efficiency .. 5=brand/conversion", parseIntRange(1, 5))
  .option("--axis-mobility <1-5>", "1=desktop focused .. 5=mobile on-the-go", parseIntRange(1, 5))
  .option("--assumption <text>", "Add positioning assumption (repeatable).", collect, [])
  .action((sessionId: string | undefined, opts) => {
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    if (opts.preset) {
      const p = CONTEXT_PRESETS[String(opts.preset).toLowerCase()];
      if (!p) throw new Error(`Unknown preset '${opts.preset}'.`);
      s.context.axes = { ...p.axes };
      s.context.surface_mode = p.surface_mode;
      if (!s.context.summary) s.context.summary = p.summary;
      if (!s.context.target_user) s.context.target_user = p.target_user;
    }
    if (opts.summary !== undefined) s.context.summary = opts.summary;
    if (opts.targetUser !== undefined) s.context.target_user = opts.targetUser;
    if (opts.surfaceMode !== undefined) {
      s.context.surface_mode = SurfaceModeSchema.parse(String(opts.surfaceMode).toLowerCase());
    }
    s.context.calibration_mode = opts.mode === "explicit" ? "explicit" : "inferred";
    if (opts.axisExpertise !== undefined) s.context.axes.user_expertise = opts.axisExpertise;
    if (opts.axisFrequency !== undefined) s.context.axes.usage_frequency = opts.axisFrequency;
    if (opts.axisRisk !== undefined) s.context.axes.action_risk = opts.axisRisk;
    if (opts.axisIntent !== undefined) s.context.axes.primary_intent = opts.axisIntent;
    if (opts.axisMobility !== undefined) s.context.axes.mobility_context = opts.axisMobility;
    if (opts.assumption.length > 0) s.context.assumptions.push(...opts.assumption);

    ledger.save(s);
    emit({
      session_id: s.session_id,
      context: s.context,
      active_taste_lens: buildActiveTasteLens(s.context, s.contract),
      playbook: buildPlaybook(s.context),
    });
  });

sessionCmd
  .command("show [sessionId]")
  .description("Inspect current session state, lens, steps, and findings (defaults to latest session).")
  .action((sessionId?: string) => {
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    emit({
      session: s,
      active_taste_lens: buildActiveTasteLens(s.context, s.contract),
    });
  });

sessionCmd
  .command("list")
  .description("List recorded UX audit sessions.")
  .action(() => {
    const ledger = getLedger(program);
    emit({ sessions: ledger.listSessions() });
  });

// ---------------------------------------------------------------------------
// playbook command
// ---------------------------------------------------------------------------
program
  .command("playbook <platform>")
  .description("Get the adversarial torture playbook for a platform (web, desktop, mobile, ai_native).")
  .option("--session <sessionId>", "Optional session ID (or 'latest') to apply its 5-axis calibration.")
  .action((platform: string, opts) => {
    const parsedPlatform = PlatformTypeSchema.parse(platform.toLowerCase());
    let context = ProductContextSchema.parse({ target: "generic", platform: parsedPlatform });
    if (opts.session) {
      const s = getLedger(program).load(opts.session);
      context = { ...s.context, platform: parsedPlatform };
    }
    emit({ platform: context.platform, playbook: buildPlaybook(context) });
  });

// ---------------------------------------------------------------------------
// web group (Playwright Driver)
// ---------------------------------------------------------------------------
const webCmd = program.command("web").description("Automated Playwright Web probing and adversarial torture checks.");

webCmd
  .command("probe [sessionId]")
  .description("Capture multi-viewport screenshots, DOM/AI-slop/aesthetic telemetry, and torture checks (defaults to latest session).")
  .option("--url <url>", "Target URL to probe (defaults to session target).")
  .option("--viewports <list>", "Comma-separated viewports (desktop,mobile,tablet,WxH).", "desktop,mobile")
  .option("--torture", "Run keyboard, long-text, and double-submit torture tests.", true)
  .option("--no-torture", "Skip torture tests.")
  .option("--wait-ms <ms>", "Post-load settle wait in ms.", (v) => Number.parseInt(v, 10), 500)
  .action(async (sessionId: string | undefined, opts) => {
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    const targetUrl = opts.url ? normalizeTarget(opts.url).normalized : s.context.target;
    const viewports = String(opts.viewports)
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);

    const result = await runWebProbe({
      url: targetUrl,
      framesDir: ledger.framesDir(s.session_id),
      viewports,
      runTorture: Boolean(opts.torture),
      waitMs: opts.waitMs,
    });
    ledger.appendWebProbe(s.session_id, result);
    emit(result);
  });

// ---------------------------------------------------------------------------
// step group (Universal — Computer Use & Playwright walkthroughs)
// ---------------------------------------------------------------------------
const stepCmd = program
  .command("step")
  .description("Record interaction walkthrough steps (works with Computer Use or Playwright).");

stepCmd
  .command("record [sessionId]")
  .description("Record a walkthrough step and automatically run visual frame diff if before/after images are supplied (defaults to latest session).")
  .requiredOption("--action <text>", "What action the tester/agent took.")
  .requiredOption("--expected <text>", "What a reasonable user expected to happen.")
  .requiredOption("--actual <text>", "What actually happened.")
  .option("--driver <driver>", "Driver: computer_use | playwright | manual", "computer_use")
  .option("--viewport <size>", "Viewport or window size (e.g. 1440x900).")
  .option("--elapsed-ms <ms>", "Measured response latency in ms.", (v) => Number.parseInt(v, 10))
  .option("--before <path>", "Screenshot taken immediately before the action.")
  .option("--after <path>", "Screenshot taken after the action (~150ms or settled).")
  .option("--gap", "Flag whether an expectation gap occurred.", false)
  .option("--no-gap", "Mark as no expectation gap.")
  .option("--notes <text>", "Extra observations.")
  .action(async (sessionId: string | undefined, opts) => {
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    const stepId = ledger.nextStepId(s);

    let diffMetrics: Record<string, unknown> = {};
    let diffImage: string | null = null;
    let expectationGap = Boolean(opts.gap);

    if (opts.before && opts.after) {
      const diffOut = path.join(ledger.framesDir(s.session_id), `${stepId.toLowerCase()}_diff.png`);
      const res = await computeFrameDiff(opts.before, opts.after, diffOut);
      diffMetrics = res as unknown as Record<string, unknown>;
      diffImage = res.diff_image;
      if (res.likely_frozen) expectationGap = true;
    }

    const rec = StepRecordSchema.parse({
      step_id: stepId,
      driver: opts.driver,
      action: opts.action,
      expected: opts.expected,
      actual: opts.actual,
      expectation_gap: expectationGap,
      viewport: opts.viewport ?? null,
      elapsed_ms: opts.elapsedMs ?? null,
      before_image: opts.before ?? null,
      after_image: opts.after ?? null,
      diff_image: diffImage,
      visual_diff_metrics: diffMetrics,
      notes: opts.notes ?? null,
    });

    ledger.appendStep(s.session_id, rec);
    emit(rec);
  });

// ---------------------------------------------------------------------------
// visual group (DOM-free pure-JS pixel probes)
// ---------------------------------------------------------------------------
const visualCmd = program
  .command("visual")
  .description("DOM-free PNG pixel probes for any screenshot (Desktop, Mobile, Web, Figma).");

visualCmd
  .command("diff <beforeImage> <afterImage>")
  .description("Compare before/after screenshots to detect visual feedback vs frozen UI.")
  .option("--out <path>", "Optional output path for red-overlay visual diff image.")
  .option("--threshold <n>", "Per-pixel luminance delta threshold (0-255).", (v) => Number.parseInt(v, 10), 18)
  .action(async (beforeImage: string, afterImage: string, opts) => {
    emit(await computeFrameDiff(beforeImage, afterImage, opts.out, opts.threshold));
  });

visualCmd
  .command("contrast <imagePath>")
  .description("Measure WCAG 2.1 contrast ratio inside a screenshot region without needing DOM access.")
  .requiredOption("--box <x,y,w,h>", "Region 'x,y,w,h' in pixels.", parseBox)
  .action(async (imagePath: string, opts) => {
    emit(await measureRegionContrast(imagePath, opts.box));
  });

visualCmd
  .command("crop <imagePath>")
  .description("Crop & zoom into a UI region for close inspection, plus optional full-frame callout.")
  .requiredOption("--box <x,y,w,h>", "Region 'x,y,w,h' in pixels.", parseBox)
  .requiredOption("--out <path>", "Output path for cropped/zoomed detail image.")
  .option("--scale <n>", "Integer upscale factor.", (v) => Number.parseInt(v, 10), 2)
  .option("--highlight-out <path>", "Optional full screenshot path with red callout box.")
  .option("--label <text>", "Optional label drawn above the highlight box.")
  .action(async (imagePath: string, opts) => {
    emit(await cropAndAnnotate(imagePath, opts.box, opts.out, opts.scale, opts.highlightOut, opts.label));
  });

// ---------------------------------------------------------------------------
// finding group (Enforces Critique Quality Linter!)
// ---------------------------------------------------------------------------
const findingCmd = program.command("finding").description("Add and lint evidence-backed UX findings.");

findingCmd
  .command("add [sessionId]")
  .description("Validate a Finding through the Critique Quality Linter and record it (defaults to latest session).")
  .option("--file <path>", "Path to JSON file containing Finding payload.")
  .option("--json <payload>", "Inline JSON string containing Finding payload.")
  .action((sessionId: string | undefined, opts) => {
    if (!opts.file && !opts.json) {
      throw new Error("Provide either --file <path.json> or --json '<payload>'.");
    }
    const raw = opts.file ? fs.readFileSync(opts.file, "utf-8") : String(opts.json);
    const payload = JSON.parse(raw) as Record<string, unknown>;

    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    if (!payload.id) {
      payload.id = ledger.nextFindingId(s);
    }

    const item = FindingSchema.parse(payload);
    const lintRes = lintFinding(item, s.contract, s.context.calibration_mode !== "uncalibrated");
    if (!lintRes.ok) {
      emit({
        accepted: false,
        finding_id: item.id,
        lint: lintRes,
        hint: "Rewrite this finding to satisfy all linter errors and re-run `ux-critic finding add`.",
      });
      process.exit(2);
    }

    ledger.appendFinding(s.session_id, item);
    emit({
      accepted: true,
      session_id: s.session_id,
      finding_id: item.id,
      lint: lintRes,
      total_findings: s.findings.length + 1,
    });
  });

findingCmd
  .command("lint [sessionId]")
  .description("Lint all findings and session-level critique discipline (defaults to latest session).")
  .action((sessionId?: string) => {
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    const res = lintSession(s);
    emit({ session_id: s.session_id, ...res });
    if (!res.ok) process.exit(2);
  });

// ---------------------------------------------------------------------------
// code group (Static AI-slop scanner + optional `impeccable detect` bridge)
// ---------------------------------------------------------------------------
const codeCmd = program
  .command("code")
  .description("Static frontend source scanner for AI slop & aesthetic anti-patterns (+ optional impeccable detect bridge).");

codeCmd
  .command("detect [sessionId]")
  .description("Scan local frontend source files and optionally bridge `impeccable detect` (defaults to latest session).")
  .requiredOption("--src <path>", "Frontend source directory or file to scan.")
  .action((sessionId: string | undefined, opts) => {
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    const result = runCodeDetect(opts.src);
    ledger.appendCodeProbe(s.session_id, result);
    emit(result);
  });

// ---------------------------------------------------------------------------
// assess group (Holistic Aesthetic / Impeccable + AI Slop / Unslop cards)
// ---------------------------------------------------------------------------
const assessCmd = program
  .command("assess")
  .description("Record structured holistic Aesthetic (Impeccable) and AI Slop (Unslop + Swap Test) evaluations.");

assessCmd
  .command("aesthetic [sessionId]")
  .description("Record overall aesthetic assessment (defaults to latest session).")
  .option("--file <path>", "Path to JSON file containing AestheticAssessment payload.")
  .option("--json <payload>", "Inline JSON string containing AestheticAssessment payload.")
  .action((sessionId: string | undefined, opts) => {
    if (!opts.file && !opts.json) {
      throw new Error("Provide either --file <path.json> or --json '<payload>'.");
    }
    const raw = opts.file ? fs.readFileSync(opts.file, "utf-8") : String(opts.json);
    const payload = JSON.parse(raw) as Record<string, unknown>;
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    if (!payload.surface_mode) {
      payload.surface_mode = s.context.surface_mode;
    }
    const assessment = AestheticAssessmentSchema.parse(payload);
    ledger.setAestheticAssessment(s.session_id, assessment);
    emit({ saved: true, session_id: s.session_id, aesthetic_assessment: assessment });
  });

assessCmd
  .command("unslop [sessionId]")
  .description("Record AI Slop (Unslop) audit result, Swap Test verdict, and pass order (defaults to latest session).")
  .option("--file <path>", "Path to JSON file containing AiSlopAssessment payload.")
  .option("--json <payload>", "Inline JSON string containing AiSlopAssessment payload.")
  .action((sessionId: string | undefined, opts) => {
    if (!opts.file && !opts.json) {
      throw new Error("Provide either --file <path.json> or --json '<payload>'.");
    }
    const raw = opts.file ? fs.readFileSync(opts.file, "utf-8") : String(opts.json);
    const payload = JSON.parse(raw) as Record<string, unknown>;
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    const assessment = AiSlopAssessmentSchema.parse(payload);
    ledger.setAiSlopAssessment(s.session_id, assessment);
    emit({ saved: true, session_id: s.session_id, ai_slop_assessment: assessment });
  });

assessCmd
  .command("copy [sessionId]")
  .description("Record Copy Economy / Redundancy (Delete Test) audit and cut-candidates table (defaults to latest session).")
  .option("--file <path>", "Path to JSON file containing CopyAuditAssessment payload.")
  .option("--json <payload>", "Inline JSON string containing CopyAuditAssessment payload.")
  .action((sessionId: string | undefined, opts) => {
    if (!opts.file && !opts.json) {
      throw new Error("Provide either --file <path.json> or --json '<payload>'.");
    }
    const raw = opts.file ? fs.readFileSync(opts.file, "utf-8") : String(opts.json);
    const payload = JSON.parse(raw) as Record<string, unknown>;
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    const assessment = CopyAuditAssessmentSchema.parse(payload);
    ledger.setCopyAssessment(s.session_id, assessment);
    emit({ saved: true, session_id: s.session_id, copy_assessment: assessment });
  });

assessCmd
  .command("flow [sessionId]")
  .description("Record Logical Coherence & End-to-End Flow Continuity walkthrough audit (defaults to latest session).")
  .option("--file <path>", "Path to JSON file containing FlowCoherenceAssessment payload.")
  .option("--json <payload>", "Inline JSON string containing FlowCoherenceAssessment payload.")
  .action((sessionId: string | undefined, opts) => {
    if (!opts.file && !opts.json) {
      throw new Error("Provide either --file <path.json> or --json '<payload>'.");
    }
    const raw = opts.file ? fs.readFileSync(opts.file, "utf-8") : String(opts.json);
    const payload = JSON.parse(raw) as Record<string, unknown>;
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    const assessment = FlowCoherenceAssessmentSchema.parse(payload);
    ledger.setFlowAssessment(s.session_id, assessment);
    emit({ saved: true, session_id: s.session_id, flow_assessment: assessment });
  });

assessCmd
  .command("ai [sessionId]")
  .description("Record conditional AI-Native UX & Agent Interaction assessment (defaults to latest session).")
  .option("--file <path>", "Path to JSON file containing AiNativeUxAssessment payload.")
  .option("--json <payload>", "Inline JSON string containing AiNativeUxAssessment payload.")
  .action((sessionId: string | undefined, opts) => {
    if (!opts.file && !opts.json) {
      throw new Error("Provide either --file <path.json> or --json '<payload>'.");
    }
    const raw = opts.file ? fs.readFileSync(opts.file, "utf-8") : String(opts.json);
    const payload = JSON.parse(raw) as Record<string, unknown>;
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    const assessment = AiNativeUxAssessmentSchema.parse(payload);
    ledger.setAiNativeAssessment(s.session_id, assessment);
    emit({ saved: true, session_id: s.session_id, ai_native_assessment: assessment });
  });

// ---------------------------------------------------------------------------
// report group
// ---------------------------------------------------------------------------
const reportCmd = program
  .command("report")
  .description("Render multi-view UX audit reports (JSON for Agents + Markdown + Visual offline report.html for Humans).");

reportCmd
  .command("render [sessionId]")
  .description("Generate report.md, report.json, and visual report.html for the session (defaults to latest session).")
  .option("--out-dir <dir>", "Output directory (defaults to session directory).")
  .option("--stdout-md", "Print Markdown report directly to stdout instead of JSON summary.", false)
  .action((sessionId: string | undefined, opts) => {
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    const targetDir = opts.outDir ? path.resolve(opts.outDir) : ledger.sessionDir(s.session_id);
    const files = writeReports(s, targetDir);

    if (opts.stdoutMd) {
      process.stdout.write(`${renderReportMarkdown(s)}\n`);
      return;
    }

    const summary = buildReportJson(s).summary;
    emit({ session_id: s.session_id, files, summary });
  });

// ---------------------------------------------------------------------------
// taste group (Personal Taste Profile & Taste Flywheel)
// ---------------------------------------------------------------------------
const tasteCmd = program
  .command("taste")
  .description("Manage your global Personal Taste Profile (~/.ux-critic/taste_profile.toml) and learned Before/After exemplars.");

tasteCmd
  .command("init")
  .description("Create a starter ~/.ux-critic/taste_profile.toml with high-taste stances and benchmarks.")
  .option("--home-dir <dir>", "Override home directory (useful for testing).")
  .option("--force", "Overwrite existing taste_profile.toml.", false)
  .action((opts) => {
    const res = initPersonalTasteProfile({
      homeDir: opts.homeDir ?? null,
      force: Boolean(opts.force),
    });
    emit(res);
  });

tasteCmd
  .command("show")
  .description("Show the active Personal Taste Profile and learned exemplars.")
  .option("--home-dir <dir>", "Override home directory (useful for testing).")
  .action((opts) => {
    const profile = loadPersonalTasteProfile(null, opts.homeDir ?? null);
    emit({
      loaded: Boolean(profile.source_path),
      profile,
    });
  });

tasteCmd
  .command("learn")
  .description("Save an approved Before/After taste decision into your Personal Taste Profile.")
  .requiredOption("--title <text>", "Short name of the design/UX decision (e.g. '侧栏与信息卡景深').")
  .requiredOption("--rejected <text>", "What was rejected / disliked.")
  .requiredOption("--preferred <text>", "What was chosen / approved.")
  .requiredOption("--why <text>", "Why the preferred direction feels higher taste.")
  .option("--tags <list>", "Comma-separated tags (e.g. 'depth,theme,motion').", "")
  .option("--home-dir <dir>", "Override home directory (useful for testing).")
  .action((opts) => {
    const tags = String(opts.tags || "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const res = appendTasteExemplar(
      {
        title: String(opts.title),
        rejected: String(opts.rejected),
        preferred: String(opts.preferred),
        why: String(opts.why),
        tags,
      },
      { homeDir: opts.homeDir ?? null },
    );
    emit(res);
  });

tasteCmd
  .command("forget <id>")
  .description("Remove a previously learned taste exemplar (e.g. TASTE-001) if it was a one-off exception.")
  .option("--home-dir <dir>", "Override home directory (useful for testing).")
  .action((id: string, opts) => {
    const res = removeTasteExemplar(id, { homeDir: opts.homeDir ?? null });
    emit(res);
  });

// ---------------------------------------------------------------------------
// ci command (PR / CI Design Governance & UX Regression Gate)
// ---------------------------------------------------------------------------
program
  .command("ci")
  .description("Run automated PR/CI UX & Design Token governance gate, compare against base branch, and emit a Markdown PR comment.")
  .option("--url <target>", "PR / head build URL or local HTML file to probe with Playwright.")
  .option("--base-url <target>", "Base branch URL or local HTML file for visual diff and red-flag delta.")
  .option("--src <path>", "PR / head frontend source directory for static + TOKEN-ESCAPE-VIOLATION governance scan.")
  .option("--base-src <path>", "Optional base branch source directory for static delta comparison.")
  .option("--base-report <path>", "Optional baseline CI JSON report path for delta comparison.")
  .option("--viewports <list>", "Comma-separated viewports for web probes.", "desktop,mobile")
  .option("--torture", "Run torture suite on web targets.", true)
  .option("--no-torture", "Skip torture suite on web targets.")
  .option("--wait-ms <ms>", "Post-load settle wait in ms.", (v) => Number.parseInt(v, 10), 300)
  .option("--work-dir <dir>", "Working directory for CI screenshots and diff images.", ".ux-critic-ci")
  .option("--fail-on <policy>", "Blocking severity policy: high | any | none", "high")
  .option("--max-token-escape-rate <pct>", "Block PR if Design Token escape rate (%) exceeds this value.", (v) => Number.parseFloat(v))
  .option("--max-token-escapes <n>", "Block PR if Design Token escape count exceeds this value.", (v) => Number.parseInt(v, 10))
  .option("--max-visual-diff-pct <pct>", "Visual diff threshold (%) against --base-url.", (v) => Number.parseFloat(v), 5.0)
  .option("--fail-on-visual-diff", "Block PR if visual diff against --base-url exceeds --max-visual-diff-pct.", false)
  .option("--comment-out <path>", "Write ready-to-post GitHub PR Markdown comment to this file.")
  .option("--json-out <path>", "Write structured CI gate JSON report to this file.")
  .option("--init-workflow [path]", "Scaffold a ready-to-use GitHub Actions workflow YAML (default: .github/workflows/ux-critic.yml).")
  .option("--force", "Overwrite existing workflow file when used with --init-workflow.", false)
  .action(async (opts) => {
    if (opts.initWorkflow) {
      const targetPath = typeof opts.initWorkflow === "string" ? opts.initWorkflow : ".github/workflows/ux-critic.yml";
      const res = writeWorkflowTemplate(targetPath, Boolean(opts.force));
      emit({
        action: "init_workflow",
        ...res,
      });
      return;
    }

    const rawPolicy = String(opts.failOn || "high").toLowerCase();
    if (!["high", "any", "none"].includes(rawPolicy)) {
      throw new Error(`Invalid --fail-on policy '${rawPolicy}'. Choose: high | any | none.`);
    }

    const viewports = String(opts.viewports || "desktop,mobile")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);

    const headUrl = opts.url ? normalizeTarget(String(opts.url)).normalized : undefined;
    const baseUrl = opts.baseUrl ? normalizeTarget(String(opts.baseUrl)).normalized : undefined;

    const result = await runCiGate({
      url: headUrl,
      baseUrl,
      src: opts.src ? String(opts.src) : undefined,
      baseSrc: opts.baseSrc ? String(opts.baseSrc) : undefined,
      baseReportPath: opts.baseReport ? String(opts.baseReport) : undefined,
      viewports,
      runTorture: Boolean(opts.torture),
      waitMs: opts.waitMs,
      workDir: path.resolve(String(opts.workDir || ".ux-critic-ci")),
      failOn: rawPolicy as CiFailOnPolicy,
      maxTokenEscapeRate: opts.maxTokenEscapeRate,
      maxTokenEscapes: opts.maxTokenEscapes,
      maxVisualDiffPct: opts.maxVisualDiffPct,
      failOnVisualDiff: Boolean(opts.failOnVisualDiff),
      commentOut: opts.commentOut ? String(opts.commentOut) : undefined,
      jsonOut: opts.jsonOut ? String(opts.jsonOut) : undefined,
    });

    emit(result);
    if (!result.passed) {
      process.exit(1);
    }
  });

// ---------------------------------------------------------------------------
// setup command
// ---------------------------------------------------------------------------
program
  .command("setup")
  .description("Install the ux-critic Agent Skill and optionally Playwright Chromium in one command.")
  .option(
    "--agent <target>",
    "Target Agent skill directories: auto | all | agy | antigravity | agents | codex | claude | cursor",
    "auto",
  )
  .option("--browser", "Install Playwright Chromium binary for automated Web probing.", true)
  .option("--no-browser", "Skip installing Playwright Chromium.")
  .option("--home-dir <dir>", "Override home directory for skill installation (useful for testing).")
  .option("--dry-run", "Preview what would be installed without modifying files.", false)
  .action((opts) => {
    const skill = installSkillFiles({
      agent: String(opts.agent).toLowerCase(),
      homeDir: opts.homeDir ?? null,
      dryRun: Boolean(opts.dryRun),
    });
    const tasteProfile = initPersonalTasteProfile({
      homeDir: opts.homeDir ?? null,
      force: false,
      dryRun: Boolean(opts.dryRun),
    });
    const browser = opts.browser ? installPlaywrightChromium(Boolean(opts.dryRun)) : { skipped: true };
    const companionSkills = discoverCompanionSkills(opts.homeDir ?? null);
    const missingRecommended = Object.entries(companionSkills)
      .filter(([, info]) => !info.installed && info.recommended_priority === "recommended")
      .map(([slot, info]) => `${slot} (${info.repo_url})`);

    emit({
      skill,
      taste_profile: {
        path: tasteProfile.path,
        created: tasteProfile.created,
        already_existed: tasteProfile.already_existed,
        dry_run: tasteProfile.dry_run,
      },
      browser,
      companion_skills: companionSkills,
      optional_enhancements_note:
        missingRecommended.length > 0
          ? `ux-critic 已可独立完成全检查；若希望在审美重构与删减多余文字时自动联动更强的原生技能，可选装：${missingRecommended.join("、")}。`
          : "已检测到推荐的本机协同技能，评审与修复时将自动优先联动。",
    });
    if (opts.browser && !opts.dryRun && !browser.ok) {
      process.exit(1);
    }
  });

program.parseAsync(process.argv).catch((err) => {
  process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
