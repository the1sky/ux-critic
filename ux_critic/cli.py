"""Click CLI entry point for ux-critic."""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from typing import Any

import click

from .ledger import SessionLedger
from .linter import lint_finding, lint_session
from .models import (
    ContextAxes,
    Finding,
    PlatformType,
    ProductContext,
    StepRecord,
)
from .playbooks import build_playbook
from .reporter import build_report_json, render_report_markdown, write_reports
from .setup_cmd import install_playwright_chromium, install_skill_files
from .taste_kernel import build_active_taste_lens, load_taste_contract, merge_contract_into_context
from .visual_probes import compute_frame_diff, crop_and_annotate, measure_region_contrast
from .web_driver import run_web_probe


def _emit(data: Any) -> None:
    click.echo(json.dumps(data, ensure_ascii=False, indent=2))


def _get_ledger(sessions_dir: str | None) -> SessionLedger:
    env_dir = os.environ.get("UX_CRITIC_SESSIONS_DIR")
    return SessionLedger(sessions_dir or env_dir)


def _parse_box(box_str: str) -> tuple[int, int, int, int]:
    parts = [p.strip() for p in box_str.split(",")]
    if len(parts) != 4:
        raise click.BadParameter("Box must be 'x,y,w,h' (four comma-separated integers).")
    try:
        x, y, w, h = (int(p) for p in parts)
    except ValueError as exc:
        raise click.BadParameter("Box coordinates must be integers.") from exc
    if w <= 0 or h <= 0:
        raise click.BadParameter("Box width and height must be positive.")
    return (x, y, w, h)


@click.group()
@click.option(
    "--sessions-dir",
    default=None,
    help="Directory to store audit sessions (default: ./.ux-critic-sessions or $UX_CRITIC_SESSIONS_DIR).",
)
@click.pass_context
def main(ctx: click.Context, sessions_dir: str | None) -> None:
    """ux-critic: High-taste, context-aware UX audit engine for AI agents."""
    ctx.ensure_object(dict)
    ctx.obj["sessions_dir"] = sessions_dir


# ---------------------------------------------------------------------------
# session group
# ---------------------------------------------------------------------------
@main.group()
def session() -> None:
    """Manage UX audit sessions and Stage 0 product context calibration."""


@session.command("init")
@click.option("--target", required=True, help="URL, desktop app name, or product target being audited.")
@click.option(
    "--platform",
    type=click.Choice([p.value for p in PlatformType], case_sensitive=False),
    default="web",
    show_default=True,
)
@click.option("--summary", default="", help="One-line description of what this product does.")
@click.option("--target-user", default="", help="Primary target user persona.")
@click.option("--axis-expertise", type=click.IntRange(1, 5), default=None, help="1=novice .. 5=power user")
@click.option("--axis-frequency", type=click.IntRange(1, 5), default=None, help="1=rare/one-off .. 5=daily high-freq")
@click.option("--axis-risk", type=click.IntRange(1, 5), default=None, help="1=reversible .. 5=high-stakes irreversible")
@click.option("--axis-intent", type=click.IntRange(1, 5), default=None, help="1=pure efficiency .. 5=brand/conversion")
@click.option("--axis-mobility", type=click.IntRange(1, 5), default=None, help="1=desktop focused .. 5=mobile on-the-go")
@click.option("--assumption", "assumptions", multiple=True, help="Explicit positioning assumption (repeatable).")
@click.option("--config", "config_path", default=None, help="Path to Layer 3 .ux-critic.toml / .json contract.")
@click.pass_context
def session_init(
    ctx: click.Context,
    target: str,
    platform: str,
    summary: str,
    target_user: str,
    axis_expertise: int | None,
    axis_frequency: int | None,
    axis_risk: int | None,
    axis_intent: int | None,
    axis_mobility: int | None,
    assumptions: tuple[str, ...],
    config_path: str | None,
) -> None:
    """Initialize a new UX audit session and compute the calibrated Taste Lens + Playbook."""
    ledger = _get_ledger(ctx.obj["sessions_dir"])
    contract = load_taste_contract(config_path=config_path)

    explicit_axes_passed = any(
        v is not None for v in (axis_expertise, axis_frequency, axis_risk, axis_intent, axis_mobility)
    )
    axes = ContextAxes(
        user_expertise=axis_expertise or 2,
        usage_frequency=axis_frequency or 3,
        action_risk=axis_risk or 2,
        primary_intent=axis_intent or 2,
        mobility_context=axis_mobility or 3,
    )
    mode = "explicit" if (explicit_axes_passed or summary or target_user) else "uncalibrated"

    context = ProductContext(
        target=target,
        platform=PlatformType(platform.lower()),
        summary=summary,
        target_user=target_user,
        calibration_mode=mode,
        axes=axes,
        assumptions=list(assumptions),
    )
    context = merge_contract_into_context(context, contract)

    audit_session = ledger.create(context=context, contract=contract)
    lens = build_active_taste_lens(audit_session.context, audit_session.contract)
    playbook = build_playbook(audit_session.context)

    _emit(
        {
            "session_id": audit_session.session_id,
            "session_dir": str(ledger.session_dir(audit_session.session_id)),
            "context": audit_session.context.model_dump(),
            "active_taste_lens": lens,
            "playbook": playbook,
        }
    )


