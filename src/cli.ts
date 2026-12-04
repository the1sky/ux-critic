#!/usr/bin/env node
/** Commander CLI entry point for ux-critic (Node.js / TypeScript + sharp + Playwright). */

import fs from "node:fs";
import path from "node:path";
import { Command, InvalidArgumentError } from "commander";
import { runCodeDetect } from "./code_bridge.js";
import { SessionLedger } from "./ledger.js";
import { lintFinding, lintSession } from "./linter.js";
import {
  AestheticAssessmentSchema,
  AiSlopAssessmentSchema,
  ContextAxesSchema,
  FindingSchema,
  PlatformTypeSchema,
  ProductContextSchema,
  StepRecordSchema,
  SurfaceModeSchema,
} from "./models.js";
import { buildPlaybook } from "./playbooks.js";
import { buildReportJson, renderReportMarkdown, writeReports } from "./reporter.js";
import { installPlaywrightChromium, installSkillFiles } from "./setup_cmd.js";
import {
  buildActiveTasteLens,
  loadTasteContract,
  mergeContractIntoContext,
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

const program = new Command();

program
  .name("ux-critic")
  .description("High-taste, context-aware UX audit engine for AI agents (pure Node/TS + Playwright).")
  .version("0.3.0")
  .option(
    "--sessions-dir <dir>",
    "Directory to store audit sessions (default: ./.ux-critic-sessions or $UX_CRITIC_SESSIONS_DIR).",
  );

// ---------------------------------------------------------------------------
// session group
// ---------------------------------------------------------------------------
const sessionCmd = program.command("session").description("Manage UX audit sessions and Stage 0 context calibration.");

sessionCmd
  .command("init")
  .description("Initialize a new UX audit session and compute the calibrated Taste Lens + Playbook.")
  .requiredOption("--target <target>", "URL, desktop app name, or product target being audited.")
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

    const explicitAxes = [
      opts.axisExpertise,
      opts.axisFrequency,
      opts.axisRisk,
      opts.axisIntent,
      opts.axisMobility,
    ].some((v) => v !== undefined);

    const axes = ContextAxesSchema.parse({
      user_expertise: opts.axisExpertise ?? 2,
      usage_frequency: opts.axisFrequency ?? 3,
      action_risk: opts.axisRisk ?? 2,
      primary_intent: opts.axisIntent ?? 2,
      mobility_context: opts.axisMobility ?? 3,
    });

    const mode = explicitAxes || opts.summary || opts.targetUser ? "explicit" : "uncalibrated";
    const baseContext = ProductContextSchema.parse({
      target: opts.target,
      platform: PlatformTypeSchema.parse(String(opts.platform).toLowerCase()),
      surface_mode: SurfaceModeSchema.parse(String(opts.surfaceMode).toLowerCase()),
      summary: opts.summary,
      target_user: opts.targetUser,
      calibration_mode: mode,
      axes,
      assumptions: opts.assumption,
    });
    const context = mergeContractIntoContext(baseContext, contract);
    const session = ledger.create(context, contract);

    emit({
      session_id: session.session_id,
      session_dir: ledger.sessionDir(session.session_id),
      context: session.context,
      active_taste_lens: buildActiveTasteLens(session.context, session.contract),
      playbook: buildPlaybook(session.context),
    });
  });

