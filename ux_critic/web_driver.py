"""Playwright Web Probe & Adversarial Torture Driver for ux-critic."""

from __future__ import annotations

import time
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from .visual_probes import compute_frame_diff

VIEWPORT_PRESETS: dict[str, dict[str, int]] = {
    "desktop": {"width": 1440, "height": 900},
    "mobile": {"width": 375, "height": 812},
    "tablet": {"width": 768, "height": 1024},
}

DOM_TELEMETRY_JS = r"""
(targetVw) => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const expectedVw = targetVw || vw;
  const docEl = document.documentElement;
  const body = document.body;

  function isVisible(el) {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) {
      return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  }

  function selectorHint(el) {
    if (el.getAttribute('data-testid')) return `[data-testid="${el.getAttribute('data-testid')}"]`;
    if (el.id) return `#${el.id}`;
    const tag = el.tagName.toLowerCase();
    const cls = (typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
    return cls ? `${tag}.${cls}` : tag;
  }

  function parseRgba(str) {
    const m = str && str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return null;
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  }

  function effectiveBg(el) {
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const c = parseRgba(window.getComputedStyle(cur).backgroundColor);
      if (c && c.a > 0.15) return c;
      cur = cur.parentElement;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  }

  function luminance(c) {
    const vals = [c.r, c.g, c.b].map(v => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * vals[0] + 0.7152 * vals[1] + 0.0722 * vals[2];
  }

  function contrastRatio(c1, c2) {
    const l1 = luminance(c1);
    const l2 = luminance(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  const allEls = Array.from(document.querySelectorAll('*')).filter(isVisible);

  // Style sprawl metrics
  const fontSizes = new Set();
  const borderRadii = new Set();
  const textColors = new Set();
  const bgColors = new Set();
  const clippedTexts = [];
  const lowContrast = [];

  for (const el of allEls.slice(0, 800)) {
    const style = window.getComputedStyle(el);
    const txt = (el.innerText || '').trim();
    if (txt && el.children.length === 0) {
      fontSizes.add(style.fontSize);
      textColors.add(style.color);

      // Clipped text detection without tooltip
      const ovX = style.overflowX === 'hidden' || style.overflow === 'hidden';
      const ovY = style.overflowY === 'hidden' || style.overflow === 'hidden';
      if ((ovX && el.scrollWidth > el.clientWidth + 3) || (ovY && el.scrollHeight > el.clientHeight + 3)) {
        if (!el.getAttribute('title') && !el.getAttribute('aria-label')) {
          clippedTexts.push({
            selector: selectorHint(el),
            text: txt.slice(0, 60),
            clientW: el.clientWidth,
            scrollW: el.scrollWidth,
            clientH: el.clientHeight,
            scrollH: el.scrollHeight,
          });
        }
      }

      // WCAG contrast check on leaf text nodes
      const fg = parseRgba(style.color);
      const bg = effectiveBg(el);
      if (fg && bg && fg.a > 0.1) {
        const ratio = contrastRatio(fg, bg);
        const fs = parseFloat(style.fontSize) || 14;
        const isLarge = fs >= 18.66 || (fs >= 14 && parseInt(style.fontWeight, 10) >= 700);
        const threshold = isLarge ? 3.0 : 4.5;
        if (ratio < threshold && lowContrast.length < 15) {
          lowContrast.push({
            selector: selectorHint(el),
            text: txt.slice(0, 50),
            ratio: Math.round(ratio * 100) / 100,
            threshold,
            fontSize: style.fontSize,
            color: style.color,
            bgColor: `rgb(${bg.r}, ${bg.g}, ${bg.b})`,
          });
        }
      }
    }
    if (style.borderRadius && style.borderRadius !== '0px') {
      borderRadii.add(style.borderRadius);
    }
    const bgc = parseRgba(style.backgroundColor);
    if (bgc && bgc.a > 0.05) {
      bgColors.add(`rgb(${bgc.r},${bgc.g},${bgc.b})`);
    }
  }

  // Interactive elements & Set-of-Mark targets
  const interactiveSelector = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [tabindex]:not([tabindex="-1"])';
  const interactives = Array.from(document.querySelectorAll(interactiveSelector)).filter(isVisible);

  const vaguePattern = /^(ok|submit|confirm|click here|learn more|more|go|next|确定|提交|确认|点击这里|了解更多|更多)$/i;
  const somElements = [];
  const undersizedTapTargets = [];
  const vagueCtas = [];
  let aboveFoldPrimaryButtons = 0;

  interactives.forEach((el, i) => {
    const r = el.getBoundingClientRect();
    const label = (
      el.innerText ||
      el.getAttribute('aria-label') ||
      el.getAttribute('placeholder') ||
      el.getAttribute('value') ||
      ''
    ).trim().replace(/\s+/g, ' ');
    const inFold = r.top < vh && r.bottom > 0 && r.left < vw && r.right > 0;
    const tag = el.tagName.toLowerCase();

    if (inFold && somElements.length < 35) {
      somElements.push({
        mark: somElements.length + 1,
        tag,
        role: el.getAttribute('role') || tag,
        label: label.slice(0, 60),
        selector: selectorHint(el),
        rect: {
          x: Math.round(r.left),
          y: Math.round(r.top),
          w: Math.round(r.width),
          h: Math.round(r.height),
        },
        disabled: Boolean(el.disabled || el.getAttribute('aria-disabled') === 'true'),
      });
    }

    if (r.width < 44 || r.height < 44) {
      if (undersizedTapTargets.length < 20) {
        undersizedTapTargets.push({
          selector: selectorHint(el),
          tag,
          label: label.slice(0, 40),
          width: Math.round(r.width),
          height: Math.round(r.height),
          in_above_the_fold: inFold,
        });
      }
    }

    if (label && vaguePattern.test(label)) {
      vagueCtas.push({ selector: selectorHint(el), tag, label });
    }

    if (inFold && (tag === 'button' || el.getAttribute('role') === 'button')) {
      const style = window.getComputedStyle(el);
      const bgc = parseRgba(style.backgroundColor);
      if (bgc && bgc.a > 0.5 && !(bgc.r > 240 && bgc.g > 240 && bgc.b > 240)) {
        aboveFoldPrimaryButtons += 1;
      }
    }
  });

  // Form hygiene
  const inputs = Array.from(document.querySelectorAll('input:not([type="hidden"]), textarea, select')).filter(isVisible);
  const unlabeledInputs = [];
  for (const inp of inputs) {
    const id = inp.id;
    const hasForLabel = id ? Boolean(document.querySelector(`label[for="${CSS.escape(id)}"]`)) : false;
    const wrappedLabel = Boolean(inp.closest('label'));
    const hasAria = Boolean(inp.getAttribute('aria-label') || inp.getAttribute('aria-labelledby'));
    if (!hasForLabel && !wrappedLabel && !hasAria) {
      unlabeledInputs.push({
        selector: selectorHint(inp),
        type: inp.getAttribute('type') || inp.tagName.toLowerCase(),
        placeholder: inp.getAttribute('placeholder') || '',
      });
    }
  }

  // Headings above the fold
  const headings = Array.from(document.querySelectorAll('h1, h2, h3'))
    .filter(isVisible)
    .slice(0, 10)
    .map(h => {
      const r = h.getBoundingClientRect();
      return {
        tag: h.tagName.toLowerCase(),
        text: (h.innerText || '').trim().slice(0, 90),
        in_fold: r.top < vh,
        fontSize: window.getComputedStyle(h).fontSize,
      };
    });

  return {
    title: document.title,
    url: window.location.href,
    viewport: { width: vw, height: vh, target_width: expectedVw },
    horizontal_overflow_px: Math.max(0, Math.max(docEl.scrollWidth || 0, body ? body.scrollWidth : 0, vw) - expectedVw),
    page_height_px: Math.max(docEl.scrollHeight || 0, body ? body.scrollHeight : 0),
    headings,
    above_fold_filled_buttons: aboveFoldPrimaryButtons,
    interactive_count: interactives.length,
    som_elements: somElements,
    undersized_tap_targets_count: undersizedTapTargets.length,
    undersized_tap_targets: undersizedTapTargets,
    vague_cta_labels: vagueCtas,
    unlabeled_inputs: unlabeledInputs,
    clipped_texts_without_tooltip: clippedTexts.slice(0, 15),
    low_contrast_suspects: lowContrast,
    style_sprawl: {
      unique_font_sizes: fontSizes.size,
      font_sizes_sample: Array.from(fontSizes).slice(0, 12),
      unique_border_radii: borderRadii.size,
      border_radii_sample: Array.from(borderRadii).slice(0, 10),
      unique_text_colors: textColors.size,
      unique_bg_colors: bgColors.size,
    },
  };
}
"""