@session.command("calibrate")
@click.argument("session_id")
@click.option("--summary", default=None, help="Updated product positioning summary.")
@click.option("--target-user", default=None, help="Updated target user description.")
@click.option("--mode", type=click.Choice(["explicit", "inferred"]), default="inferred", show_default=True)
@click.option("--axis-expertise", type=click.IntRange(1, 5), default=None)
@click.option("--axis-frequency", type=click.IntRange(1, 5), default=None)
@click.option("--axis-risk", type=click.IntRange(1, 5), default=None)
@click.option("--axis-intent", type=click.IntRange(1, 5), default=None)
@click.option("--axis-mobility", type=click.IntRange(1, 5), default=None)
@click.option("--assumption", "assumptions", multiple=True, help="Add positioning assumption (repeatable).")
@click.pass_context
def session_calibrate(
    ctx: click.Context,
    session_id: str,
    summary: str | None,
    target_user: str | None,
    mode: str,
    axis_expertise: int | None,
    axis_frequency: int | None,
    axis_risk: int | None,
    axis_intent: int | None,
    axis_mobility: int | None,
    assumptions: tuple[str, ...],
) -> None:
    """Calibrate Stage 0 5-axis product context after inspecting the target."""
    ledger = _get_ledger(ctx.obj["sessions_dir"])
    s = ledger.load(session_id)
    if summary is not None:
        s.context.summary = summary
    if target_user is not None:
        s.context.target_user = target_user
    s.context.calibration_mode = mode  # type: ignore[assignment]
    if axis_expertise is not None:
        s.context.axes.user_expertise = axis_expertise
    if axis_frequency is not None:
        s.context.axes.usage_frequency = axis_frequency
    if axis_risk is not None:
        s.context.axes.action_risk = axis_risk
    if axis_intent is not None:
        s.context.axes.primary_intent = axis_intent
    if axis_mobility is not None:
        s.context.axes.mobility_context = axis_mobility
    if assumptions:
        s.context.assumptions.extend(assumptions)

    ledger.save(s)
    _emit(
        {
            "session_id": s.session_id,
            "context": s.context.model_dump(),
            "active_taste_lens": build_active_taste_lens(s.context, s.contract),
            "playbook": build_playbook(s.context),
        }
    )


@session.command("show")
@click.argument("session_id")
@click.pass_context
def session_show(ctx: click.Context, session_id: str) -> None:
    """Inspect current session state, lens, steps, and findings."""
    ledger = _get_ledger(ctx.obj["sessions_dir"])
    s = ledger.load(session_id)
    _emit(
        {
            "session": s.model_dump(),
            "active_taste_lens": build_active_taste_lens(s.context, s.contract),
        }
    )