sessionCmd
  .command("calibrate <sessionId>")
  .description("Calibrate Stage 0 5-axis product context and surface mode after inspecting the target.")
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
  .action((sessionId: string, opts) => {
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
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
  .command("show <sessionId>")
  .description("Inspect current session state, lens, steps, and findings.")
  .action((sessionId: string) => {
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
  .option("--session <sessionId>", "Optional session ID to apply its 5-axis calibration.")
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
  .command("probe <sessionId>")
  .description("Capture multi-viewport screenshots (clean/full/SoM), DOM craft telemetry, and run torture checks.")
  .option("--url <url>", "Target URL to probe (defaults to session target).")
  .option("--viewports <list>", "Comma-separated viewports (desktop,mobile,tablet,WxH).", "desktop,mobile")
  .option("--torture", "Run keyboard, long-text, and double-submit torture tests.", true)
  .option("--no-torture", "Skip torture tests.")
  .option("--wait-ms <ms>", "Post-load settle wait in ms.", (v) => Number.parseInt(v, 10), 500)
  .action(async (sessionId: string, opts) => {
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    const targetUrl = opts.url || s.context.target;
    const viewports = String(opts.viewports)
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);

    const result = await runWebProbe({
      url: targetUrl,
      framesDir: ledger.framesDir(sessionId),
      viewports,
      runTorture: Boolean(opts.torture),
      waitMs: opts.waitMs,
    });
    ledger.appendWebProbe(sessionId, result);
    emit(result);
  });

// ---------------------------------------------------------------------------
// step group (Universal — Computer Use & Playwright walkthroughs)
// ---------------------------------------------------------------------------
const stepCmd = program
  .command("step")
  .description("Record interaction walkthrough steps (works with Computer Use or Playwright).");

stepCmd
  .command("record <sessionId>")
  .description("Record a walkthrough step and automatically run sharp visual frame diff if before/after images are supplied.")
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
  .action(async (sessionId: string, opts) => {
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    const stepId = ledger.nextStepId(s);

    let diffMetrics: Record<string, unknown> = {};
    let diffImage: string | null = null;
    let expectationGap = Boolean(opts.gap);

    if (opts.before && opts.after) {
      const diffOut = path.join(ledger.framesDir(sessionId), `${stepId.toLowerCase()}_diff.png`);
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

    ledger.appendStep(sessionId, rec);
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
  .command("add <sessionId>")
  .description("Validate a Finding through the Critique Quality Linter and record it if it passes.")
  .option("--file <path>", "Path to JSON file containing Finding payload.")
  .option("--json <payload>", "Inline JSON string containing Finding payload.")
  .action((sessionId: string, opts) => {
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

    ledger.appendFinding(sessionId, item);
    emit({
      accepted: true,
      finding_id: item.id,
      lint: lintRes,
      total_findings: s.findings.length + 1,
    });
  });

findingCmd
  .command("lint <sessionId>")
  .description("Lint all findings and session-level critique discipline.")
  .action((sessionId: string) => {
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    const res = lintSession(s);
    emit({ session_id: sessionId, ...res });
    if (!res.ok) process.exit(2);
  });

// ---------------------------------------------------------------------------
// code group (Static AI-slop scanner + optional `impeccable detect` bridge)
// ---------------------------------------------------------------------------
const codeCmd = program
  .command("code")
  .description("Static frontend source scanner for AI slop & aesthetic anti-patterns (+ optional impeccable detect bridge).");

codeCmd
  .command("detect <sessionId>")
  .description("Scan local frontend source files and optionally bridge `impeccable detect` into the session ledger.")
  .requiredOption("--src <path>", "Frontend source directory or file to scan.")
  .action((sessionId: string, opts) => {
    const ledger = getLedger(program);
    ledger.load(sessionId);
    const result = runCodeDetect(opts.src);
    ledger.appendCodeProbe(sessionId, result);
    emit(result);
  });

// ---------------------------------------------------------------------------
// assess group (Holistic Aesthetic / Impeccable + AI Slop / Unslop cards)
// ---------------------------------------------------------------------------
const assessCmd = program
  .command("assess")
  .description("Record structured holistic Aesthetic (Impeccable) and AI Slop (Unslop + Swap Test) evaluations.");

assessCmd
  .command("aesthetic <sessionId>")
  .description("Record overall aesthetic assessment (Impeccable surface mode + concrete design moves).")
  .option("--file <path>", "Path to JSON file containing AestheticAssessment payload.")
  .option("--json <payload>", "Inline JSON string containing AestheticAssessment payload.")
  .action((sessionId: string, opts) => {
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
    ledger.setAestheticAssessment(sessionId, assessment);
    emit({ saved: true, session_id: sessionId, aesthetic_assessment: assessment });
  });

assessCmd
  .command("unslop <sessionId>")
  .description("Record AI Slop (Unslop) audit result, Swap Test verdict, and 9-pass remediation order.")
  .option("--file <path>", "Path to JSON file containing AiSlopAssessment payload.")
  .option("--json <payload>", "Inline JSON string containing AiSlopAssessment payload.")
  .action((sessionId: string, opts) => {
    if (!opts.file && !opts.json) {
      throw new Error("Provide either --file <path.json> or --json '<payload>'.");
    }
    const raw = opts.file ? fs.readFileSync(opts.file, "utf-8") : String(opts.json);
    const payload = JSON.parse(raw) as Record<string, unknown>;
    const ledger = getLedger(program);
    ledger.load(sessionId);
    const assessment = AiSlopAssessmentSchema.parse(payload);
    ledger.setAiSlopAssessment(sessionId, assessment);
    emit({ saved: true, session_id: sessionId, ai_slop_assessment: assessment });
  });

// ---------------------------------------------------------------------------
// report group
// ---------------------------------------------------------------------------
const reportCmd = program
  .command("report")
  .description("Render dual-view UX audit reports (JSON for Agents + Markdown for Humans).");

reportCmd
  .command("render <sessionId>")
  .description("Generate report.md and report.json for the session.")
  .option("--out-dir <dir>", "Output directory (defaults to session directory).")
  .option("--stdout-md", "Print Markdown report directly to stdout instead of JSON summary.", false)
  .action((sessionId: string, opts) => {
    const ledger = getLedger(program);
    const s = ledger.load(sessionId);
    const targetDir = opts.outDir ? path.resolve(opts.outDir) : ledger.sessionDir(sessionId);
    const files = writeReports(s, targetDir);

    if (opts.stdoutMd) {
      process.stdout.write(`${renderReportMarkdown(s)}\n`);
      return;
    }

    const summary = buildReportJson(s).summary;
    emit({ session_id: sessionId, files, summary });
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
    const browser = opts.browser ? installPlaywrightChromium(Boolean(opts.dryRun)) : { skipped: true };

    emit({ skill, browser });
    if (opts.browser && !opts.dryRun && !browser.ok) {
      process.exit(1);
    }
  });

program.parseAsync(process.argv).catch((err) => {
  process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
