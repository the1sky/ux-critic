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
      assert.ok(
        fs.existsSync(
          path.join(fakeHome, ".gemini", "config", "skills", "ux-critic", "references", "visual_preview_protocol.md"),
        ),
      );
      assert.ok(
        fs.existsSync(
          path.join(fakeHome, ".gemini", "config", "skills", "ux-critic", "references", "taste_anchors_and_craft.md"),
        ),
      );
      assert.ok(
        fs.existsSync(
          path.join(fakeHome, ".gemini", "config", "skills", "ux-critic", "references", "ai_native_and_calm_ui.md"),
        ),
      );
      assert.ok(
        fs.existsSync(
          path.join(fakeHome, ".gemini", "config", "skills", "ux-critic", "references", "creative_preservation.md"),
        ),
      );
      assert.ok("companion_skills" in data);
      assert.equal(data.companion_skills.impeccable.recommended_priority, "recommended");
      assert.equal(data.companion_skills.unslop_ui.recommended_priority, "recommended");
      assert.match(data.companion_skills.unslop_ui.repo_url, /felipebasurto\/unslop-ui/);
      assert.equal(typeof data.optional_enhancements_note, "string");

      // Verify starter ~/.ux-critic/taste_profile.toml is auto-created with template content
      const profilePath = path.join(fakeHome, ".ux-critic", "taste_profile.toml");
      assert.equal(data.taste_profile.created, true);
      assert.equal(data.taste_profile.path, profilePath);
      assert.ok(fs.existsSync(profilePath));
      const profileText = fs.readFileSync(profilePath, "utf-8");
      assert.match(profileText, /\[aesthetic_stances\]/);
      assert.match(profileText, /# \[\[exemplars\]\]/);

      // Re-running setup MUST NOT overwrite user's customized taste_profile.toml
      fs.appendFileSync(profilePath, "\n# user-custom-note\n", "utf-8");
      const r2 = runCli(["setup", "--agent", "auto", "--no-browser", "--home-dir", fakeHome]);
      assert.equal(r2.status, 0, r2.stderr);
      const data2 = JSON.parse(r2.stdout);
      assert.equal(data2.taste_profile.created, false);
      assert.equal(data2.taste_profile.already_existed, true);
      assert.match(fs.readFileSync(profilePath, "utf-8"), /# user-custom-note/);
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

      // Verify runtime Copy Economy & Redundancy (Delete Test) probe caught demo copy bloat!
      const copySig = desktopTel.copy_redundancy_signals;
      assert.ok(copySig, "Expected copy_redundancy_signals in desktop telemetry");
      assert.ok(copySig.redundancy_score_raw >= 30, `Expected high copy redundancy score, got ${copySig.redundancy_score_raw}`);
      assert.ok(copySig.echo_subtitles.length >= 1, "Expected echo subtitle under H1 to be caught");
      assert.ok(copySig.botsplaining_phrases.length >= 1, "Expected botsplaining filler phrase to be caught");
      assert.ok(copySig.label_placeholder_echoes.length >= 1, "Expected label/placeholder echo to be caught");
      assert.ok(copySig.duplicate_copy_blocks.length >= 1, "Expected duplicated card copy blocks to be caught");

      // Verify runtime Flow Coherence probe caught dead link, noop batch-delete, count mismatch, and reload data loss!
      const flowSig = desktopTel.flow_coherence_signals;
      assert.ok(flowSig, "Expected flow_coherence_signals in desktop telemetry");
      assert.ok(flowSig.coherence_risk_score_raw >= 50, `Expected high flow coherence risk, got ${flowSig.coherence_risk_score_raw}`);
      assert.ok(flowSig.dead_links.length >= 1, "Expected dead href='#' link to be caught");
      assert.ok(flowSig.noop_controls.length >= 1, "Expected inline void(0) noop button to be caught");
      assert.ok(flowSig.precondition_suspects.length >= 1, "Expected batch-delete enabled with 0 checked to be caught");
      assert.ok(flowSig.count_mismatch_suspects.length >= 1, "Expected '共 5 个项目' vs 3 cards mismatch to be caught");
      assert.equal(desktopTorture.reload_persistence_check.tested, true);
      assert.equal(desktopTorture.reload_persistence_check.persisted_after_reload, false);

      // 2b. Static code detect on demo/flawed_saas.html (including COPY-BOTSPLAINING & FLOW-* rules)
      const rCode = runCli(["--sessions-dir", sessionsDir, "code", "detect", sid, "--src", DEMO_HTML]);
      assert.equal(rCode.status, 0, rCode.stderr);
      const codeData = JSON.parse(rCode.stdout);
      assert.ok(codeData.builtin_static_findings_count >= 7);
      assert.ok(
        codeData.matches.some((f: { rule_id: string }) => f.rule_id === "COPY-BOTSPLAINING"),
        "Expected COPY-BOTSPLAINING static rule match",
      );
      assert.ok(
        codeData.matches.some((f: { rule_id: string }) => f.rule_id === "FLOW-DEAD-HREF"),
        "Expected FLOW-DEAD-HREF static rule match",
      );
      assert.ok(
        codeData.matches.some((f: { rule_id: string }) => f.rule_id === "FLOW-NOOP-HANDLER"),
        "Expected FLOW-NOOP-HANDLER static rule match",
      );
      assert.ok(
        codeData.matches.some((f: { rule_id: string }) => f.rule_id === "FLOW-TODO-ALERT"),
        "Expected FLOW-TODO-ALERT static rule match",
      );

      // 2c. Record Impeccable Aesthetic, Unslop AI-Slop, Copy Redundancy & Flow Coherence assessment cards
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

      const rCopy = runCli([
        "--sessions-dir",
        sessionsDir,
        "assess",
        "copy",
        sid,
        "--json",
        JSON.stringify({
          bloat_level: "severe",
          summary_verdict: "页面存在明显的复读机副标题、保姆式点击提示与卡片重复说明，建议直接砍掉冗余副标与重复引导句。",
          cut_candidates: [
            {
              location: "Hero H1 下方副标题",
              original: "项目管理工作台：在这里您可以集中管理项目进度并查看任务工作台",
              action: "delete",
              suggested: "",
              why_unnecessary: "与主标题「项目管理工作台」高度同义复读，删掉不损失任何信息。",
            },
            {
              location: "负责人邮箱输入框 placeholder",
              original: "请输入负责人邮箱",
              action: "trim",
              suggested: "name@company.com",
              why_unnecessary: "复读上方 label；改为格式示例更有用，同时保留可见 label 不误删。",
            },
          ],
          preserved_critical_copy: ["负责人邮箱可见 <label>", "高风险删除确认提示"],
        }),
      ]);
      assert.equal(rCopy.status, 0, rCopy.stderr);

      const rFlow = runCli([
        "--sessions-dir",
        sessionsDir,
        "assess",
        "flow",
        sid,
        "--json",
        JSON.stringify({
          coherence_level: "broken",
          summary_verdict: "页面存在多处假功能空壳、列表计数与卡片数量自相矛盾，且新建项目刷新即丢失，端到端闭环严重断裂。",
          journeys_tested: [
            {
              journey: "创建项目 → 刷新持久化",
              step_entry: "输入项目名并点击提交",
              expected_outcome: "项目写入列表、计数递增且刷新后依然保留",
              actual_outcome: "1.2s 后插入列表但未更新「共 5 个项目」，刷新后数据彻底消失",
              status: "broken",
              break_type: "state_drift",
            },
            {
              journey: "导出报告与批量删除",
              step_entry: "点击「导出 PDF 报告」与「批量删除」",
              expected_outcome: "导出下载文件；未选中条目时批量删除应处于禁用态",
              actual_outcome: "导出为死链 href='#'；0 选中时批量删除依然可点且为 onclick='void(0)' 空壳",
              status: "broken",
              break_type: "fake_control",
            },
          ],
          terminology_conflicts: ["顶部称「项目资产」，列表称「项目」，第 3 卡却写「No Data」"],
          broken_controls_or_dead_ends: ["导出 PDF 报告 (href='#')", "批量删除 (void(0) 且未做选中前置校验)", "同步外部日历 (TODO alert)"],
          persistence_and_navigation_note: "reload_persistence_check 实测新建记录刷新即消失，缺乏状态持久化。",
        }),
      ]);
      assert.equal(rFlow.status, 0, rFlow.stderr);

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
      assert.ok(fs.existsSync(repInfo.files.html));
      const mdText = fs.readFileSync(repInfo.files.markdown, "utf-8");
      assert.match(mdText, /Stage 0 语境契约/);
      assert.match(mdText, /整体审美诊断/);
      assert.match(mdText, /AI 味专项体检/);
      assert.match(mdText, /Swap Test/);
      assert.match(mdText, /文字精简与去冗余体检/);
      assert.match(mdText, /name@company\.com/);
      assert.match(mdText, /逻辑连贯性与任务闭环体检/);
      assert.match(mdText, /fake_control/);
      assert.match(mdText, /UX-001/);
      assert.match(mdText, /Quick Win/);

      const htmlText = fs.readFileSync(repInfo.files.html, "utf-8");
      assert.match(htmlText, /data:image\/png;base64,/);
      assert.match(htmlText, /切换暗色主题/);
      assert.match(htmlText, /diff-del/);
      assert.match(htmlText, /逻辑连贯性与任务闭环体检/);
      assert.match(htmlText, /UX-001/);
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
      assert.ok(data.copy_redundancy_overview.redundancy_score_raw >= 30);
      assert.ok(data.flow_coherence_overview.coherence_risk_score_raw >= 50);
      assert.ok(Array.isArray(data.benchmark_anchors) && data.benchmark_anchors.length >= 1);
      assert.equal(typeof data.micro_craft_overview.chrome_area_ratio, "number");
      assert.ok(data.code_probe_summary.builtin_static_findings_count >= 7);
      assert.ok(fs.existsSync(data.reports.markdown));
      assert.ok(fs.existsSync(data.reports.html));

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

  it("discovers all 4 independent companion skills (impeccable, unslop, unslop-ui, ux-writing)", () => {
    const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-companion-"));
    const fakeCwd = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-cwd-"));
    try {
      // Initially absent
      const absent = discoverCompanionSkills(fakeHome, fakeCwd);
      assert.equal(absent.impeccable.installed, false);
      assert.equal(absent.unslop.installed, false);
      assert.equal(absent.unslop_ui.installed, false);
      assert.equal(absent.ux_writing.installed, false);

      // Install all 4 companion skills across global & workspace dirs
      const impPath = path.join(fakeHome, ".gemini", "config", "skills", "impeccable", "SKILL.md");
      const unsPath = path.join(fakeHome, ".gemini", "config", "skills", "unslop", "SKILL.md");
      const unsUiPath = path.join(fakeHome, ".agents", "skills", "unslop-ui", "SKILL.md");
      const uxwPath = path.join(fakeCwd, ".agents", "skills", "stop-slop-zh", "SKILL.md");
      for (const p of [impPath, unsPath, unsUiPath, uxwPath]) {
        fs.mkdirSync(path.dirname(p), { recursive: true });
        fs.writeFileSync(p, `# ${path.basename(path.dirname(p))}\n`);
      }

      const found = discoverCompanionSkills(fakeHome, fakeCwd);
      assert.equal(found.impeccable.installed, true);
      assert.equal(found.impeccable.skill_path, impPath);
      assert.match(found.impeccable.action_required, /MUST load native skill/);

      assert.equal(found.unslop.installed, true);
      assert.equal(found.unslop.skill_name, "unslop");
      assert.equal(found.unslop.skill_path, unsPath);
      assert.match(found.unslop.action_required, /MUST load native skill/);

      assert.equal(found.unslop_ui.installed, true);
      assert.equal(found.unslop_ui.skill_name, "unslop-ui");
      assert.equal(found.unslop_ui.skill_path, unsUiPath);
      assert.match(found.unslop_ui.action_required, /MUST load native skill/);

      assert.equal(found.ux_writing.installed, true);
      assert.equal(found.ux_writing.skill_name, "stop-slop-zh");
      assert.equal(found.ux_writing.skill_path, uxwPath);
      assert.match(found.ux_writing.action_required, /MUST load native skill/);
    } finally {
      fs.rmSync(fakeHome, { recursive: true, force: true });
      fs.rmSync(fakeCwd, { recursive: true, force: true });
    }
  });

  it("detects hard-mounted panels (missing_transition_motion), peer active-state splits, and undefined CSS token fallbacks across files", async () => {
    const { runCodeDetect } = await import("../src/code_bridge.js");
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-static-v07-"));
    try {
      // 1. TSX with one un-animated hard-mounted panel AND one animated panel (should NOT false-positive!)
      fs.writeFileSync(
        path.join(tmp, "App.tsx"),
        `
        export function Shell({ isOpen, showDrawer }: { isOpen: boolean; showDrawer: boolean }) {
          return (
            <div>
              {isOpen && <InfoPanel className="info-rail" />}
              {showDrawer && <SettingsDrawer className="smooth-drawer" />}
              <AnimatePresence>
                {isOpen && <ConfirmModal />}
              </AnimatePresence>
            </div>
          );
        }
        `,
      );

      // 2. Two separate CSS files with split active-state styles inside the same sidebar container + undefined token fallback
      fs.writeFileSync(
        path.join(tmp, "tokens.css"),
        `
        :root {
          --surface-active: #eef2ff;
          --accent-soft: #e0e7ff;
        }
        .smooth-drawer {
          transition: transform 200ms ease-out, opacity 200ms ease-out;
        }
        .sidebar-pinned.is-active {
          background-color: var(--accent-soft);
          border: 1px solid #9ca3af;
        }
        `,
      );

      fs.writeFileSync(
        path.join(tmp, "list.css"),
        `
        .sidebar-session-item.is-active {
          background-color: var(--surface-active);
          border-color: transparent;
        }
        .status-ok {
          color: var(--status-success, #16a34a);
          background: var(--surface-active, #ffffff);
        }
        .status-err {
          color: var(--status-danger, #dc2626);
        }
        `,
      );

      const res = runCodeDetect(tmp) as {
        counts_by_rule: Record<string, number>;
        matches: Array<{ rule_id: string; code?: string; snippet: string }>;
      };

      // Hard-mounted InfoPanel MUST be caught, while smooth-drawer & AnimatePresence ConfirmModal must NOT!
      const motionMatches = res.matches.filter((m) => m.rule_id === "MOTION-HARD-MOUNT-PANEL");
      assert.equal(motionMatches.length, 1, `Expected exactly 1 hard-mount match, got ${JSON.stringify(motionMatches)}`);
      assert.equal(motionMatches[0].code, "missing_transition_motion");
      assert.match(motionMatches[0].snippet, /InfoPanel/);

      // Cross-file peer active-state split inside sidebar MUST be caught
      const splitMatches = res.matches.filter((m) => m.rule_id === "THEME-ACTIVE-STATE-SPLIT");
      assert.equal(splitMatches.length, 1, `Expected peer active-state split match, got ${JSON.stringify(splitMatches)}`);
      assert.match(splitMatches[0].snippet, /sidebar-pinned/);
      assert.match(splitMatches[0].snippet, /sidebar-session-item/);

      // Undefined CSS tokens (--status-success & --status-danger) MUST be caught; defined --surface-active must NOT!
      const tokenMatches = res.matches.filter((m) => m.rule_id === "THEME-UNDEFINED-CSS-TOKEN");
      assert.equal(tokenMatches.length, 2, `Expected 2 undefined CSS token matches, got ${JSON.stringify(tokenMatches)}`);
      assert.ok(tokenMatches.some((m) => m.snippet.includes("--status-success")));
      assert.ok(tokenMatches.some((m) => m.snippet.includes("--status-danger")));
      assert.ok(!tokenMatches.some((m) => m.snippet.includes("--surface-active")));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("manages Personal Taste Profile (`taste init/show/learn`) and merges into ActiveTasteLens with benchmark anchors", async () => {
    const { loadPersonalTasteProfile } = await import("../src/taste_kernel.js");
    const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-taste-"));
    try {
      // 1. Init starter profile
      const rInit = runCli(["taste", "init", "--home-dir", fakeHome]);
      assert.equal(rInit.status, 0, rInit.stderr);
      const initData = JSON.parse(rInit.stdout);
      assert.equal(initData.created, true);
      assert.ok(fs.existsSync(initData.path));

      // 2. Learn an approved Before/After taste decision
      const rLearn = runCli([
        "taste",
        "learn",
        "--home-dir",
        fakeHome,
        "--title",
        "侧栏与信息卡景深层次",
        "--rejected",
        "机械套用 flat/recessed 把信息卡压成灰块",
        "--preferred",
        "侧栏沉稳做框架，独立信息卡保留微阴影悬浮层次",
        "--why",
        "浅色与暗色下都能清晰区分框架导航与语义浮层",
        "--tags",
        "depth,theme",
      ]);
      assert.equal(rLearn.status, 0, rLearn.stderr);
      const learnData = JSON.parse(rLearn.stdout);
      assert.equal(learnData.total_exemplars, 1);
      assert.equal(learnData.exemplar.id, "TASTE-001");

      // 3. Show profile via CLI & merge into ActiveTasteLens
      const rShow = runCli(["taste", "show", "--home-dir", fakeHome]);
      assert.equal(rShow.status, 0, rShow.stderr);
      const showData = JSON.parse(rShow.stdout);
      assert.equal(showData.loaded, true);
      assert.equal(showData.profile.exemplars.length, 1);
      assert.equal(showData.profile.exemplars[0].title, "侧栏与信息卡景深层次");

      const loadedProfile = loadPersonalTasteProfile(null, fakeHome);
      const lens = buildActiveTasteLens(
        ProductContextSchema.parse({ target: "DesktopApp", platform: "desktop", surface_mode: "operate" }),
        undefined,
        loadedProfile,
      );
      assert.equal(lens.layer0_personal_taste_profile.exemplars.length, 1);
      assert.ok(lens.surface_mode_guidance.benchmark_anchors.some((b) => b.includes("Linear")));
      assert.ok(lens.layer3_project_contract.reference_benchmarks.includes("Linear"));
      assert.match(lens.micro_craft_and_subtraction_guidance, /同心圆角/);

      // 4. Deduplicate when learning the same title again (updates in-place without bloat)
      const rDedup = runCli([
        "taste",
        "learn",
        "--home-dir",
        fakeHome,
        "--title",
        "侧栏与信息卡景深层次",
        "--rejected",
        "一刀切 flat 压成灰块",
        "--preferred",
        "侧栏沉稳，浮层保留 1px 轻边 + 柔和阴影",
        "--why",
        "浅色和暗色层次更清晰",
      ]);
      assert.equal(rDedup.status, 0, rDedup.stderr);
      const dedupData = JSON.parse(rDedup.stdout);
      assert.equal(dedupData.deduplicated, true);
      assert.equal(dedupData.total_exemplars, 1);
      assert.equal(dedupData.exemplar.id, "TASTE-001");

      // 5. Undo via `ux-critic taste forget TASTE-001`
      const rForget = runCli(["taste", "forget", "TASTE-001", "--home-dir", fakeHome]);
      assert.equal(rForget.status, 0, rForget.stderr);
      const forgetData = JSON.parse(rForget.stdout);
      assert.equal(forgetData.removed, true);
      assert.equal(forgetData.total_exemplars, 0);
    } finally {
      fs.rmSync(fakeHome, { recursive: true, force: true });
    }
  });

  it("audits Calm UI legibility/noise/typography, Motion Physics & prefers-reduced-motion, and conditional AI-Native UX (with zero false positives on non-AI pages)", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-v010-"));
    try {
      const sessionsDir = path.join(tmp, "sessions");
      const flawedHtml = path.join(tmp, "flawed_ai_calm.html");
      const cleanHtml = path.join(tmp, "clean_non_ai.html");

      fs.writeFileSync(
        flawedHtml,
        `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AI Workspace Flawed</title>
  <style>
    @keyframes pulseDot { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    body { margin: 0; font-family: sans-serif; background: #fff; color: #111; }
    .hero-bg {
      position: relative;
      height: 220px;
      padding: 20px;
      background: linear-gradient(135deg, #0ea5e9, #9333ea, #f97316);
    }
    .glass-card {
      position: relative;
      z-index: 2;
      width: 280px;
      padding: 12px 16px;
      background: rgba(255, 255, 255, 0.22);
      backdrop-filter: blur(10px);
      color: #ffffff;
      border-radius: 12px;
    }
    h1.cramped-title {
      font-size: 46px;
      line-height: 0.94;
      margin: 12px 0;
    }
    .pulse-a, .pulse-b {
      display: inline-block;
      width: 10px;
      height: 10px;
      border-radius: 999px;
      background: #ef4444;
      animation: pulseDot 1.2s infinite;
    }
    .sluggish-btn {
      padding: 10px 16px;
      border: 1px solid #cbd5e1;
      background: #2563eb;
      color: #fff;
      border-radius: 8px;
      transition: all 0.55s ease;
    }
    .spinner {
      width: 24px;
      height: 24px;
      border: 3px solid #e2e8f0;
      border-top-color: #2563eb;
      border-radius: 999px;
      animation: spin 0.9s linear infinite;
    }
    .ai-chat-widget {
      position: fixed;
      right: 20px;
      bottom: 20px;
      width: 140px;
      padding: 10px 14px;
      background: #111827;
      color: #fff;
      border-radius: 999px;
    }
    .ai-response {
      margin: 16px;
      padding: 12px;
      border: 1px solid #e2e8f0;
    }
  </style>
</head>
<body>
  <section class="hero-bg">
    <div class="glass-card">毛玻璃悬浮提示：高饱和渐变背景上的浅色文字可读性风险</div>
  </section>
  <main style="padding: 16px;">
    <h1 class="cramped-title">超长展示主标题在移动端窄屏视口下缺乏缩放且行高过紧导致严重折行挤压</h1>
    <div><span class="pulse-a"></span> <span class="pulse-b"></span> 实时状态提醒</div>
    <button class="sluggish-btn" type="button">AI 一键批量覆盖文档</button>
    <div class="ai-loading-box" data-ai-loading="true">
      <div class="spinner" role="progressbar"></div>
      <span>Loading...</span>
    </div>
    <div class="ai-response">${"这是一段没有结构化卡片、没有行内操作按钮、也没有变更对比预览的冗长 AI 纯文本墙输出内容，用户只能手动复制粘贴去核对每一行修改。".repeat(14)}</div>
  </main>
  <button class="ai-chat-widget" type="button">Ask AI 助手</button>
</body>
</html>`,
      );

      fs.writeFileSync(
        cleanHtml,
        `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Clean Billing Ledger</title>
  <style>
    @keyframes subtlePulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
    body { margin: 0; font-family: system-ui, sans-serif; background: #f8fafc; color: #0f172a; padding: 20px; }
    h1 { font-size: 24px; line-height: 1.3; margin: 0 0 12px; }
    .sync-dot { display: inline-block; width: 8px; height: 8px; border-radius: 999px; background: #16a34a; animation: subtlePulse 2s infinite; }
    .action-btn { padding: 10px 16px; border-radius: 8px; border: 1px solid #cbd5e1; background: #ffffff; color: #0f172a; transition: background-color 150ms ease-out; }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }
  </style>
</head>
<body>
  <main>
    <h1>账单明细</h1>
    <p><span class="sync-dot"></span> 本月已完成对账 12 笔。</p>
    <button class="action-btn" type="button">导出 CSV</button>
  </main>
</body>
</html>`,
      );

      // 1. Audit flawed AI + Calm UI + Motion page
      const rFlawed = runCli([
        "--sessions-dir",
        sessionsDir,
        "audit",
        flawedHtml,
        "--preset",
        "saas",
        "--no-torture",
        "--wait-ms",
        "80",
      ]);
      assert.equal(rFlawed.status, 0, rFlawed.stderr);
      const flawed = JSON.parse(rFlawed.stdout);

      assert.ok(flawed.calm_ui_overview.glass_legibility_hazards.length >= 1, "Expected GLASS-LEGIBILITY-HAZARD");
      assert.ok(flawed.calm_ui_overview.infinite_animations_count >= 2, "Expected CALM-UI-NOISE infinite animations");
      assert.ok(flawed.calm_ui_overview.fluid_type_breaks.length >= 1, "Expected FLUID-TYPE-BREAK on cramped/wrapping H1");

      assert.ok(
        flawed.motion_physics_overview.sluggish_micro_interactions.length >= 1,
        "Expected SLUGGISH-MICRO-INTERACTION on 550ms button",
      );
      assert.equal(flawed.motion_physics_overview.reduced_motion_audit.tested, true);
      assert.equal(flawed.motion_physics_overview.reduced_motion_audit.respected, false);

      assert.equal(flawed.ai_native_overview.ai_surface_detected, true);
      assert.ok(
        flawed.ai_native_overview.chat_isolation_suspects.some((s: { type: string }) => s.type === "floating_chat_island"),
        "Expected floating_chat_island suspect",
      );
      assert.ok(
        flawed.ai_native_overview.chat_isolation_suspects.some(
          (s: { type: string }) => s.type === "unstructured_ai_text_wall",
        ),
        "Expected unstructured_ai_text_wall suspect",
      );
      assert.ok(flawed.ai_native_overview.black_box_spinner_suspects.length >= 1, "Expected GLASS-BOX-AI spinner suspect");
      assert.ok(
        flawed.ai_native_overview.missing_ai_guardrail_suspects.length >= 1,
        "Expected AI-GUARDRAIL-MISSING suspect",
      );
      assert.equal(typeof flawed.ai_native_overview.streaming_cls.cls_score, "number");

      const flagsStr = (flawed.auto_red_flags as string[]).join("\n");
      assert.match(flagsStr, /GLASS-LEGIBILITY-HAZARD/);
      assert.match(flagsStr, /CALM-UI-NOISE/);
      assert.match(flagsStr, /FLUID-TYPE-BREAK/);
      assert.match(flagsStr, /SLUGGISH-MICRO-INTERACTION/);
      assert.match(flagsStr, /REDUCED-MOTION-RESPECT/);
      assert.match(flagsStr, /CHAT-ISOLATION-SMELL/);
      assert.match(flagsStr, /GLASS-BOX-AI/);
      assert.match(flagsStr, /AI-GUARDRAIL-MISSING/);

      // 2. Record `ux-critic assess ai` and verify MD & HTML rendering
      const rAssessAi = runCli([
        "--sessions-dir",
        sessionsDir,
        "assess",
        "ai",
        flawed.session_id,
        "--json",
        JSON.stringify({
          ai_surface_detected: true,
          maturity_level: "black_box",
          summary_verdict: "AI 功能仍停留在孤岛悬浮球 + 黑盒转圈 + 一键静默覆盖阶段，缺少分阶段进度与变更撤销护栏。",
          glass_box_transparency: "长耗时任务仅展示 Spinner + Loading...，缺少步骤拆解与中止入口。",
          guardrails_and_undo: "点击「AI 一键批量覆盖文档」前无 Diff 对比预览，且覆盖后无一键撤销按钮。",
          context_integration: "输出为 800+ 字纯文本墙且无行内采纳按钮，悬浮球与正文脱节。",
          streaming_stability: "首屏实测 CLS 稳定，但流式追加仍需防止抢占用户回看滚动。",
          top_ai_ux_gaps: ["缺少分阶段推理步骤与中止按钮", "批量写入前缺少 Diff 预览与 Undo"],
        }),
      ]);
      assert.equal(rAssessAi.status, 0, rAssessAi.stderr);

      const rRender = runCli(["--sessions-dir", sessionsDir, "report", "render", flawed.session_id]);
      assert.equal(rRender.status, 0, rRender.stderr);
      const rendered = JSON.parse(rRender.stdout);
      const md = fs.readFileSync(rendered.files.markdown, "utf-8");
      const html = fs.readFileSync(rendered.files.html, "utf-8");
      assert.match(md, /AI 原生交互与 Agent 体验体检/);
      assert.match(md, /GLASS-BOX-AI/);
      assert.match(html, /AI 原生交互与 Agent 体验体检/);
      assert.match(html, /BLACK_BOX/);

      // 3. Audit clean non-AI page: MUST NOT false-positive AI-Native UX & MUST pass reduced-motion!
      const rClean = runCli([
        "--sessions-dir",
        sessionsDir,
        "audit",
        cleanHtml,
        "--preset",
        "saas",
        "--no-torture",
        "--wait-ms",
        "80",
      ]);
      assert.equal(rClean.status, 0, rClean.stderr);
      const clean = JSON.parse(rClean.stdout);
      assert.equal(clean.ai_native_overview.ai_surface_detected, false);
      assert.equal(clean.calm_ui_overview.glass_legibility_hazards.length, 0);
      assert.equal(clean.calm_ui_overview.fluid_type_breaks.length, 0);
      assert.equal(clean.motion_physics_overview.sluggish_micro_interactions.length, 0);
      assert.equal(clean.motion_physics_overview.reduced_motion_audit.tested, true);
      assert.equal(clean.motion_physics_overview.reduced_motion_audit.respected, true);
      const cleanFlags = (clean.auto_red_flags as string[]).join("\n");
      assert.ok(!cleanFlags.includes("CHAT-ISOLATION-SMELL"));
      assert.ok(!cleanFlags.includes("GLASS-BOX-AI"));
      assert.ok(!cleanFlags.includes("AI-GUARDRAIL-MISSING"));
      assert.ok(!cleanFlags.includes("REDUCED-MOTION-RESPECT"));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("quantifies Design Token escapes (`TOKEN-ESCAPE-VIOLATION`) without false-positiving token files or var(--...) arbitrary utilities", async () => {
    const { runCodeDetect } = await import("../src/code_bridge.js");
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-token-gov-"));
    try {
      // 1. Clean token definitions + token-compliant component (0 escapes expected!)
      const cleanDir = path.join(tmp, "clean");
      fs.mkdirSync(cleanDir, { recursive: true });
      fs.writeFileSync(
        path.join(cleanDir, "tokens.css"),
        `:root { --surface: #ffffff; --fg: #0f172a; --accent: #2563eb; }\n[data-theme="dark"] { --surface: #0f172a; --fg: #f8fafc; }\n`,
      );
      fs.writeFileSync(
        path.join(cleanDir, "CleanCard.tsx"),
        `export function CleanCard() {
          return <div className="p-4 rounded-lg bg-[var(--surface)] text-[var(--fg)] shadow-sm">Clean</div>;
        }\n`,
      );

      const cleanRes = runCodeDetect(cleanDir) as {
        token_governance: {
          defined_css_tokens_count: number;
          token_escape_count: number;
          token_escape_rate_pct: number;
          verdict: string;
        };
        matches: Array<{ rule_id: string; file: string }>;
      };
      assert.equal(cleanRes.token_governance.defined_css_tokens_count, 3);
      assert.equal(cleanRes.token_governance.token_escape_count, 0);
      assert.equal(cleanRes.token_governance.token_escape_rate_pct, 0);
      assert.equal(cleanRes.token_governance.verdict, "clean");

      // 2. Wild component escaping tokens in CSS, Tailwind arbitrary values, shadow-2xl, and inline JSX styles
      const wildDir = path.join(tmp, "wild");
      fs.mkdirSync(wildDir, { recursive: true });
      fs.writeFileSync(path.join(wildDir, "tokens.css"), `:root { --accent: #2563eb; }\n`);
      fs.writeFileSync(
        path.join(wildDir, "wild.css"),
        `.wild-card {
          color: #ef4444;
          background-color: #1e293b;
          box-shadow: 0 24px 48px rgba(0, 0, 0, 0.25);
        }\n`,
      );
      fs.writeFileSync(
        path.join(wildDir, "WildCard.tsx"),
        `export function WildCard() {
          return (
            <div className="p-[13px] text-[#3b82f6] bg-[var(--accent)] shadow-2xl" style={{ borderColor: "#f59e0b" }}>
              Wild
            </div>
          );
        }\n`,
      );

      const wildRes = runCodeDetect(wildDir) as {
        token_governance: {
          token_escape_count: number;
          token_escape_rate_pct: number;
          escape_breakdown: {
            hardcoded_hex_color: number;
            tailwind_arbitrary_value: number;
            heavy_diffuse_shadow: number;
          };
          verdict: string;
        };
        matches: Array<{ rule_id: string; code?: string; file: string; snippet: string }>;
      };

      const gov = wildRes.token_governance;
      assert.ok(gov.token_escape_count >= 6, `Expected >= 6 token escapes, got ${JSON.stringify(gov)}`);
      assert.equal(gov.escape_breakdown.hardcoded_hex_color, 3);
      assert.equal(gov.escape_breakdown.tailwind_arbitrary_value, 2);
      assert.equal(gov.escape_breakdown.heavy_diffuse_shadow, 2);
      assert.ok(gov.token_escape_rate_pct > 20);
      assert.ok(!wildRes.matches.some((m) => m.rule_id === "TOKEN-ESCAPE-VIOLATION" && m.file === "tokens.css"));
      assert.ok(
        !wildRes.matches.some(
          (m) => m.rule_id === "TOKEN-ESCAPE-VIOLATION" && m.code === "tailwind_arbitrary_value" && m.snippet.includes("var(--accent)") && !m.snippet.includes("p-[13px]"),
        ),
      );
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("runs `ux-critic ci` PR gate with base visual diff, delta blocking, PR Markdown comment, and `--init-workflow`", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-ci-gate-"));
    try {
      const baseHtml = path.join(tmp, "base.html");
      const headHtml = path.join(tmp, "head.html");
      const baseSrc = path.join(tmp, "base_src");
      const headSrc = path.join(tmp, "head_src");
      fs.mkdirSync(baseSrc, { recursive: true });
      fs.mkdirSync(headSrc, { recursive: true });

      fs.writeFileSync(
        baseHtml,
        `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Base</title>
        <style>body{margin:0;padding:20px;font-family:sans-serif;background:#f8fafc;color:#0f172a;} .box{padding:16px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;}</style></head>
        <body><main><div class="box"><h1>账单中心</h1><p>一切正常。</p></div></main></body></html>`,
      );
      fs.writeFileSync(
        headHtml,
        `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Head</title>
        <style>body{margin:0;padding:20px;font-family:sans-serif;background:#0f172a;color:#f8fafc;} .overflow-banner{width:620px;padding:24px;background:#7c3aed;color:#fff;}</style></head>
        <body><main><div class="overflow-banner"><h1>账单中心（改版溢出）</h1><p>这条横幅在 375px 移动端会触发严重横向溢出。</p></div></main></body></html>`,
      );

      fs.writeFileSync(path.join(baseSrc, "tokens.css"), `:root { --bg: #fff; --fg: #111; }\n`);
      fs.writeFileSync(path.join(baseSrc, "App.tsx"), `export const App = () => <div className="p-4 bg-[var(--bg)]">ok</div>;\n`);

      fs.writeFileSync(path.join(headSrc, "tokens.css"), `:root { --bg: #fff; --fg: #111; }\n`);
      fs.writeFileSync(
        path.join(headSrc, "App.tsx"),
        `export const App = () => <div className="p-[13px] text-[#3b82f6] shadow-2xl">wild</div>;\n`,
      );

      const commentOut = path.join(tmp, "pr-comment.md");
      const jsonOut = path.join(tmp, "ci.json");
      const workDir = path.join(tmp, "ci-work");

      // 1. Failing PR gate: head introduces mobile overflow + visual diff + token escape rate > 20%
      const rFail = runCli([
        "ci",
        "--url",
        headHtml,
        "--base-url",
        baseHtml,
        "--src",
        headSrc,
        "--base-src",
        baseSrc,
        "--no-torture",
        "--wait-ms",
        "60",
        "--work-dir",
        workDir,
        "--fail-on",
        "high",
        "--max-token-escape-rate",
        "20",
        "--comment-out",
        commentOut,
        "--json-out",
        jsonOut,
      ]);
      assert.equal(rFail.status, 1, `Expected CI gate exit code 1, got ${rFail.status}: ${rFail.stderr}`);
      const failData = JSON.parse(rFail.stdout);
      assert.equal(failData.passed, false);
      assert.equal(failData.has_baseline, true);
      assert.ok(failData.blocking_issues.some((i: { rule_id: string }) => i.rule_id === "UX-HORIZONTAL-OVERFLOW"));
      assert.ok(failData.blocking_issues.some((i: { rule_id: string }) => i.rule_id === "TOKEN-ESCAPE-RATE-EXCEEDED"));
      assert.ok(failData.visual_diffs.length === 2);
      assert.ok(failData.visual_diffs.every((d: { changed_pct: number; diff_image: string }) => d.changed_pct > 5 && fs.existsSync(d.diff_image)));
      assert.ok(fs.existsSync(commentOut));
      assert.ok(fs.existsSync(jsonOut));
      const commentMd = fs.readFileSync(commentOut, "utf-8");
      assert.match(commentMd, /<!-- ux-critic-ci-comment -->/);
      assert.match(commentMd, /BLOCKED/);
      assert.match(commentMd, /Design Token 逃逸率/);
      assert.match(commentMd, /TOKEN-ESCAPE-VIOLATION/);

      // 2. Passing PR gate: clean head matches base
      const rPass = runCli([
        "ci",
        "--url",
        baseHtml,
        "--base-url",
        baseHtml,
        "--src",
        baseSrc,
        "--base-src",
        baseSrc,
        "--no-torture",
        "--wait-ms",
        "60",
        "--work-dir",
        path.join(tmp, "ci-work-pass"),
        "--fail-on",
        "high",
        "--max-token-escape-rate",
        "20",
      ]);
      assert.equal(rPass.status, 0, rPass.stderr);
      const passData = JSON.parse(rPass.stdout);
      assert.equal(passData.passed, true);
      assert.equal(passData.summary.blocking_issues_count, 0);
      assert.equal(passData.summary.max_visual_diff_pct_observed, 0);

      // 3. Scaffold GitHub Actions workflow template (`--init-workflow`)
      const wfPath = path.join(tmp, ".github", "workflows", "ux-critic.yml");
      const rWf = runCli(["ci", "--init-workflow", wfPath]);
      assert.equal(rWf.status, 0, rWf.stderr);
      const wfData = JSON.parse(rWf.stdout);
      assert.equal(wfData.created, true);
      assert.ok(fs.existsSync(wfPath));
      const wfYaml = fs.readFileSync(wfPath, "utf-8");
      assert.match(wfYaml, /ux-critic ci/);
      assert.match(wfYaml, /<!-- ux-critic-ci-comment -->/);

      // Second run without --force MUST NOT overwrite
      const rWf2 = runCli(["ci", "--init-workflow", wfPath]);
      assert.equal(rWf2.status, 0, rWf2.stderr);
      assert.equal(JSON.parse(rWf2.stdout).already_existed, true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("protects intentional creative choices via `data-ux-keep`, `/* ux-critic-keep */`, and `signature_keep_list` while still catching real functional bugs", async () => {
    const { runCodeDetect } = await import("../src/code_bridge.js");
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-creative-keep-"));
    try {
      const sessionsDir = path.join(tmp, "sessions");
      const creativeHtml = path.join(tmp, "creative_hero.html");
      const srcDir = path.join(tmp, "src");
      fs.mkdirSync(srcDir, { recursive: true });

      // 1. HTML page with bold aurora lighting, glow shadow, ambient motion, and ceremonial button transition protected by data-ux-keep
      fs.writeFileSync(
        creativeHtml,
        `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Aurora Studio</title>
  <style>
    @keyframes auroraFloat { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-6px); } }
    body { margin: 0; font-family: Georgia, serif; background: #0b1020; color: #f8fafc; }
    .aurora-hero {
      padding: 40px 24px;
      background: linear-gradient(135deg, #4f46e5, #9333ea);
      box-shadow: 0 24px 48px rgba(147, 51, 234, 0.45);
    }
    .aurora-orb {
      width: 14px;
      height: 14px;
      border-radius: 999px;
      background: #c084fc;
      animation: auroraFloat 3s ease-in-out infinite;
    }
    .ceremonial-cta {
      padding: 12px 20px;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.35);
      background: rgba(255,255,255,0.14);
      color: #fff;
      transition: transform 480ms cubic-bezier(0.22, 1, 0.36, 1), background-color 480ms ease;
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation: none !important; transition: none !important; }
    }
  </style>
</head>
<body>
  <section class="aurora-hero" data-ux-keep="品牌极光光影与仪式感动效，请保留氛围勿改回灰白卡片">
    <div class="aurora-orb"></div>
    <h1 style="font-size: 32px; line-height: 1.2;">极光画室</h1>
    <button class="ceremonial-cta" type="button">进入创作空间</button>
  </section>
</body>
</html>`,
      );

      // 2. Source files using /* ux-critic-keep-start */ and // ux-critic-keep — plus a real functional bug (noop onClick) that MUST STILL be caught!
      fs.writeFileSync(
        path.join(srcDir, "hero.css"),
        `/* ux-critic-keep-start: 品牌极光英雄区光影与配色 */
.aurora-hero {
  background: linear-gradient(135deg, #4f46e5, #9333ea);
  box-shadow: 0 24px 48px rgba(147, 51, 234, 0.45);
}
/* ux-critic-keep-end */
`,
      );
      fs.writeFileSync(
        path.join(srcDir, "Hero.tsx"),
        `export function Hero() {
  return (
    <section
      // ux-critic-keep: 非常规艺术字阶与光影阴影
      className="p-[29px] text-[#c084fc] shadow-2xl from-purple-600 to-indigo-600"
    >
      <button onClick={() => {}}>假按钮</button>
    </section>
  );
}
`,
      );

      // Static scan: creative styles exempted, functional FLOW-NOOP-HANDLER STILL caught!
      const codeRes = runCodeDetect(srcDir) as {
        protected_creative_markers_count: number;
        token_governance: { token_escape_count: number; verdict: string };
        counts_by_rule: Record<string, number>;
      };
      assert.ok(codeRes.protected_creative_markers_count >= 2);
      assert.equal(codeRes.token_governance.token_escape_count, 0);
      assert.equal(codeRes.token_governance.verdict, "clean");
      assert.equal(codeRes.counts_by_rule["SLOP-PURPLE-GRADIENT"] ?? 0, 0);
      assert.equal(codeRes.counts_by_rule["FLOW-NOOP-HANDLER"], 1, "Functional noop bug MUST still be caught!");

      // Runtime audit: data-ux-keep protects aurora gradient, ambient orb animation, and ceremonial CTA transition!
      const rAudit = runCli([
        "--sessions-dir",
        sessionsDir,
        "audit",
        creativeHtml,
        "--preset",
        "consumer",
        "--src",
        srcDir,
        "--no-torture",
        "--wait-ms",
        "80",
      ]);
      assert.equal(rAudit.status, 0, rAudit.stderr);
      const auditData = JSON.parse(rAudit.stdout);
      assert.equal(auditData.protected_signature_elements.length, 1);
      assert.match(auditData.protected_signature_elements[0].reason, /品牌极光光影/);
      assert.equal(auditData.ai_slop_overview.slop_score_raw, 0);
      assert.equal(auditData.calm_ui_overview.infinite_animations_count, 0);
      assert.equal(auditData.motion_physics_overview.sluggish_micro_interactions.length, 0);
      assert.equal(auditData.code_probe_summary.protected_creative_markers_count, 2);

      // Record aesthetic assessment with DO NOT FLATTEN `signature_keep_list` and verify MD & HTML rendering
      const rAes = runCli([
        "--sessions-dir",
        sessionsDir,
        "assess",
        "aesthetic",
        auditData.session_id,
        "--json",
        JSON.stringify({
          surface_mode: "experience",
          signature_keep_list: ["极光渐变与氛围光影材质", "480ms 仪式感入场按钮缓动"],
          overall_verdict: "品牌氛围与光影张力很有记忆点，仅需补齐按钮文字与焦点可见度工艺细节。",
          top_gaps: ["按钮聚焦态缺少清晰高对比焦点环"],
          recommended_moves: ["polish"],
        }),
      ]);
      assert.equal(rAes.status, 0, rAes.stderr);

      const rRender = runCli(["--sessions-dir", sessionsDir, "report", "render", auditData.session_id]);
      assert.equal(rRender.status, 0, rRender.stderr);
      const rendered = JSON.parse(rRender.stdout);
      const md = fs.readFileSync(rendered.files.markdown, "utf-8");
      const html = fs.readFileSync(rendered.files.html, "utf-8");
      assert.match(md, /必须保护的创意灵魂与记忆点（DO NOT FLATTEN）/);
      assert.match(md, /极光渐变与氛围光影材质/);
      assert.match(html, /必须保护的创意灵魂与记忆点（DO NOT FLATTEN）/);
      assert.match(html, /480ms 仪式感入场按钮缓动/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("tracks multi-round regressions automatically (`regression_guard`), recommends stopping when converged, and catches accidental regressions on Round 3", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ux-critic-multiround-"));
    try {
      const sessionsDir = path.join(tmp, "sessions");
      const pagePath = path.join(tmp, "app.html");
      const srcDir = path.join(tmp, "src");
      fs.mkdirSync(srcDir, { recursive: true });

      // Round 1: Initial flawed page (mobile horizontal overflow + wild token escape)
      fs.writeFileSync(
        pagePath,
        `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Billing</title>
        <style>body{margin:0;padding:16px;font-family:sans-serif;background:#f8fafc;color:#0f172a;} .banner{width:640px;padding:16px;background:#1d4ed8;color:#fff;}</style></head>
        <body><main><div class="banner"><h1>账单中心</h1><p>初始版本：移动端存在横向溢出。</p></div></main></body></html>`,
      );
      fs.writeFileSync(path.join(srcDir, "tokens.css"), `:root { --bg: #f8fafc; --fg: #0f172a; }\n`);
      fs.writeFileSync(path.join(srcDir, "App.tsx"), `export const App = () => <div className="p-[13px] text-[#3b82f6]">v1</div>;\n`);

      const r1 = runCli([
        "--sessions-dir",
        sessionsDir,
        "audit",
        pagePath,
        "--preset",
        "saas",
        "--src",
        srcDir,
        "--no-torture",
        "--wait-ms",
        "60",
      ]);
      assert.equal(r1.status, 0, r1.stderr);
      const d1 = JSON.parse(r1.stdout);
      assert.equal(d1.regression_guard, null, "Round 1 should have no previous session");
      assert.ok((d1.auto_red_flags as string[]).some((f) => f.includes("水平溢出")));

      // Record a signature keep decision in Round 1 so Round 2 locks it against oscillation
      const rAes1 = runCli([
        "--sessions-dir",
        sessionsDir,
        "assess",
        "aesthetic",
        d1.session_id,
        "--json",
        JSON.stringify({
          surface_mode: "operate",
          signature_keep_list: ["卡片保留轻边框与柔和微阴影景深"],
          overall_verdict: "主体框架清晰，但移动端横幅写死宽度导致严重溢出。",
          top_gaps: ["移动端横向溢出 265px"],
          recommended_moves: ["polish"],
        }),
      ]);
      assert.equal(rAes1.status, 0, rAes1.stderr);

      // Round 2: Clean fix! Overflow fixed, tokens cleaned up -> SHOULD CONVERGE & RECOMMEND STOPPING!
      fs.writeFileSync(
        pagePath,
        `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Billing</title>
        <style>body{margin:0;padding:16px;font-family:sans-serif;background:#f8fafc;color:#0f172a;} .banner{max-width:100%;padding:16px;background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;border-radius:10px;}</style></head>
        <body><main><div class="banner"><h1>账单中心</h1><p>修复版本：自适应宽度，双端干净。</p></div></main></body></html>`,
      );
      fs.writeFileSync(path.join(srcDir, "App.tsx"), `export const App = () => <div className="p-4 bg-[var(--bg)]">v2</div>;\n`);

      const r2 = runCli([
        "--sessions-dir",
        sessionsDir,
        "audit",
        pagePath,
        "--preset",
        "saas",
        "--src",
        srcDir,
        "--no-torture",
        "--wait-ms",
        "60",
      ]);
      assert.equal(r2.status, 0, r2.stderr);
      const d2 = JSON.parse(r2.stdout);
      assert.ok(d2.regression_guard, "Round 2 should auto-compare with Round 1");
      assert.equal(d2.regression_guard.previous_session_id, d1.session_id);
      assert.equal(d2.regression_guard.round_number, 2);
      assert.equal(d2.regression_guard.status, "converged");
      assert.equal(d2.regression_guard.convergence_verdict, "stop_recommended");
      assert.equal(d2.regression_guard.regressions_detected.length, 0);
      assert.ok(d2.regression_guard.fixed_since_previous.length >= 1);
      assert.ok(
        d2.regression_guard.previous_decisions_locked.some((x: string) => x.includes("DO NOT FLATTEN")),
        "Expected Round 1 signature keep list to be locked in Round 2",
      );
      assert.ok(d2.regression_guard.visual_deltas.length === 2);
      assert.match(d2.next_steps[0], /收敛即止/);

      const md2 = fs.readFileSync(d2.reports.markdown, "utf-8");
      const html2 = fs.readFileSync(d2.reports.html, "utf-8");
      assert.match(md2, /多轮迭代回归守卫与收敛判定/);
      assert.match(html2, /多轮迭代回归守卫/);

      // Round 3: Accidental regression! Re-introduces mobile overflow + noop button handler -> MUST ALARM!
      fs.writeFileSync(
        pagePath,
        `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Billing</title>
        <style>body{margin:0;padding:16px;font-family:sans-serif;background:#f8fafc;color:#0f172a;} .banner{width:700px;padding:16px;background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;}</style></head>
        <body><main><div class="banner"><h1>账单中心</h1><p>第3轮手抖改回固定宽度引发回归。</p></div></main></body></html>`,
      );
      fs.writeFileSync(
        path.join(srcDir, "App.tsx"),
        `export const App = () => <button onClick={() => {}}>假按钮</button>;\n`,
      );

      const r3 = runCli([
        "--sessions-dir",
        sessionsDir,
        "audit",
        pagePath,
        "--preset",
        "saas",
        "--src",
        srcDir,
        "--no-torture",
        "--wait-ms",
        "60",
      ]);
      assert.equal(r3.status, 0, r3.stderr);
      const d3 = JSON.parse(r3.stdout);
      assert.equal(d3.regression_guard.previous_session_id, d2.session_id);
      assert.equal(d3.regression_guard.round_number, 3);
      assert.equal(d3.regression_guard.status, "regressed");
      assert.equal(d3.regression_guard.convergence_verdict, "fix_regressions_first");
      assert.ok(d3.regression_guard.regressions_detected.length >= 2);
      assert.ok(
        d3.regression_guard.metric_deltas.some(
          (m: { metric: string; direction: string }) => m.metric === "horizontal_overflow_px" && m.direction === "regressed",
        ),
      );
      assert.match(d3.next_steps[0], /多轮回归警报/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