@session.command("list")
@click.pass_context
def session_list(ctx: click.Context) -> None:
    """List recorded UX audit sessions."""
    ledger = _get_ledger(ctx.obj["sessions_dir"])
    _emit({"sessions": ledger.list_sessions()})


# ---------------------------------------------------------------------------
# playbook command
# ---------------------------------------------------------------------------
@main.command("playbook")
@click.argument("platform", type=click.Choice([p.value for p in PlatformType], case_sensitive=False))
@click.option("--session", "session_id", default=None, help="Optional session ID to apply its 5-axis calibration.")
@click.pass_context
def playbook_cmd(ctx: click.Context, platform: str, session_id: str | None) -> None:
    """Get the adversarial torture playbook for a platform (web, desktop, mobile, ai_native)."""
    if session_id:
        ledger = _get_ledger(ctx.obj["sessions_dir"])
        s = ledger.load(session_id)
        context = s.context.model_copy(update={"platform": PlatformType(platform.lower())})
    else:
        context = ProductContext(target="generic", platform=PlatformType(platform.lower()))
    _emit({"platform": context.platform.value, "playbook": build_playbook(context)})


# ---------------------------------------------------------------------------
# web group (Playwright Driver)
# ---------------------------------------------------------------------------
@main.group()
def web() -> None:
    """Automated Playwright Web probing and adversarial torture checks."""


@web.command("probe")
@click.argument("session_id")
@click.option("--url", default=None, help="Target URL to probe (defaults to session target).")
@click.option("--viewports", default="desktop,mobile", show_default=True, help="Comma-separated viewports (desktop,mobile,tablet,WxH).")
@click.option("--torture/--no-torture", default=True, show_default=True, help="Run keyboard, long-text, and double-submit torture tests.")
@click.option("--wait-ms", default=500, show_default=True, type=int, help="Post-load settle wait in ms.")
@click.pass_context
def web_probe(
    ctx: click.Context,
    session_id: str,
    url: str | None,
    viewports: str,
    torture: bool,
    wait_ms: int,
) -> None:
    """Capture multi-viewport screenshots (clean/full/SoM), DOM craft telemetry, and run torture checks."""
    ledger = _get_ledger(ctx.obj["sessions_dir"])
    s = ledger.load(session_id)
    target_url = url or s.context.target
    vp_list = [v.strip() for v in viewports.split(",") if v.strip()]

    result = run_web_probe(
        url=target_url,
        frames_dir=ledger.frames_dir(session_id),
        viewports=vp_list,
        run_torture=torture,
        wait_ms=wait_ms,
    )
    ledger.append_web_probe(session_id, result)
    _emit(result)


# ---------------------------------------------------------------------------
# step group (Universal — ideal for Computer Use & manual walkthroughs)
# ---------------------------------------------------------------------------
@main.group()
def step() -> None:
    """Record interaction walkthrough steps (works with Computer Use or Playwright)."""


@step.command("record")
@click.argument("session_id")
@click.option("--action", required=True, help="What action the tester/agent took.")
@click.option("--expected", required=True, help="What a reasonable user expected to happen.")
@click.option("--actual", required=True, help="What actually happened.")
@click.option(
    "--driver",
    type=click.Choice(["computer_use", "playwright", "manual"]),
    default="computer_use",
    show_default=True,
)
@click.option("--viewport", default=None, help="Viewport or window size (e.g. 1440x900).")
@click.option("--elapsed-ms", type=int, default=None, help="Measured response latency in ms.")
@click.option("--before", "before_image", default=None, help="Screenshot taken immediately before the action.")
@click.option("--after", "after_image", default=None, help="Screenshot taken after the action (~150ms or settled).")
@click.option("--gap/--no-gap", "expectation_gap", default=False, help="Flag whether an expectation gap occurred.")
@click.option("--notes", default=None, help="Extra observations.")
@click.pass_context
def step_record(
    ctx: click.Context,
    session_id: str,
    action: str,
    expected: str,
    actual: str,
    driver: str,
    viewport: str | None,
    elapsed_ms: int | None,
    before_image: str | None,
    after_image: str | None,
    expectation_gap: bool,
    notes: str | None,
) -> None:
    """Record a walkthrough step and automatically run visual frame diff if before/after images are supplied."""
    ledger = _get_ledger(ctx.obj["sessions_dir"])
    s = ledger.load(session_id)
    step_id = ledger.next_step_id(s)

    diff_metrics: dict[str, Any] = {}
    diff_image: str | None = None
    if before_image and after_image:
        diff_out = ledger.frames_dir(session_id) / f"{step_id.lower()}_diff.png"
        diff_metrics = compute_frame_diff(before_image, after_image, out_diff_path=diff_out)
        diff_image = diff_metrics.get("diff_image")
        if diff_metrics.get("likely_frozen"):
            expectation_gap = True

    rec = StepRecord(
        step_id=step_id,
        driver=driver,  # type: ignore[arg-type]
        action=action,
        expected=expected,
        actual=actual,
        expectation_gap=expectation_gap,
        viewport=viewport,
        elapsed_ms=elapsed_ms,
        before_image=before_image,
        after_image=after_image,
        diff_image=diff_image,
        visual_diff_metrics=diff_metrics,
        notes=notes,
    )
    ledger.append_step(session_id, rec)
    _emit(rec.model_dump())