def _draw_som_overlay(clean_image_path: Path, som_elements: list[dict[str, Any]], out_path: Path) -> str:
    """Render clean Set-of-Mark numbered bounding boxes onto a copy of the screenshot."""
    img = Image.open(clean_image_path).convert("RGB")
    draw = ImageDraw.Draw(img)
    for item in som_elements:
        r = item["rect"]
        x1, y1 = max(0, r["x"]), max(0, r["y"])
        x2, y2 = min(img.width - 1, r["x"] + r["w"]), min(img.height - 1, r["y"] + r["h"])
        if x2 <= x1 or y2 <= y1:
            continue
        draw.rectangle((x1, y1, x2, y2), outline=(239, 68, 68), width=2)
        tag_text = str(item["mark"])
        badge_w = max(18, len(tag_text) * 8 + 8)
        bx1 = x1
        by1 = max(0, y1 - 16)
        draw.rectangle((bx1, by1, min(img.width, bx1 + badge_w), by1 + 16), fill=(239, 68, 68))
        draw.text((bx1 + 4, by1 + 2), tag_text, fill=(255, 255, 255))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path)
    return str(out_path)


def _run_torture_suite(page, frames_dir: Path, prefix: str) -> dict[str, Any]:
    """Run non-destructive in-browser adversarial edge-case checks on a page."""
    results: dict[str, Any] = {}

    # 1. Keyboard focus ring audit (Tab through up to 8 elements)
    focus_checks: list[dict[str, Any]] = []
    invisible_focus_count = 0
    for step_idx in range(8):
        page.keyboard.press("Tab")
        info = page.evaluate(
            """() => {
              const el = document.activeElement;
              if (!el || el === document.body) return null;
              const s = window.getComputedStyle(el);
              const outlineWidth = parseFloat(s.outlineWidth) || 0;
              const hasOutline = s.outlineStyle !== 'none' && outlineWidth > 0;
              const hasShadow = s.boxShadow && s.boxShadow !== 'none';
              return {
                tag: el.tagName.toLowerCase(),
                text: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '').trim().slice(0, 40),
                outlineStyle: s.outlineStyle,
                outlineWidth: s.outlineWidth,
                hasVisibleFocusRing: hasOutline || hasShadow
              };
            }"""
        )
        if info:
            if not info["hasVisibleFocusRing"]:
                invisible_focus_count += 1
            focus_checks.append({"tab_step": step_idx + 1, **info})

    results["keyboard_focus_audit"] = {
        "tabbed_elements": len(focus_checks),
        "missing_visible_focus_ring_count": invisible_focus_count,
        "samples": focus_checks[:8],
    }

    # 2. Long text injection torture on first visible text input (if any)
    stress_string = "SuperLongProjectNameWithoutSpaces_测试超长无空格标题会不会撑破卡片布局_🚀🔥_1234567890"
    long_text_result: dict[str, Any] = {"tested": False}
    text_input = page.locator("input[type='text'], input:not([type]), textarea").first
    if text_input.count() > 0 and text_input.is_visible():
        before_ov = page.evaluate("() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)")
        try:
            text_input.fill(stress_string)
            page.wait_for_timeout(150)
            after_ov = page.evaluate("() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)")
            shot_path = frames_dir / f"{prefix}_torture_long_text.png"
            page.screenshot(path=str(shot_path))
            long_text_result = {
                "tested": True,
                "injected_chars": len(stress_string),
                "overflow_before_px": before_ov,
                "overflow_after_px": after_ov,
                "triggered_new_overflow": after_ov > before_ov,
                "screenshot": str(shot_path),
            }
        except Exception as exc:
            long_text_result = {"tested": False, "error": str(exc)}
    results["long_text_torture"] = long_text_result

    # 3. Double-click / 150ms feedback probe on primary submit button (if any)
    submit_result: dict[str, Any] = {"tested": False}
    submit_btn = page.locator("button[type='submit'], form button:not([type='button']), [data-ux-primary]").first
    if submit_btn.count() > 0 and submit_btn.is_visible():
        try:
            before_shot = frames_dir / f"{prefix}_submit_before.png"
            after_150_shot = frames_dir / f"{prefix}_submit_after_150ms.png"
            diff_shot = frames_dir / f"{prefix}_submit_diff.png"
            page.screenshot(path=str(before_shot))

            # Track any outgoing fetch/XHR initiated during double click
            reqs: list[str] = []
            on_req = lambda req: reqs.append(f"{req.method} {req.url}") if req.method != "GET" else None
            page.on("request", on_req)

            t0 = time.perf_counter()
            submit_btn.click()
            page.wait_for_timeout(150)
            elapsed_ms = round((time.perf_counter() - t0) * 1000)
            page.screenshot(path=str(after_150_shot))

            disabled_after_click = submit_btn.is_disabled()
            # Attempt a rapid second click if still enabled
            second_click_allowed = False
            if not disabled_after_click:
                second_click_allowed = True
                try:
                    submit_btn.click(timeout=800)
                except Exception:
                    pass
            page.wait_for_timeout(200)
            page.remove_listener("request", on_req)

            diff_metrics = compute_frame_diff(before_shot, after_150_shot, out_diff_path=diff_shot)
            submit_result = {
                "tested": True,
                "elapsed_ms_captured": elapsed_ms,
                "disabled_within_150ms": disabled_after_click,
                "second_rapid_click_allowed": second_click_allowed,
                "non_get_requests_fired": len(reqs),
                "non_get_requests": reqs[:5],
                "visual_diff_150ms": diff_metrics,
                "before_screenshot": str(before_shot),
                "after_150ms_screenshot": str(after_150_shot),
            }
        except Exception as exc:
            submit_result = {"tested": False, "error": str(exc)}
    results["submit_feedback_torture"] = submit_result

    return results


