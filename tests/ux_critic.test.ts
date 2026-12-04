/** Comprehensive Node.js built-in test suite for ux-critic (Node/TS + sharp + Playwright). */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PNG } from "pngjs";
import { lintFinding } from "../src/linter.js";
import {
  FindingSchema,
  ProductContextSchema,
  ProjectTasteContractSchema,
  type Finding,
} from "../src/models.js";
import { buildPlaybook } from "../src/playbooks.js";
import { discoverCompanionSkills } from "../src/setup_cmd.js";
import { buildActiveTasteLens, loadTasteContract } from "../src/taste_kernel.js";
import {
  computeFrameDiff,
  cropAndAnnotate,
  fillRect,
  measureRegionContrast,
  readPng,
  writePng,
} from "../src/visual_probes.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const DEMO_HTML = path.join(REPO_ROOT, "demo", "flawed_saas.html");
const EXAMPLE_TOML = path.join(REPO_ROOT, ".ux-critic.example.toml");
const CLI_BIN = path.join(REPO_ROOT, "dist", "cli.js");

function runCli(args: string[]): { status: number; stdout: string; stderr: string } {
  const proc = spawnSync(process.execPath, [CLI_BIN, ...args], {
    encoding: "utf-8",
    cwd: REPO_ROOT,
  });
  return {
    status: proc.status ?? 1,
    stdout: proc.stdout ?? "",
    stderr: proc.stderr ?? "",
  };
}

function makeValidFinding(overrides: Partial<Finding> = {}): Finding {
  return FindingSchema.parse({
    id: "UX-001",
    severity: "P1_FRICTION",
    category: "interaction_feedback",
    taste_principle: "即时交互反馈与防重安全感",
    viewport: "1440x900",
    context_link: "违反普适体验底线 HYGIENE-01，且高频创建项目时重复提交会污染列表",
    evidence: {
      repro_steps: ["输入项目名", "快速双击「提交」按钮"],
      screenshots: ["frames/desktop_submit_before.png"],
      target_selector: "#submit-btn",
      probe_metrics: { changed_percent: 0.0, disabled_within_150ms: false },
    },
    what: "点击「提交」后 150ms 内界面静止且按钮未禁用，快速双击会重复创建同名项目。",
    why: {
      user_impact: "用户点击后看不到任何反应，以为没点中或卡死而再次点击，最终看到重复记录产生强烈失控感。",
      product_impact: "直接制造脏数据与额外清理成本，且在首个核心动作就暴露产品粗糙感，严重损伤信任。",
    },
    recommendation: {
      quick_win: "点击后立即禁用按钮并切换文案为「创建中…」，默认文案由「提交」改为「创建项目」。",
      ideal_fix: "结合请求幂等键与带 pending 态的乐观更新行，超时 >5s 提供原地重试且保留用户输入。",
    },
    verification_hint: "模拟 1.2s 延迟并双击 #submit-btn：150ms 内按钮必须 disabled 且列表仅新增 1 条项目。",
    ...overrides,
  });
}

