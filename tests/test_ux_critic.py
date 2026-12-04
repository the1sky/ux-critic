"""Automated test suite for ux-critic (compatible with both unittest and pytest)."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from click.testing import CliRunner
from PIL import Image, ImageDraw

from ux_critic.cli import main
from ux_critic.linter import lint_finding
from ux_critic.models import (
    Category,
    ContextAxes,
    DualWhy,
    Evidence,
    Finding,
    IntentionalTradeoff,
    PlatformType,
    ProductContext,
    ProjectTasteContract,
    Recommendation,
    Severity,
)
from ux_critic.playbooks import build_playbook
from ux_critic.taste_kernel import build_active_taste_lens, load_taste_contract
from ux_critic.visual_probes import compute_frame_diff, crop_and_annotate, measure_region_contrast

DEMO_HTML = Path(__file__).resolve().parent.parent / "demo" / "flawed_saas.html"
EXAMPLE_TOML = Path(__file__).resolve().parent.parent / ".ux-critic.example.toml"


def _make_valid_finding(**overrides) -> Finding:
    base = dict(
        id="UX-001",
        severity=Severity.P1_FRICTION,
        category=Category.INTERACTION_FEEDBACK,
        taste_principle="即时交互反馈与防重安全感",
        viewport="1440x900",
        context_link="违反普适体验底线 HYGIENE-01，且高频创建项目时重复提交会污染列表",
        evidence=Evidence(
            repro_steps=["输入项目名", "快速双击「提交」按钮"],
            screenshots=["frames/desktop_submit_before.png"],
            target_selector="#submit-btn",
            probe_metrics={"changed_percent": 0.0, "disabled_within_150ms": False},
        ),
        what="点击「提交」后 150ms 内界面静止且按钮未禁用，快速双击会重复创建同名项目。",
        why=DualWhy(
            user_impact="用户点击后看不到任何反应，以为没点中或卡死而再次点击，最终看到重复记录产生强烈失控感。",
            product_impact="直接制造脏数据与额外清理成本，且在首个核心动作就暴露产品粗糙感，严重损伤信任。",
        ),
        recommendation=Recommendation(
            quick_win="点击后立即禁用按钮并切换文案为「创建中…」，默认文案由「提交」改为「创建项目」。",
            ideal_fix="结合请求幂等键与带 pending 态的乐观更新行，超时 >5s 提供原地重试且保留用户输入。",
        ),
        verification_hint="模拟 1.2s 延迟并双击 #submit-btn：150ms 内按钮必须 disabled 且列表仅新增 1 条项目。",
    )
    base.update(overrides)
    return Finding(**base)


class UxCriticTests(unittest.TestCase):
    def test_taste_lens_adapts_to_product_context(self) -> None:
        """Verify the 5-axis lens gives opposite guidance for high-risk B2B power tool vs novice consumer app."""
        b2b_power = ProductContext(
            target="CloudConsole",
            platform=PlatformType.WEB,
            calibration_mode="explicit",
            axes=ContextAxes(
                user_expertise=5,
                usage_frequency=5,
                action_risk=5,
                primary_intent=1,
                mobility_context=1,
            ),
        )
        consumer_novice = ProductContext(
            target="LandingPage",
            platform=PlatformType.WEB,
            calibration_mode="explicit",
            axes=ContextAxes(
                user_expertise=1,
                usage_frequency=1,
                action_risk=1,
                primary_intent=5,
                mobility_context=5,
            ),
        )
        b2b_lens = build_active_taste_lens(b2b_power)
        consumer_lens = build_active_taste_lens(consumer_novice)

        b2b_text = " ".join(b2b_lens["layer2_calibrated_guidance"] + b2b_lens["layer2_anti_misdiagnosis"])
        consumer_text = " ".join(
            consumer_lens["layer2_calibrated_guidance"] + consumer_lens["layer2_anti_misdiagnosis"]
        )

        self.assertIn("有益摩擦", b2b_text)
        self.assertIn("不要把合理的专业术语或紧凑的信息密度误判", b2b_text)
        self.assertIn("5 秒首屏理解成本", consumer_text)
        self.assertIn("拇指热区", consumer_text)
        self.assertLess(b2b_lens["dimension_weights"]["clarity"], consumer_lens["dimension_weights"]["clarity"])

    def test_load_layer3_toml_contract(self) -> None:
        contract = load_taste_contract(EXAMPLE_TOML)
        self.assertEqual(contract.axes["action_risk"], 4)
        self.assertEqual(len(contract.intentional_tradeoffs), 2)
        self.assertEqual(contract.intentional_tradeoffs[0].id, "DENSE-TABLE")

    def test_playbooks_inject_context_checks(self) -> None:
        ctx = ProductContext(
            target="DesktopIDE",
            platform=PlatformType.DESKTOP,
            calibration_mode="explicit",
            axes=ContextAxes(
                user_expertise=4, usage_frequency=5, action_risk=4, primary_intent=1, mobility_context=1
            ),
        )
        pb = build_playbook(ctx)
        ids = {item["id"] for item in pb}
        self.assertIn("DESK-MIN-RESIZE", ids)
        self.assertIn("CTX-GOOD-FRICTION", ids)
        self.assertIn("CTX-POWER-FATIGUE", ids)

    def test_linter_rejects_platitudes_missing_evidence_and_tradeoff_conflicts(self) -> None:
        # 1. Valid finding passes cleanly
        ok_res = lint_finding(_make_valid_finding())
        self.assertTrue(ok_res.ok, f"Expected pass, got errors: {ok_res.errors}")

        # 2. Platitude rejected
        platitude = _make_valid_finding(what="整体来看比较简洁美观，但建议进一步优化用户体验。")
        r_plat = lint_finding(platitude)
        self.assertFalse(r_plat.ok)
        self.assertTrue(any("禁用空话" in e for e in r_plat.errors))

        # 3. Missing evidence rejected
        no_ev = _make_valid_finding(evidence=Evidence())
        r_ev = lint_finding(no_ev)
        self.assertFalse(r_ev.ok)
        self.assertTrue(any("无证据不挑刺" in e for e in r_ev.errors))

        # 4. Duplicate Why rejected
        dup_why = _make_valid_finding(
            why=DualWhy(
                user_impact="用户点击后没有反馈会产生困惑并且觉得卡死",
                product_impact="用户点击后没有反馈会产生困惑并且觉得卡死",
            )
        )
        r_why = lint_finding(dup_why)
        self.assertFalse(r_why.ok)
        self.assertTrue(any("内容重复" in e for e in r_why.errors))

        # 5. Layer 3 Intentional Tradeoff blocks blind critique unless overridden
        contract = ProjectTasteContract(
            intentional_tradeoffs=[
                IntentionalTradeoff(
                    id="DENSE-TABLE",
                    rule="保持 36px 高密度表格",
                    reason="工程师需要一屏看更多工单",
                    keywords=["表格太挤", "增加留白"],
                )
            ]
        )
        conflicting = _make_valid_finding(
            what="工单列表表格太挤，行间距很小看起来不清爽。",
            recommendation=Recommendation(
                quick_win="建议增加留白，把表格行高从 36px 改成 56px。",
                ideal_fix="改用大卡片视图展示每个工单并加大四周内边距。",
            ),
        )
        r_conflict = lint_finding(conflicting, contract=contract)
        self.assertFalse(r_conflict.ok)
        self.assertTrue(any("intentional_tradeoff:DENSE-TABLE" in e for e in r_conflict.errors))

        # With explicit override reason, it passes
        overridden = conflicting.model_copy(
            update={"tradeoff_override_reason": "当前行内两行文字已发生物理重叠，超出紧凑底线"}
        )
        self.assertTrue(lint_finding(overridden, contract=contract).ok)

    def test_visual_probes_dom_free(self) -> None:
        """Verify Pillow frame diff, WCAG contrast, and crop/callout probes without any browser."""
        with tempfile.TemporaryDirectory() as td:
            tmp_path = Path(td)
            img1 = tmp_path / "before.png"
            img2 = tmp_path / "after_same.png"
            img3 = tmp_path / "after_changed.png"

            im = Image.new("RGB", (400, 200), (255, 255, 255))
            draw = ImageDraw.Draw(im)
            # Low-contrast light gray bar (#cccccc on #ffffff)
            draw.rectangle((20, 20, 180, 70), fill=(204, 204, 204))
            # High-contrast black bar (#111111 on #ffffff)
            draw.rectangle((220, 20, 380, 70), fill=(17, 17, 17))
            im.save(img1)
            im.save(img2)

            im_changed = im.copy()
            ImageDraw.Draw(im_changed).rectangle((50, 100, 300, 170), fill=(37, 99, 235))
            im_changed.save(img3)

            frozen = compute_frame_diff(img1, img2)
            self.assertTrue(frozen["likely_frozen"])
            self.assertEqual(frozen["changed_pixels"], 0)

            diff_out = tmp_path / "diff.png"
            changed = compute_frame_diff(img1, img3, out_diff_path=diff_out)
            self.assertFalse(changed["likely_frozen"])
            self.assertGreater(changed["changed_percent"], 10.0)
            self.assertTrue(diff_out.exists())

            low_c = measure_region_contrast(img1, (10, 10, 180, 70))
            high_c = measure_region_contrast(img1, (210, 10, 180, 70))
            self.assertEqual(low_c["verdict"], "FAIL_LOW_CONTRAST")
            self.assertLess(low_c["contrast_ratio"], 2.0)
            self.assertTrue(high_c["passes_wcag_aaa"])
            self.assertGreater(high_c["contrast_ratio"], 15.0)

            crop_out = tmp_path / "crop.png"
            hl_out = tmp_path / "hl.png"
            res = crop_and_annotate(
                img1, (20, 20, 100, 50), crop_out, scale=2, highlight_full_out=hl_out, label="UX-001"
            )
            self.assertTrue(Path(res["crop_image"]).exists())
            self.assertTrue(Path(res["highlight_image"]).exists())
            with Image.open(crop_out) as cropped_im:
                self.assertEqual(cropped_im.size, (200, 100))

    def test_cli_end_to_end_with_playwright_and_computer_use_step(self) -> None:
        """End-to-end CLI test against demo/flawed_saas.html + Computer Use step + Linter + Report."""
        with tempfile.TemporaryDirectory() as td:
            tmp_path = Path(td)
            runner = CliRunner()
            sessions_dir = str(tmp_path / "sessions")
            target_url = DEMO_HTML.as_uri()

            # 1. Init session
            r_init = runner.invoke(
                main,
                [
                    "--sessions-dir",
                    sessions_dir,
                    "session",
                    "init",
                    "--target",
                    target_url,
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
                ],
            )
            self.assertEqual(r_init.exit_code, 0, r_init.output)
            init_data = json.loads(r_init.output)
            sid = init_data["session_id"]

            # 2. Run Playwright web probe with torture suite
            r_probe = runner.invoke(
                main,
                [
                    "--sessions-dir",
                    sessions_dir,
                    "web",
                    "probe",
                    sid,
                    "--viewports",
                    "desktop,mobile",
                    "--torture",
                    "--wait-ms",
                    "100",
                ],
            )
            self.assertEqual(r_probe.exit_code, 0, r_probe.output)
            probe_data = json.loads(r_probe.output)

            mobile_tel = probe_data["viewports"]["mobile"]["telemetry"]
            desktop_tel = probe_data["viewports"]["desktop"]["telemetry"]
            desktop_torture = probe_data["viewports"]["desktop"]["torture"]

            self.assertGreater(mobile_tel["horizontal_overflow_px"], 0)
            self.assertGreater(mobile_tel["undersized_tap_targets_count"], 0)
            self.assertGreater(len(desktop_tel["low_contrast_suspects"]), 0)
            self.assertGreater(len(desktop_tel["vague_cta_labels"]), 0)
            self.assertGreater(len(desktop_tel["unlabeled_inputs"]), 0)
            self.assertGreater(len(desktop_tel["clipped_texts_without_tooltip"]), 0)
            self.assertGreaterEqual(desktop_tel["above_fold_filled_buttons"], 3)
            self.assertGreater(desktop_torture["keyboard_focus_audit"]["missing_visible_focus_ring_count"], 0)
            self.assertTrue(desktop_torture["submit_feedback_torture"]["visual_diff_150ms"]["likely_frozen"])

            # 3. Record a Computer Use style step reusing captured frames
            before_img = desktop_torture["submit_feedback_torture"]["before_screenshot"]
            after_img = desktop_torture["submit_feedback_torture"]["after_150ms_screenshot"]
            r_step = runner.invoke(
                main,
                [
                    "--sessions-dir",
                    sessions_dir,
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
                    before_img,
                    "--after",
                    after_img,
                ],
            )
            self.assertEqual(r_step.exit_code, 0, r_step.output)
            step_data = json.loads(r_step.output)
            self.assertTrue(step_data["expectation_gap"])
            self.assertTrue(step_data["visual_diff_metrics"]["likely_frozen"])

            # 4. Low-quality platitude finding -> MUST be rejected (exit code 2)
            bad_payload = json.dumps(
                {
                    "severity": "P2_CRAFT",
                    "category": "visual_craft",
                    "taste_principle": "美观",
                    "evidence": {},
                    "what": "整体来看比较简洁美观，建议进一步优化用户体验",
                    "why": {"user_impact": "不好", "product_impact": "不好"},
                    "recommendation": {"quick_win": "优化一下", "ideal_fix": "优化一下"},
                    "verification_hint": "看看",
                },
                ensure_ascii=False,
            )
            r_bad = runner.invoke(
                main, ["--sessions-dir", sessions_dir, "finding", "add", sid, "--json", bad_payload]
            )
            self.assertEqual(r_bad.exit_code, 2)
            self.assertFalse(json.loads(r_bad.output)["accepted"])

            # 5. Sharp evidence-backed finding -> MUST pass
            good_payload = _make_valid_finding(id="").model_dump_json()
            r_good = runner.invoke(
                main, ["--sessions-dir", sessions_dir, "finding", "add", sid, "--json", good_payload]
            )
            self.assertEqual(r_good.exit_code, 0, r_good.output)
            self.assertTrue(json.loads(r_good.output)["accepted"])

            # 6. Lint session & render dual-view reports
            r_lint = runner.invoke(main, ["--sessions-dir", sessions_dir, "finding", "lint", sid])
            self.assertEqual(r_lint.exit_code, 0, r_lint.output)

            r_rep = runner.invoke(main, ["--sessions-dir", sessions_dir, "report", "render", sid])
            self.assertEqual(r_rep.exit_code, 0, r_rep.output)
            rep_info = json.loads(r_rep.output)
            md_path = Path(rep_info["files"]["markdown"])
            json_path = Path(rep_info["files"]["json"])
            self.assertTrue(md_path.exists() and json_path.exists())
            md_text = md_path.read_text(encoding="utf-8")
            self.assertIn("Stage 0 语境契约", md_text)
            self.assertIn("UX-001", md_text)
            self.assertIn("Quick Win", md_text)

    def test_setup_command_installs_skill_into_agent_dirs(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            fake_home = Path(td)
            (fake_home / ".codex").mkdir()
            runner = CliRunner()
            res = runner.invoke(
                main,
                ["setup", "--agent", "auto", "--no-browser", "--home-dir", str(fake_home)],
            )
            self.assertEqual(res.exit_code, 0, res.output)
            data = json.loads(res.output)
            targets = data["skill"]["installed_targets"]
            self.assertIn("agents", targets)
            self.assertIn("codex", targets)
            self.assertNotIn("claude", targets)
            self.assertTrue((fake_home / ".agents" / "skills" / "ux-critic" / "SKILL.md").exists())
            self.assertTrue(
                (fake_home / ".codex" / "skills" / "ux-critic" / "references" / "computer_use_protocol.md").exists()
            )


if __name__ == "__main__":
    unittest.main()