# ---------------------------------------------------------------------------
# visual group (DOM-free Pillow probes for ANY screenshot)
# ---------------------------------------------------------------------------
@main.group()
def visual() -> None:
    """DOM-free pixel probes for any screenshot (Desktop, Mobile, Web, Figma)."""


@visual.command("diff")
@click.argument("before_image")
@click.argument("after_image")
@click.option("--out", "out_diff", default=None, help="Optional output path for red-overlay visual diff image.")
@click.option("--threshold", default=18, show_default=True, type=int, help="Per-pixel luminance delta threshold (0-255).")
def visual_diff_cmd(before_image: str, after_image: str, out_diff: str | None, threshold: int) -> None:
    """Compare before/after screenshots to detect visual feedback vs frozen UI."""
    _emit(compute_frame_diff(before_image, after_image, out_diff_path=out_diff, pixel_threshold=threshold))


@visual.command("contrast")
@click.argument("image_path")
@click.option("--box", required=True, help="Region 'x,y,w,h' in pixels.")
def visual_contrast_cmd(image_path: str, box: str) -> None:
    """Measure WCAG 2.1 contrast ratio inside a screenshot region without needing DOM access."""
    _emit(measure_region_contrast(image_path, _parse_box(box)))


@visual.command("crop")
@click.argument("image_path")
@click.option("--box", required=True, help="Region 'x,y,w,h' in pixels.")
@click.option("--out", "out_path", required=True, help="Output path for cropped/zoomed detail image.")
@click.option("--scale", default=2, show_default=True, type=int, help="Integer upscale factor.")
@click.option("--highlight-out", default=None, help="Optional full screenshot path with red callout box.")
@click.option("--label", default=None, help="Optional label drawn above the highlight box.")
def visual_crop_cmd(
    image_path: str,
    box: str,
    out_path: str,
    scale: int,
    highlight_out: str | None,
    label: str | None,
) -> None:
    """Crop & zoom into a UI region for close inspection, plus optional full-frame callout."""
    _emit(
        crop_and_annotate(
            image_path=image_path,
            box=_parse_box(box),
            out_path=out_path,
            scale=scale,
            highlight_full_out=highlight_out,
            label=label,
        )
    )


# ---------------------------------------------------------------------------
# finding group (Enforces Critique Quality Linter!)
# ---------------------------------------------------------------------------
@main.group()
def finding() -> None:
    """Add and lint evidence-backed UX findings."""