def run_web_probe(
    url: str,
    frames_dir: str | Path,
    viewports: list[str] | None = None,
    run_torture: bool = True,
    wait_ms: int = 500,
) -> dict[str, Any]:
    """Launch headless Chromium via Playwright to capture screenshots, DOM telemetry, and torture results."""
    frames_path = Path(frames_dir)
    frames_path.mkdir(parents=True, exist_ok=True)
    vp_names = viewports or ["desktop", "mobile"]

    probe_summary: dict[str, Any] = {
        "url": url,
        "viewports": {},
        "auto_red_flags": [],
    }

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        try:
            for vp_name in vp_names:
                size = VIEWPORT_PRESETS.get(vp_name)
                if not size:
                    # Support custom WxH format like 1280x800
                    if "x" in vp_name.lower():
                        w_s, h_s = vp_name.lower().split("x", 1)
                        size = {"width": int(w_s), "height": int(h_s)}
                    else:
                        raise ValueError(f"Unknown viewport preset '{vp_name}'. Use desktop, mobile, tablet, or WxH.")

                context = browser.new_context(
                    viewport=size,
                    is_mobile=(vp_name == "mobile" or size["width"] <= 430),
                    has_touch=(vp_name == "mobile" or size["width"] <= 430),
                )
                page = context.new_page()
                console_errors: list[str] = []
                page_errors: list[str] = []
                failed_requests: list[dict[str, Any]] = []

                page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
                page.on("pageerror", lambda err: page_errors.append(str(err)))
                page.on(
                    "response",
                    lambda resp: failed_requests.append({"status": resp.status, "url": resp.url})
                    if resp.status >= 400
                    else None,
                )

                t_start = time.perf_counter()
                page.goto(url, wait_until="networkidle", timeout=30000)
                if wait_ms > 0:
                    page.wait_for_timeout(wait_ms)
                load_ms = round((time.perf_counter() - t_start) * 1000)

                clean_path = frames_path / f"{vp_name}_clean.png"
                full_path = frames_path / f"{vp_name}_full.png"
                som_path = frames_path / f"{vp_name}_som.png"

                page.screenshot(path=str(clean_path), full_page=False)
                page.screenshot(path=str(full_path), full_page=True)

                telemetry = page.evaluate(DOM_TELEMETRY_JS, size["width"])
                _draw_som_overlay(clean_path, telemetry.get("som_elements", []), som_path)

                vp_record: dict[str, Any] = {
                    "viewport": size,
                    "load_ms": load_ms,
                    "screenshots": {
                        "clean": str(clean_path),
                        "full": str(full_path),
                        "som_annotated": str(som_path),
                    },
                    "telemetry": telemetry,
                    "runtime_errors": {
                        "console_errors": console_errors[:15],
                        "page_errors": page_errors[:15],
                        "failed_requests": failed_requests[:15],
                    },
                }

                # Synthesize deterministic red-flag alerts for the Critic Agent
                flags = probe_summary["auto_red_flags"]
                if telemetry["horizontal_overflow_px"] > 0:
                    flags.append(
                        f"[{vp_name}] 检测到水平溢出 {telemetry['horizontal_overflow_px']}px（出现横向滚动条）"
                    )
                if vp_name == "mobile" and telemetry["undersized_tap_targets_count"] > 0:
                    flags.append(
                        f"[mobile] 检测到 {telemetry['undersized_tap_targets_count']} 个交互元素小于 44x44px 拇指热区标准"
                    )
                if telemetry["low_contrast_suspects"]:
                    flags.append(
                        f"[{vp_name}] 检测到 {len(telemetry['low_contrast_suspects'])} 处疑似 WCAG 对比度不达标文本"
                    )
                if telemetry["clipped_texts_without_tooltip"]:
                    flags.append(
                        f"[{vp_name}] 检测到 {len(telemetry['clipped_texts_without_tooltip'])} 处文字被裁切且无 title/tooltip 提示"
                    )
                if telemetry["vague_cta_labels"]:
                    flags.append(
                        f"[{vp_name}] 检测到泛化按钮文案: {[x['label'] for x in telemetry['vague_cta_labels']]}"
                    )
                if telemetry["unlabeled_inputs"]:
                    flags.append(
                        f"[{vp_name}] 检测到 {len(telemetry['unlabeled_inputs'])} 个表单输入框缺少显式 label / aria-label"
                    )
                if telemetry["above_fold_filled_buttons"] >= 3:
                    flags.append(
                        f"[{vp_name}] 首屏同时出现 {telemetry['above_fold_filled_buttons']} 个高饱和实心按钮，疑似主 CTA 视觉竞争"
                    )
                sprawl = telemetry["style_sprawl"]
                if sprawl["unique_border_radii"] >= 6:
                    flags.append(
                        f"[{vp_name}] 页面混用了 {sprawl['unique_border_radii']} 种不同 border-radius，疑似视觉规范不统一"
                    )
                if console_errors or page_errors or failed_requests:
                    flags.append(
                        f"[{vp_name}] 运行时异常: {len(console_errors)} console errors, {len(page_errors)} page errors, {len(failed_requests)} HTTP>=400"
                    )

                if run_torture and vp_name == vp_names[0]:
                    torture = _run_torture_suite(page, frames_path, vp_name)
                    vp_record["torture"] = torture
                    kb = torture.get("keyboard_focus_audit", {})
                    if kb.get("missing_visible_focus_ring_count", 0) > 0:
                        flags.append(
                            f"[{vp_name}][torture] 键盘 Tab 焦点测试中有 {kb['missing_visible_focus_ring_count']}/{kb['tabbed_elements']} 个元素缺少可见焦点环"
                        )
                    sub = torture.get("submit_feedback_torture", {})
                    if sub.get("tested"):
                        if sub.get("visual_diff_150ms", {}).get("likely_frozen"):
                            flags.append(
                                f"[{vp_name}][torture] 点击提交按钮后 150ms 内视觉变化 <0.15%（疑似点击假死无即时反馈）"
                            )
                        if sub.get("second_rapid_click_allowed") and sub.get("non_get_requests_fired", 0) >= 2:
                            flags.append(
                                f"[{vp_name}][torture] 快速双击提交按钮未被禁用且触发了 {sub['non_get_requests_fired']} 次非 GET 请求（重复提交隐患）"
                            )

                probe_summary["viewports"][vp_name] = vp_record
                context.close()
        finally:
            browser.close()

    return probe_summary