describe("ux-critic pure Node/TS + Playwright suite", () => {
  it("keeps package.json free of npm pacote git-dep-preparation trigger scripts", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf-8")) as {
      scripts?: Record<string, string>;
    };
    const forbidden = ["prepare", "prepack", "build", "install", "preinstall", "postinstall"];
    for (const key of forbidden) {
      assert.equal(pkg.scripts?.[key], undefined, `package.json must not define scripts.${key}`);
    }
  });

  it("adapts 5-axis Taste Lens to B2B power tool vs novice consumer app", () => {
    const b2bPower = ProductContextSchema.parse({
      target: "CloudConsole",
      platform: "web",
      calibration_mode: "explicit",
      axes: {
        user_expertise: 5,
        usage_frequency: 5,
        action_risk: 5,
        primary_intent: 1,
        mobility_context: 1,
      },
    });
    const consumerNovice = ProductContextSchema.parse({
      target: "LandingPage",
      platform: "web",
      calibration_mode: "explicit",
      axes: {
        user_expertise: 1,
        usage_frequency: 1,
        action_risk: 1,
        primary_intent: 5,
        mobility_context: 5,
      },
    });

    const b2bLens = buildActiveTasteLens(b2bPower);
    const consumerLens = buildActiveTasteLens(consumerNovice);

    const b2bText = [...b2bLens.layer2_calibrated_guidance, ...b2bLens.layer2_anti_misdiagnosis].join(" ");
    const consumerText = [
      ...consumerLens.layer2_calibrated_guidance,
      ...consumerLens.layer2_anti_misdiagnosis,
    ].join(" ");

    assert.match(b2bText, /有益摩擦/);
    assert.match(b2bText, /不要把合理的专业术语或紧凑的信息密度误判/);
    assert.match(consumerText, /5 秒首屏理解成本/);
    assert.match(consumerText, /拇指热区/);
    assert.ok(b2bLens.dimension_weights.clarity < consumerLens.dimension_weights.clarity);
  });

  it("loads Layer 3 .ux-critic.example.toml contract cleanly", () => {
    const contract = loadTasteContract(EXAMPLE_TOML);
    assert.equal(contract.axes.action_risk, 4);
    assert.equal(contract.intentional_tradeoffs.length, 2);
    assert.equal(contract.intentional_tradeoffs[0].id, "DENSE-TABLE");
  });

  it("injects context-specific checks into platform playbooks", () => {
    const ctx = ProductContextSchema.parse({
      target: "DesktopIDE",
      platform: "desktop",
      calibration_mode: "explicit",
      axes: {
        user_expertise: 4,
        usage_frequency: 5,
        action_risk: 4,
        primary_intent: 1,
        mobility_context: 1,
      },
    });
    const ids = new Set(buildPlaybook(ctx).map((i) => i.id));
    assert.ok(ids.has("DESK-MIN-RESIZE"));
    assert.ok(ids.has("CTX-GOOD-FRICTION"));
    assert.ok(ids.has("CTX-POWER-FATIGUE"));
  });

  it("rejects platitudes, missing evidence, duplicate Why, and protects intentional tradeoffs", () => {
    assert.equal(lintFinding(makeValidFinding()).ok, true);

    const plat = lintFinding(makeValidFinding({ what: "整体来看比较简洁美观，但建议进一步优化用户体验。" }));
    assert.equal(plat.ok, false);
    assert.ok(plat.errors.some((e) => e.includes("禁用空话")));

    const noEv = lintFinding(
      makeValidFinding({
        evidence: {
          repro_steps: [],
          screenshots: [],
          step_ids: [],
          target_selector: null,
          probe_metrics: {},
          observed_quote: null,
        },
      }),
    );
    assert.equal(noEv.ok, false);
    assert.ok(noEv.errors.some((e) => e.includes("无证据不挑刺")));

    const dupWhy = lintFinding(
      makeValidFinding({
        why: {
          user_impact: "用户点击后没有反馈会产生困惑并且觉得卡死",
          product_impact: "用户点击后没有反馈会产生困惑并且觉得卡死",
        },
      }),
    );
    assert.equal(dupWhy.ok, false);
    assert.ok(dupWhy.errors.some((e) => e.includes("内容重复")));

    const contract = ProjectTasteContractSchema.parse({
      intentional_tradeoffs: [
        {
          id: "DENSE-TABLE",
          rule: "保持 36px 高密度表格",
          reason: "工程师需要一屏看更多工单",
          keywords: ["表格太挤", "增加留白"],
        },
      ],
    });
    const conflicting = makeValidFinding({
      what: "工单列表表格太挤，行间距很小看起来不清爽。",
      recommendation: {
        quick_win: "建议增加留白，把表格行高从 36px 改成 56px。",
        ideal_fix: "改用大卡片视图展示每个工单并加大四周内边距。",
      },
    });
    const conflictRes = lintFinding(conflicting, contract);
    assert.equal(conflictRes.ok, false);
    assert.ok(conflictRes.errors.some((e) => e.includes("intentional_tradeoff:DENSE-TABLE")));

    const overridden = { ...conflicting, tradeoff_override_reason: "行内两行文字已发生物理重叠，超出紧凑底线" };
    assert.equal(lintFinding(overridden, contract).ok, true);
  });

  it("runs DOM-free pure-JS visual probes (frame diff, WCAG contrast, crop & callout)", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-visual-"));
    try {
      const img1 = path.join(tmp, "before.png");
      const img2 = path.join(tmp, "after_same.png");
      const img3 = path.join(tmp, "after_changed.png");

      const makeBase = () => {
        const png = new PNG({ width: 400, height: 200 });
        fillRect(png, 0, 0, 400, 200, [255, 255, 255]);
        fillRect(png, 20, 20, 160, 50, [204, 204, 204]);
        fillRect(png, 220, 20, 160, 50, [17, 17, 17]);
        return png;
      };

      writePng(makeBase(), img1);
      writePng(makeBase(), img2);
      const changedPng = makeBase();
      fillRect(changedPng, 50, 100, 250, 70, [37, 99, 235]);
      writePng(changedPng, img3);

      const frozen = await computeFrameDiff(img1, img2);
      assert.equal(frozen.likely_frozen, true);
      assert.equal(frozen.changed_pixels, 0);

      const diffOut = path.join(tmp, "diff.png");
      const changed = await computeFrameDiff(img1, img3, diffOut);
      assert.equal(changed.likely_frozen, false);
      assert.ok(changed.changed_percent > 10);
      assert.ok(fs.existsSync(diffOut));

      const lowC = await measureRegionContrast(img1, [10, 10, 180, 70]);
      const highC = await measureRegionContrast(img1, [210, 10, 180, 70]);
      assert.equal(lowC.verdict, "FAIL_LOW_CONTRAST");
      assert.ok(lowC.contrast_ratio < 2.0);
      assert.equal(highC.passes_wcag_aaa, true);
      assert.ok(highC.contrast_ratio > 15.0);

      const cropOut = path.join(tmp, "crop.png");
      const hlOut = path.join(tmp, "hl.png");
      const res = await cropAndAnnotate(img1, [20, 20, 100, 50], cropOut, 2, hlOut, "UX-001");
      assert.ok(fs.existsSync(res.crop_image));
      assert.ok(res.highlight_image && fs.existsSync(res.highlight_image));
      const cropMeta = readPng(cropOut);
      assert.equal(cropMeta.width, 200);
      assert.equal(cropMeta.height, 100);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("installs Agent Skill cleanly via `ux-critic setup` (including agy by default)", () => {
    const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-setup-"));
    try {
      fs.mkdirSync(path.join(fakeHome, ".codex"));
      fs.mkdirSync(path.join(fakeHome, ".gemini", "antigravity"), { recursive: true });
      const r = runCli(["setup", "--agent", "auto", "--no-browser", "--home-dir", fakeHome]);
      assert.equal(r.status, 0, r.stderr);
      const data = JSON.parse(r.stdout);
      assert.ok("agents" in data.skill.installed_targets);
      assert.ok("agy" in data.skill.installed_targets);
      assert.ok("agy_legacy" in data.skill.installed_targets);
      assert.ok("codex" in data.skill.installed_targets);
      assert.ok(!("claude" in data.skill.installed_targets));
      assert.ok(fs.existsSync(path.join(fakeHome, ".agents", "skills", "ux-critic", "SKILL.md")));
      assert.ok(fs.existsSync(path.join(fakeHome, ".gemini", "config", "skills", "ux-critic", "SKILL.md")));
      assert.ok(fs.existsSync(path.join(fakeHome, ".gemini", "antigravity", "skills", "ux-critic", "SKILL.md")));
      assert.ok(
        fs.existsSync(
          path.join(fakeHome, ".codex", "skills", "ux-critic", "references", "computer_use_protocol.md"),
        ),
      );
    } finally {
      fs.rmSync(fakeHome, { recursive: true, force: true });
    }
  });

  it("runs full CLI end-to-end with Playwright probe, Computer Use step, Linter, and Report", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-e2e-"));
    try {
      const sessionsDir = path.join(tmp, "sessions");
      const targetUrl = pathToFileURL(DEMO_HTML).href;

      // 1. session init
      const rInit = runCli([
        "--sessions-dir",
        sessionsDir,
        "session",
        "init",
        "--target",
        targetUrl,
        "--platform",
        "web",
        "--summary",
        "面向研发小团队的项目管理工作台",
        "--target-user",
        "产品经理与工程师",
        "--axis-expertise",
        "3",
        "--axis-frequency",
        "5",
        "--axis-risk",
        "2",
        "--axis-intent",
        "1",
        "--axis-mobility",
        "3",
      ]);
      assert.equal(rInit.status, 0, rInit.stderr);
      const sid = JSON.parse(rInit.stdout).session_id as string;

      // 2. web probe + torture
      const rProbe = runCli([
        "--sessions-dir",
        sessionsDir,
        "web",
        "probe",
        sid,
        "--viewports",
        "desktop,mobile",
        "--torture",
        "--wait-ms",
        "100",
      ]);
      assert.equal(rProbe.status, 0, rProbe.stderr);
      const probeData = JSON.parse(rProbe.stdout);

      const mobileTel = probeData.viewports.mobile.telemetry;
      const desktopTel = probeData.viewports.desktop.telemetry;
      const desktopTorture = probeData.viewports.desktop.torture;

      assert.ok(mobileTel.horizontal_overflow_px > 0);
      assert.ok(mobileTel.undersized_tap_targets_count > 0);
      assert.ok(desktopTel.low_contrast_suspects.length > 0);
      assert.ok(desktopTel.vague_cta_labels.length > 0);
      assert.ok(desktopTel.unlabeled_inputs.length > 0);
      assert.ok(desktopTel.clipped_texts_without_tooltip.length > 0);
      assert.ok(desktopTel.above_fold_filled_buttons >= 3);
      assert.ok(desktopTorture.keyboard_focus_audit.missing_visible_focus_ring_count > 0);
      assert.equal(desktopTorture.submit_feedback_torture.visual_diff_150ms.likely_frozen, true);

      // Verify runtime AI Slop (Unslop) & Aesthetic (Impeccable) probes caught demo tells!
      const slop = desktopTel.ai_slop_signals;
      assert.ok(slop.slop_score_raw >= 50, `Expected high slop score, got ${slop.slop_score_raw}`);
      assert.ok(slop.purple_indigo_gradients.length >= 1);
      assert.ok(slop.glow_shadows.length >= 1);
      assert.ok(slop.nested_cards.length >= 1);
      assert.ok(slop.decorative_eyebrows.length >= 1);
      assert.ok(slop.decorative_numbering.length >= 1);
      assert.ok(slop.decorative_status_dots.length >= 1);
      assert.ok(slop.emoji_as_ui_icons.length >= 2);
      assert.ok(slop.ai_buzzwords.length >= 3);
      assert.ok(desktopTel.aesthetic_signals.chromatic_accent_buckets >= 3);

      // 2b. Static code detect on demo/flawed_saas.html
      const rCode = runCli(["--sessions-dir", sessionsDir, "code", "detect", sid, "--src", DEMO_HTML]);
      assert.equal(rCode.status, 0, rCode.stderr);
      const codeData = JSON.parse(rCode.stdout);
      assert.ok(codeData.builtin_static_findings_count >= 3);

      // 2c. Record Impeccable Aesthetic & Unslop AI-Slop assessment cards
      const rAes = runCli([
        "--sessions-dir",
        sessionsDir,
        "assess",
        "aesthetic",
        sid,
        "--json",
        JSON.stringify({
          surface_mode: "operate",
          overall_verdict: "高频工作台却套了重度营销紫蓝渐变与多色实心按钮，视觉失焦且缺乏系统统一感。",
          color_and_restraint: "红/蓝/绿/紫同时抢焦点，色彩预算严重超标。",
          top_gaps: ["顶部 5 个高饱和按钮争抢主视觉", "全页混用 8 种圆角缺乏设计规范"],
          recommended_moves: ["quieter", "distill", "polish"],
        }),
      ]);
      assert.equal(rAes.status, 0, rAes.stderr);

      const rUnslop = runCli([
        "--sessions-dir",
        sessionsDir,
        "assess",
        "unslop",
        sid,
        "--json",
        JSON.stringify({
          slop_level: "heavy",
          swap_test_passed: false,
          swap_test_note: "把 NovaFlow 换成任何竞品名字毫无违和感，属于典型 AI 模板页。",
          tells_detected: ["紫蓝发光渐变 Hero", "01 // 编号装饰", "假 LIVE 徽章", "赋能/闭环套话"],
          direction_anchor: "中性灰工作台底色 + 单一主操作强调色 + 直白研发动词文案。",
          recommended_passes: ["color", "copy", "icons", "spacing", "type"],
          summary_advice: "优先去掉紫蓝渐变、装饰性编号与假 LIVE 徽章，将文案改回具体动作动词。",
        }),
      ]);
      assert.equal(rUnslop.status, 0, rUnslop.stderr);

      // 3. Computer Use step record reusing captured screenshots
      const beforeImg = desktopTorture.submit_feedback_torture.before_screenshot as string;
      const afterImg = desktopTorture.submit_feedback_torture.after_150ms_screenshot as string;
      const rStep = runCli([
        "--sessions-dir",
        sessionsDir,
        "step",
        "record",
        sid,
        "--driver",
        "computer_use",
        "--action",
        "点击「提交」创建项目",
        "--expected",
        "150ms 内按钮进入 loading 且不可重复点击",
        "--actual",
        "画面无任何变化，双击触发重复创建",
        "--before",
        beforeImg,
        "--after",
        afterImg,
      ]);
      assert.equal(rStep.status, 0, rStep.stderr);
      const stepData = JSON.parse(rStep.stdout);
      assert.equal(stepData.expectation_gap, true);
      assert.equal(stepData.visual_diff_metrics.likely_frozen, true);

      // 4. Reject platitude finding
      const badJson = JSON.stringify({
        severity: "P2_CRAFT",
        category: "visual_craft",
        taste_principle: "美观",
        evidence: {},
        what: "整体来看比较简洁美观，建议进一步优化用户体验",
        why: { user_impact: "不好", product_impact: "不好" },
        recommendation: { quick_win: "优化一下", ideal_fix: "优化一下" },
        verification_hint: "看看",
      });
      const rBad = runCli(["--sessions-dir", sessionsDir, "finding", "add", sid, "--json", badJson]);
      assert.equal(rBad.status, 2);
      assert.equal(JSON.parse(rBad.stdout).accepted, false);

      // 5. Accept sharp finding
      const goodPayload = makeValidFinding({ id: "" });
      const rGood = runCli([
        "--sessions-dir",
        sessionsDir,
        "finding",
        "add",
        sid,
        "--json",
        JSON.stringify(goodPayload),
      ]);
      assert.equal(rGood.status, 0, rGood.stderr);
      assert.equal(JSON.parse(rGood.stdout).accepted, true);

      // 6. Lint & render report
      const rLint = runCli(["--sessions-dir", sessionsDir, "finding", "lint", sid]);
      assert.equal(rLint.status, 0, rLint.stderr);

      const rRep = runCli(["--sessions-dir", sessionsDir, "report", "render", sid]);
      assert.equal(rRep.status, 0, rRep.stderr);
      const repInfo = JSON.parse(rRep.stdout);
      assert.ok(fs.existsSync(repInfo.files.markdown));
      assert.ok(fs.existsSync(repInfo.files.json));
      const mdText = fs.readFileSync(repInfo.files.markdown, "utf-8");
      assert.match(mdText, /Stage 0 语境契约/);
      assert.match(mdText, /整体审美诊断/);
      assert.match(mdText, /AI 味专项体检/);
      assert.match(mdText, /Swap Test/);
      assert.match(mdText, /UX-001/);
      assert.match(mdText, /Quick Win/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("supports 1-command `ux-critic audit <target> --preset saas --src ...` with implicit latest session", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-audit-1cmd-"));
    try {
      const sessionsDir = path.join(tmp, "sessions");
      const rAudit = runCli([
        "--sessions-dir",
        sessionsDir,
        "audit",
        DEMO_HTML,
        "--preset",
        "saas",
        "--src",
        DEMO_HTML,
        "--no-torture",
        "--wait-ms",
        "50",
      ]);
      assert.equal(rAudit.status, 0, rAudit.stderr);
      const data = JSON.parse(rAudit.stdout);
      assert.equal(data.platform, "web");
      assert.equal(data.surface_mode, "operate");
      assert.ok(data.ai_slop_overview.slop_score_raw >= 50);
      assert.ok(data.code_probe_summary.builtin_static_findings_count >= 3);
      assert.ok(fs.existsSync(data.reports.markdown));

      // Follow-up commands omit session_id and automatically target latest session!
      const rFind = runCli([
        "--sessions-dir",
        sessionsDir,
        "finding",
        "add",
        "--json",
        JSON.stringify(makeValidFinding({ id: "" })),
      ]);
      assert.equal(rFind.status, 0, rFind.stderr);
      assert.equal(JSON.parse(rFind.stdout).session_id, data.session_id);

      const rRender = runCli(["--sessions-dir", sessionsDir, "report", "render"]);
      assert.equal(rRender.status, 0, rRender.stderr);
      assert.equal(JSON.parse(rRender.stdout).summary.total_findings, 1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("discovers locally installed impeccable and unslop companion skills for mandatory handoff", () => {
    const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-companion-"));
    const fakeCwd = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-cwd-"));
    try {
      // Initially absent
      const absent = discoverCompanionSkills(fakeHome, fakeCwd);
      assert.equal(absent.impeccable.installed, false);
      assert.equal(absent.unslop.installed, false);

      // Install native impeccable + unslop-ui into Antigravity global skills dir
      const impPath = path.join(fakeHome, ".gemini", "config", "skills", "impeccable", "SKILL.md");
      const unsPath = path.join(fakeHome, ".gemini", "config", "skills", "unslop-ui", "SKILL.md");
      fs.mkdirSync(path.dirname(impPath), { recursive: true });
      fs.mkdirSync(path.dirname(unsPath), { recursive: true });
      fs.writeFileSync(impPath, "# impeccable\n");
      fs.writeFileSync(unsPath, "# unslop-ui\n");

      const found = discoverCompanionSkills(fakeHome, fakeCwd);
      assert.equal(found.impeccable.installed, true);
      assert.equal(found.impeccable.skill_path, impPath);
      assert.match(found.impeccable.action_required, /MUST load native skill/);
      assert.equal(found.unslop.installed, true);
      assert.equal(found.unslop.skill_name, "unslop-ui");
      assert.equal(found.unslop.skill_path, unsPath);
      assert.match(found.unslop.action_required, /MUST load native skill/);
    } finally {
      fs.rmSync(fakeHome, { recursive: true, force: true });
      fs.rmSync(fakeCwd, { recursive: true, force: true });
    }
  });
});
