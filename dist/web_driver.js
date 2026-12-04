/** Native Node Playwright Web Probe & Adversarial Torture Driver with system Chrome fallback. */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";
import { computeFrameDiff } from "./visual_probes.js";
const VIEWPORT_PRESETS = {
    desktop: { width: 1440, height: 900 },
    mobile: { width: 375, height: 812 },
    tablet: { width: 768, height: 1024 },
};
const SYSTEM_CHROME_PATHS = [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
];
async function launchBrowser() {
    try {
        return await chromium.launch({ headless: true });
    }
    catch (primaryErr) {
        // Fallback 1: Playwright channel "chrome"
        try {
            return await chromium.launch({ headless: true, channel: "chrome" });
        }
        catch {
            // Fallback 2: Known local system Chrome executable paths
            for (const exe of SYSTEM_CHROME_PATHS) {
                if (fs.existsSync(exe)) {
                    return await chromium.launch({ headless: true, executablePath: exe });
                }
            }
            throw primaryErr;
        }
    }
}
const DOM_TELEMETRY_SCRIPT = `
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
    if (el.getAttribute('data-testid')) return '[data-testid="' + el.getAttribute('data-testid') + '"]';
    if (el.id) return '#' + el.id;
    const tag = el.tagName.toLowerCase();
    const cls = (typeof el.className === 'string' ? el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
    return cls ? tag + '.' + cls : tag;
  }

  function parseRgba(str) {
    const m = str && str.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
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
            bgColor: 'rgb(' + bg.r + ', ' + bg.g + ', ' + bg.b + ')',
          });
        }
      }
    }
    if (style.borderRadius && style.borderRadius !== '0px') {
      borderRadii.add(style.borderRadius);
    }
    const bgc = parseRgba(style.backgroundColor);
    if (bgc && bgc.a > 0.05) {
      bgColors.add('rgb(' + bgc.r + ',' + bgc.g + ',' + bgc.b + ')');
    }
  }

  const interactiveSelector = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [tabindex]:not([tabindex="-1"])';
  const interactives = Array.from(document.querySelectorAll(interactiveSelector)).filter(isVisible);

  const vaguePattern = /^(ok|submit|confirm|click here|learn more|more|go|next|确定|提交|确认|点击这里|了解更多|更多)$/i;
  const somElements = [];
  const undersizedTapTargets = [];
  const vagueCtas = [];
  let aboveFoldPrimaryButtons = 0;

  interactives.forEach((el) => {
    const r = el.getBoundingClientRect();
    const label = (
      el.innerText ||
      el.getAttribute('aria-label') ||
      el.getAttribute('placeholder') ||
      el.getAttribute('value') ||
      ''
    ).trim().replace(/\\s+/g, ' ');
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

  const inputs = Array.from(document.querySelectorAll('input:not([type="hidden"]), textarea, select')).filter(isVisible);
  const unlabeledInputs = [];
  for (const inp of inputs) {
    const id = inp.id;
    const hasForLabel = id ? Boolean(document.querySelector('label[for="' + CSS.escape(id) + '"]')) : false;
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
`;
async function drawSomOverlay(cleanPath, somElements, outPath) {
    const meta = await sharp(cleanPath).metadata();
    const imgW = meta.width ?? 1;
    const imgH = meta.height ?? 1;
    const shapes = [];
    for (const item of somElements) {
        const { x, y, w, h } = item.rect;
        const x1 = Math.max(0, x);
        const y1 = Math.max(0, y);
        const cw = Math.min(imgW - x1, w);
        const ch = Math.min(imgH - y1, h);
        if (cw <= 0 || ch <= 0)
            continue;
        const label = String(item.mark);
        const badgeW = Math.max(18, label.length * 8 + 8);
        const by1 = Math.max(0, y1 - 16);
        shapes.push(`<rect x="${x1}" y="${y1}" width="${cw}" height="${ch}" fill="none" stroke="#ef4444" stroke-width="2" />`, `<rect x="${x1}" y="${by1}" width="${badgeW}" height="16" fill="#ef4444" />`, `<text x="${x1 + 4}" y="${by1 + 12}" font-family="sans-serif" font-size="11" font-weight="bold" fill="#ffffff">${label}</text>`);
    }
    const svg = `<svg width="${imgW}" height="${imgH}" xmlns="http://www.w3.org/2000/svg">${shapes.join("")}</svg>`;
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    await sharp(cleanPath)
        .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
        .png()
        .toFile(outPath);
    return outPath;
}
async function runTortureSuite(page, framesDir, prefix) {
    const results = {};
    // 1. Keyboard focus ring audit
    const focusChecks = [];
    let invisibleFocusCount = 0;
    for (let stepIdx = 0; stepIdx < 8; stepIdx++) {
        await page.keyboard.press("Tab");
        const info = await page.evaluate(`(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const s = window.getComputedStyle(el);
      const outlineWidth = parseFloat(s.outlineWidth) || 0;
      const hasOutline = s.outlineStyle !== 'none' && outlineWidth > 0;
      const hasShadow = Boolean(s.boxShadow && s.boxShadow !== 'none');
      return {
        tag: el.tagName.toLowerCase(),
        text: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '').trim().slice(0, 40),
        outlineStyle: s.outlineStyle,
        outlineWidth: s.outlineWidth,
        hasVisibleFocusRing: hasOutline || hasShadow,
      };
    })()`);
        if (info && typeof info === "object") {
            const rec = info;
            if (!rec.hasVisibleFocusRing)
                invisibleFocusCount += 1;
            focusChecks.push({ tab_step: stepIdx + 1, ...rec });
        }
    }
    results.keyboard_focus_audit = {
        tabbed_elements: focusChecks.length,
        missing_visible_focus_ring_count: invisibleFocusCount,
        samples: focusChecks.slice(0, 8),
    };
    // 2. Long text injection torture
    const stressString = "SuperLongProjectNameWithoutSpaces_测试超长无空格标题会不会撑破卡片布局_🚀🔥_1234567890";
    let longTextResult = { tested: false };
    const textInput = page.locator("input[type='text'], input:not([type]), textarea").first();
    if ((await textInput.count()) > 0 && (await textInput.isVisible())) {
        const beforeOv = (await page.evaluate("Math.max(0, document.documentElement.scrollWidth - window.innerWidth)"));
        try {
            await textInput.fill(stressString);
            await page.waitForTimeout(150);
            const afterOv = (await page.evaluate("Math.max(0, document.documentElement.scrollWidth - window.innerWidth)"));
            const shotPath = path.join(framesDir, `${prefix}_torture_long_text.png`);
            await page.screenshot({ path: shotPath });
            longTextResult = {
                tested: true,
                injected_chars: stressString.length,
                overflow_before_px: beforeOv,
                overflow_after_px: afterOv,
                triggered_new_overflow: afterOv > beforeOv,
                screenshot: shotPath,
            };
        }
        catch (err) {
            longTextResult = { tested: false, error: String(err) };
        }
    }
    results.long_text_torture = longTextResult;
    // 3. Double-click / 150ms feedback probe on primary submit button
    let submitResult = { tested: false };
    const submitBtn = page.locator("button[type='submit'], form button:not([type='button']), [data-ux-primary]").first();
    if ((await submitBtn.count()) > 0 && (await submitBtn.isVisible())) {
        try {
            const beforeShot = path.join(framesDir, `${prefix}_submit_before.png`);
            const after150Shot = path.join(framesDir, `${prefix}_submit_after_150ms.png`);
            const diffShot = path.join(framesDir, `${prefix}_submit_diff.png`);
            await page.screenshot({ path: beforeShot });
            const reqs = [];
            const onReq = (req) => {
                if (req.method() !== "GET")
                    reqs.push(`${req.method()} ${req.url()}`);
            };
            page.on("request", onReq);
            const t0 = performance.now();
            await submitBtn.click();
            await page.waitForTimeout(150);
            const elapsedMs = Math.round(performance.now() - t0);
            await page.screenshot({ path: after150Shot });
            const disabledAfterClick = await submitBtn.isDisabled();
            let secondClickAllowed = false;
            if (!disabledAfterClick) {
                secondClickAllowed = true;
                try {
                    await submitBtn.click({ timeout: 800 });
                }
                catch {
                    // ignore if button navigated or closed modal
                }
            }
            await page.waitForTimeout(200);
            page.off("request", onReq);
            const diffMetrics = await computeFrameDiff(beforeShot, after150Shot, diffShot);
            submitResult = {
                tested: true,
                elapsed_ms_captured: elapsedMs,
                disabled_within_150ms: disabledAfterClick,
                second_rapid_click_allowed: secondClickAllowed,
                non_get_requests_fired: reqs.length,
                non_get_requests: reqs.slice(0, 5),
                visual_diff_150ms: diffMetrics,
                before_screenshot: beforeShot,
                after_150ms_screenshot: after150Shot,
            };
        }
        catch (err) {
            submitResult = { tested: false, error: String(err) };
        }
    }
    results.submit_feedback_torture = submitResult;
    return results;
}
export async function runWebProbe(options) {
    const { url, framesDir, viewports = ["desktop", "mobile"], runTorture = true, waitMs = 500 } = options;
    fs.mkdirSync(framesDir, { recursive: true });
    const autoRedFlags = [];
    const vpResults = {};
    const browser = await launchBrowser();
    try {
        for (let idx = 0; idx < viewports.length; idx++) {
            const vpName = viewports[idx];
            let size = VIEWPORT_PRESETS[vpName];
            if (!size) {
                if (vpName.toLowerCase().includes("x")) {
                    const [wS, hS] = vpName.toLowerCase().split("x", 2);
                    size = { width: Number.parseInt(wS, 10), height: Number.parseInt(hS, 10) };
                }
                else {
                    throw new Error(`Unknown viewport preset '${vpName}'. Use desktop, mobile, tablet, or WxH.`);
                }
            }
            const isMobile = vpName === "mobile" || size.width <= 430;
            const context = await browser.newContext({
                viewport: size,
                isMobile,
                hasTouch: isMobile,
            });
            const page = await context.newPage();
            const consoleErrors = [];
            const pageErrors = [];
            const failedRequests = [];
            page.on("console", (msg) => {
                if (msg.type() === "error")
                    consoleErrors.push(msg.text());
            });
            page.on("pageerror", (err) => pageErrors.push(String(err)));
            page.on("response", (resp) => {
                if (resp.status() >= 400)
                    failedRequests.push({ status: resp.status(), url: resp.url() });
            });
            const tStart = performance.now();
            await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
            if (waitMs > 0)
                await page.waitForTimeout(waitMs);
            const loadMs = Math.round(performance.now() - tStart);
            const cleanPath = path.join(framesDir, `${vpName}_clean.png`);
            const fullPath = path.join(framesDir, `${vpName}_full.png`);
            const somPath = path.join(framesDir, `${vpName}_som.png`);
            await page.screenshot({ path: cleanPath, fullPage: false });
            await page.screenshot({ path: fullPath, fullPage: true });
            const telemetry = (await page.evaluate(new Function("targetVw", `return (${DOM_TELEMETRY_SCRIPT})(targetVw);`), size.width));
            await drawSomOverlay(cleanPath, telemetry.som_elements ?? [], somPath);
            const vpRecord = {
                viewport: size,
                load_ms: loadMs,
                screenshots: {
                    clean: cleanPath,
                    full: fullPath,
                    som_annotated: somPath,
                },
                telemetry,
                runtime_errors: {
                    console_errors: consoleErrors.slice(0, 15),
                    page_errors: pageErrors.slice(0, 15),
                    failed_requests: failedRequests.slice(0, 15),
                },
            };
            if (telemetry.horizontal_overflow_px > 0) {
                autoRedFlags.push(`[${vpName}] 检测到水平溢出 ${telemetry.horizontal_overflow_px}px（出现横向滚动条）`);
            }
            if (vpName === "mobile" && telemetry.undersized_tap_targets_count > 0) {
                autoRedFlags.push(`[mobile] 检测到 ${telemetry.undersized_tap_targets_count} 个交互元素小于 44x44px 拇指热区标准`);
            }
            if (telemetry.low_contrast_suspects?.length > 0) {
                autoRedFlags.push(`[${vpName}] 检测到 ${telemetry.low_contrast_suspects.length} 处疑似 WCAG 对比度不达标文本`);
            }
            if (telemetry.clipped_texts_without_tooltip?.length > 0) {
                autoRedFlags.push(`[${vpName}] 检测到 ${telemetry.clipped_texts_without_tooltip.length} 处文字被裁切且无 title/tooltip 提示`);
            }
            if (telemetry.vague_cta_labels?.length > 0) {
                const labels = telemetry.vague_cta_labels.map((x) => x.label);
                autoRedFlags.push(`[${vpName}] 检测到泛化按钮文案: ${JSON.stringify(labels)}`);
            }
            if (telemetry.unlabeled_inputs?.length > 0) {
                autoRedFlags.push(`[${vpName}] 检测到 ${telemetry.unlabeled_inputs.length} 个表单输入框缺少显式 label / aria-label`);
            }
            if (telemetry.above_fold_filled_buttons >= 3) {
                autoRedFlags.push(`[${vpName}] 首屏同时出现 ${telemetry.above_fold_filled_buttons} 个高饱和实心按钮，疑似主 CTA 视觉竞争`);
            }
            if (telemetry.style_sprawl?.unique_border_radii >= 6) {
                autoRedFlags.push(`[${vpName}] 页面混用了 ${telemetry.style_sprawl.unique_border_radii} 种不同 border-radius，疑似视觉规范不统一`);
            }
            if (consoleErrors.length > 0 || pageErrors.length > 0 || failedRequests.length > 0) {
                autoRedFlags.push(`[${vpName}] 运行时异常: ${consoleErrors.length} console errors, ${pageErrors.length} page errors, ${failedRequests.length} HTTP>=400`);
            }
            if (runTorture && idx === 0) {
                const torture = await runTortureSuite(page, framesDir, vpName);
                vpRecord.torture = torture;
                const kb = torture.keyboard_focus_audit;
                if (kb && kb.missing_visible_focus_ring_count > 0) {
                    autoRedFlags.push(`[${vpName}][torture] 键盘 Tab 焦点测试中有 ${kb.missing_visible_focus_ring_count}/${kb.tabbed_elements} 个元素缺少可见焦点环`);
                }
                const sub = torture.submit_feedback_torture;
                if (sub?.tested) {
                    if (sub.visual_diff_150ms?.likely_frozen) {
                        autoRedFlags.push(`[${vpName}][torture] 点击提交按钮后 150ms 内视觉变化 <0.15%（疑似点击假死无即时反馈）`);
                    }
                    if (sub.second_rapid_click_allowed && sub.non_get_requests_fired >= 2) {
                        autoRedFlags.push(`[${vpName}][torture] 快速双击提交按钮未被禁用且触发了 ${sub.non_get_requests_fired} 次非 GET 请求（重复提交隐患）`);
                    }
                }
            }
            vpResults[vpName] = vpRecord;
            await context.close();
        }
    }
    finally {
        await browser.close();
    }
    return {
        url,
        viewports: vpResults,
        auto_red_flags: autoRedFlags,
    };
}