@finding.command("add")
@click.argument("session_id")
@click.option("--file", "json_file", default=None, help="Path to JSON file containing Finding payload.")
@click.option("--json", "json_str", default=None, help="Inline JSON string containing Finding payload.")
@click.pass_context
def finding_add(ctx: click.Context, session_id: str, json_file: str | None, json_str: str | None) -> None:
    """Validate a Finding through the Critique Quality Linter and record it if it passes."""
    if not json_file and not json_str:
        raise click.UsageError("Provide either --file <path.json> or --json '<payload>'.")

    raw = Path(json_file).read_text(encoding="utf-8") if json_file else (json_str or "")
    payload = json.loads(raw)

    ledger = _get_ledger(ctx.obj["sessions_dir"])
    s = ledger.load(session_id)
    if not payload.get("id"):
        payload["id"] = ledger.next_finding_id(s)

    item = Finding.model_validate(payload)
    lint_res = lint_finding(
        item,
        contract=s.contract,
        session_calibrated=s.context.calibration_mode != "uncalibrated",
    )
    if not lint_res.ok:
        _emit(
            {
                "accepted": False,
                "finding_id": item.id,
                "lint": lint_res.to_dict(),
                "hint": "Rewrite this finding to satisfy all linter errors and re-run `ux-critic finding add`.",
            }
        )
        sys.exit(2)

    ledger.append_finding(session_id, item)
    _emit(
        {
            "accepted": True,
            "finding_id": item.id,
            "lint": lint_res.to_dict(),
            "total_findings": len(s.findings) + 1,
        }
    )


@finding.command("lint")
@click.argument("session_id")
@click.pass_context
def finding_lint(ctx: click.Context, session_id: str) -> None:
    """Lint all findings and session-level critique discipline."""
    ledger = _get_ledger(ctx.obj["sessions_dir"])
    s = ledger.load(session_id)
    res = lint_session(s)
    _emit({"session_id": session_id, **res.to_dict()})
    if not res.ok:
        sys.exit(2)


# ---------------------------------------------------------------------------
# report group
# ---------------------------------------------------------------------------
@main.group()
def report() -> None:
    """Render dual-view UX audit reports (JSON for Agents + Markdown for Humans)."""


@report.command("render")
@click.argument("session_id")
@click.option("--out-dir", default=None, help="Output directory (defaults to session directory).")
@click.option("--stdout-md", is_flag=True, help="Print Markdown report directly to stdout instead of JSON summary.")
@click.pass_context
def report_render(ctx: click.Context, session_id: str, out_dir: str | None, stdout_md: bool) -> None:
    """Generate report.md and report.json for the session."""
    ledger = _get_ledger(ctx.obj["sessions_dir"])
    s = ledger.load(session_id)
    target_dir = Path(out_dir) if out_dir else ledger.session_dir(session_id)
    paths = write_reports(s, target_dir)

    if stdout_md:
        click.echo(render_report_markdown(s))
        return

    summary = build_report_json(s)["summary"]
    _emit({"session_id": session_id, "files": paths, "summary": summary})


# ---------------------------------------------------------------------------
# setup command (one-command Skill + Chromium setup)
# ---------------------------------------------------------------------------
@main.command("setup")
@click.option(
    "--agent",
    type=click.Choice(["auto", "all", "agents", "codex", "claude", "cursor"], case_sensitive=False),
    default="auto",
    show_default=True,
    help="Target Agent skill directories to install ux-critic Skill into.",
)
@click.option(
    "--browser/--no-browser",
    "install_browser",
    default=True,
    show_default=True,
    help="Install Playwright Chromium binary for automated Web probing.",
)
@click.option("--home-dir", default=None, help="Override home directory for skill installation (useful for testing).")
@click.option("--dry-run", is_flag=True, help="Preview what would be installed without modifying files.")
def setup_cmd(agent: str, install_browser: bool, home_dir: str | None, dry_run: bool) -> None:
    """Install the ux-critic Agent Skill and optionally Playwright Chromium in one command."""
    skill_res = install_skill_files(
        agent=agent.lower(),
        home_dir=Path(home_dir) if home_dir else None,
        dry_run=dry_run,
    )
    browser_res: dict[str, Any]
    if install_browser:
        browser_res = install_playwright_chromium(dry_run=dry_run)
    else:
        browser_res = {"skipped": True}

    _emit({"skill": skill_res, "browser": browser_res})
    if install_browser and not dry_run and not browser_res.get("ok", False):
        sys.exit(1)


if __name__ == "__main__":
    main()
