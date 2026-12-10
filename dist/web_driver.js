/** Native Node Playwright Web Probe & Adversarial Torture Driver with system Chrome fallback. */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { computeFrameDiff, drawBadgeLabel, readPng, strokeRect, writePng, } from "./visual_probes.js";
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

  // --- AI Slop (Unslop) & Holistic Aesthetic (Impeccable) Runtime Telemetry ---
  const purpleGradients = [];
  const glowShadows = [];
  const nestedCards = [];
  const decorativeEyebrows = [];
  const decorativeNumbering = [];
  const decorativeStatusDots = [];
  const emojiUiIcons = [];
  const fontFamilies = new Set();
  const chromaticAccents = new Set();
  let backdropBlurCount = 0;
  let aboveFoldChromeCount = 0;

  function looksCardLike(el) {
    const s = window.getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.width < 120 || r.height < 60) return false;
    const hasRadius = parseFloat(s.borderRadius) >= 6;
    const hasBorder = parseFloat(s.borderTopWidth) >= 1 && s.borderTopStyle !== 'none';
    const hasShadow = s.boxShadow && s.boxShadow !== 'none';
    return hasRadius && (hasBorder || hasShadow);
  }

  function isChromatic(c) {
    if (!c || c.a < 0.2) return false;
    const maxC = Math.max(c.r, c.g, c.b);
    const minC = Math.min(c.r, c.g, c.b);
    return maxC - minC >= 45;
  }

  const emojiRe = /[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u;
  const numberingRe = /^0[1-9]\\s*(?:\\/\\/|\\||—|-|\\.)/;

  function isUxKeepProtected(el) {
    return Boolean(el && typeof el.closest === 'function' && el.closest('[data-ux-keep]'));
  }

  const protectedSignatureElements = Array.from(document.querySelectorAll('[data-ux-keep]'))
    .filter(isVisible)
    .slice(0, 12)
    .map((el) => ({
      selector: selectorHint(el),
      tag: el.tagName.toLowerCase(),
      reason: (el.getAttribute('data-ux-keep') || '').trim() || '作者标记的创意记忆点（保创意、只查可读性与功能底线）',
      text_sample: (el.innerText || '').trim().slice(0, 60),
    }));

  for (const el of allEls.slice(0, 600)) {
    const s = window.getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const txt = (el.innerText || '').trim();
    const inFold = r.top < vh && r.bottom > 0;
    const uxProtected = isUxKeepProtected(el);

    // Track primary font family
    const firstFont = (s.fontFamily || '').split(',')[0].replace(/['"]/g, '').trim();
    if (firstFont && txt) fontFamilies.add(firstFont);

    // Track chromatic accents and above-the-fold chrome noise
    const bgc = parseRgba(s.backgroundColor);
    if (!uxProtected && bgc && isChromatic(bgc)) {
      chromaticAccents.add('rgb(' + Math.round(bgc.r / 24) * 24 + ',' + Math.round(bgc.g / 24) * 24 + ',' + Math.round(bgc.b / 24) * 24 + ')');
    }
    if (inFold && ((parseFloat(s.borderTopWidth) >= 1 && s.borderTopStyle !== 'none') || (s.boxShadow && s.boxShadow !== 'none'))) {
      aboveFoldChromeCount += 1;
    }

    if (uxProtected) {
      continue;
    }

    // 1. Purple/Indigo gradient detection
    if (s.backgroundImage && s.backgroundImage.includes('gradient')) {
      const rgbMatches = s.backgroundImage.match(/rgba?\\(\\d+,\\s*\\d+,\\s*\\d+(?:,\\s*[\\d.]+)?\\)/g) || [];
      const hasPurpleHue = rgbMatches.some(str => {
        const c = parseRgba(str);
        return c && c.b >= 150 && c.r >= 75 && c.b >= c.g + 25;
      });
      if (hasPurpleHue && purpleGradients.length < 8) {
        purpleGradients.push({ selector: selectorHint(el), backgroundImage: s.backgroundImage.slice(0, 110) });
      }
    }

    // 2. Colored glow box-shadow detection
    if (s.boxShadow && s.boxShadow !== 'none') {
      const rgbInShadow = s.boxShadow.match(/rgba?\\(\\d+,\\s*\\d+,\\s*\\d+(?:,\\s*[\\d.]+)?\\)/);
      const blurMatch = s.boxShadow.match(/(?:\\d+px\\s+){2}(\\d+)px/);
      const blurPx = blurMatch ? parseInt(blurMatch[1], 10) : 0;
      const sc = rgbInShadow ? parseRgba(rgbInShadow[0]) : null;
      if (blurPx >= 18 && sc && isChromatic(sc) && glowShadows.length < 8) {
        glowShadows.push({ selector: selectorHint(el), blurPx, boxShadow: s.boxShadow.slice(0, 100) });
      }
    }

    // 3. Glassmorphism backdrop blur count
    const bf = s.backdropFilter || s.webkitBackdropFilter || '';
    if (bf && bf !== 'none' && bf.includes('blur')) {
      backdropBlurCount += 1;
    }

    // 4. Nested cards
    if (looksCardLike(el) && el.parentElement) {
      let p = el.parentElement;
      while (p && p !== document.body) {
        if (looksCardLike(p)) {
          if (nestedCards.length < 8) {
            nestedCards.push({ child: selectorHint(el), parent: selectorHint(p) });
          }
          break;
        }
        p = p.parentElement;
      }
    }

    // Leaf text checks
    if (txt && el.children.length === 0) {
      // 5. Decorative numbering (01 // Feature)
      if (numberingRe.test(txt) && decorativeNumbering.length < 8) {
        decorativeNumbering.push({ selector: selectorHint(el), text: txt.slice(0, 50) });
      }

      // 6. Decorative uppercase eyebrow immediately before a heading
      const nextEl = el.nextElementSibling;
      const fs = parseFloat(s.fontSize) || 14;
      const ls = parseFloat(s.letterSpacing) || 0;
      const isUpper = s.textTransform === 'uppercase' || (txt.length >= 4 && txt === txt.toUpperCase() && /[A-Z]/.test(txt));
      if (
        nextEl &&
        /^H[1-3]$/.test(nextEl.tagName) &&
        fs <= 13 &&
        (isUpper || ls >= 0.8 || parseFloat(s.borderRadius) >= 12) &&
        decorativeEyebrows.length < 8
      ) {
        decorativeEyebrows.push({ selector: selectorHint(el), text: txt.slice(0, 50) });
      }

      // 7. Decorative LIVE / AI-POWERED badge or status dot
      if (/^(live|ai[-\\s]?powered|beta\\s*ai)$/i.test(txt) && decorativeStatusDots.length < 8) {
        decorativeStatusDots.push({ selector: selectorHint(el), text: txt });
      }

      // 8. Emoji used as UI icons in headings/buttons/titles
      if (/^(H[1-4]|BUTTON|A|P|SPAN)$/.test(el.tagName) && txt.length <= 60 && emojiRe.test(txt) && emojiUiIcons.length < 10) {
        emojiUiIcons.push({ selector: selectorHint(el), text: txt });
      }
    }
  }

  // 9. AI buzzwords scan on full visible page text
  const bodyText = (document.body ? document.body.innerText : '').slice(0, 12000);
  const buzzwordList = [
    '赋能', '闭环', '下一代', '无缝', '重塑', '释放潜能', '全链路', '智能引擎',
    'unlock', 'elevate', 'supercharge', 'seamless', 'revolutionize', 'all-in-one', 'next-gen', 'game-changer', 'ai-powered',
  ];
  const matchedBuzzwords = [];
  const lowerBody = bodyText.toLowerCase();
  for (const bw of buzzwordList) {
    if (lowerBody.includes(bw.toLowerCase())) {
      matchedBuzzwords.push(bw);
    }
  }

  // 10. Compute deterministic raw AI Slop score (0-100)
  let slopScore = 0;
  if (purpleGradients.length > 0) slopScore += 20;
  if (glowShadows.length > 0) slopScore += 15;
  if (backdropBlurCount >= 3) slopScore += 10;
  if (nestedCards.length > 0) slopScore += 10;
  if (decorativeEyebrows.length > 0) slopScore += 10;
  if (decorativeNumbering.length > 0) slopScore += 10;
  if (decorativeStatusDots.length > 0) slopScore += 10;
  if (emojiUiIcons.length >= 2) slopScore += 10;
  if (matchedBuzzwords.length >= 2) slopScore += 15;
  else if (matchedBuzzwords.length === 1) slopScore += 7;
  slopScore = Math.min(100, slopScore);

  const bodyFs = body ? parseFloat(window.getComputedStyle(body).fontSize) || 14 : 14;
  const h1 = headings.find(h => h.tag === 'h1');
  const h1Fs = h1 ? parseFloat(h1.fontSize) || bodyFs : bodyFs;
  const genericDefaults = new Set(['inter', 'geist', 'system-ui', '-apple-system', 'blinkmacsystemfont', 'segoe ui', 'sans-serif', 'roboto', 'arial']);
  const fontArr = Array.from(fontFamilies);
  const onlyGenericFonts = fontArr.length > 0 && fontArr.every(f => genericDefaults.has(f.toLowerCase()));

  const aiSlopSignals = {
    slop_score_raw: slopScore,
    slop_level_hint: slopScore >= 50 ? 'high' : slopScore >= 25 ? 'moderate' : slopScore > 0 ? 'mild' : 'none',
    purple_indigo_gradients: purpleGradients,
    glow_shadows: glowShadows,
    backdrop_blur_count: backdropBlurCount,
    nested_cards: nestedCards,
    decorative_eyebrows: decorativeEyebrows,
    decorative_numbering: decorativeNumbering,
    decorative_status_dots: decorativeStatusDots,
    emoji_as_ui_icons: emojiUiIcons,
    ai_buzzwords: matchedBuzzwords,
    only_generic_default_fonts: onlyGenericFonts,
  };

  // --- Visual Budget & 90+ Micro-Craft Runtime Probes ---
  let chromeArea = 0;
  const vpArea = Math.max(1, vw * vh);
  for (const ch of Array.from(document.querySelectorAll('header, nav, aside, [role="banner"], [role="navigation"]')).filter(isVisible)) {
    const r = ch.getBoundingClientRect();
    const visW = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0));
    const visH = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    chromeArea += visW * visH;
  }
  const chromeAreaRatio = Math.min(1, Math.round((chromeArea / vpArea) * 100) / 100);

  const missingTabularNums = [];
  const numericMetricRe = /^(?:[$¥€£]?\\s*\\d[\\d,.]*(?:\\s*%|\\s*(?:ms|s|px|kb|mb|gb|tokens?|个|条|项|人))?)$/i;
  for (const el of allEls.slice(0, 500)) {
    if (el.children.length > 0) continue;
    const txt = (el.innerText || '').trim();
    if (!txt || txt.length > 24 || !numericMetricRe.test(txt)) continue;
    const tag = el.tagName.toLowerCase();
    const cls = (el.className && typeof el.className === 'string' ? el.className : '').toLowerCase();
    const looksMetric = tag === 'td' || /(?:count|metric|stat|price|amount|kpi|num|badge|token|score)/.test(cls);
    if (!looksMetric) continue;
    const fvn = (window.getComputedStyle(el).fontVariantNumeric || '').toLowerCase();
    if (!fvn.includes('tabular-nums') && missingTabularNums.length < 8) {
      missingTabularNums.push({ selector: selectorHint(el), text: txt });
    }
  }

  const concentricRadiusSuspects = [];
  for (const el of allEls.slice(0, 400)) {
    const s = window.getComputedStyle(el);
    const parentR = parseFloat(s.borderTopLeftRadius) || 0;
    const pad = Math.min(parseFloat(s.paddingTop) || 0, parseFloat(s.paddingLeft) || 0);
    if (parentR < 8 || pad < 6) continue;
    const hasBgOrBorder =
      (s.backgroundColor && s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent') ||
      (parseFloat(s.borderTopWidth) || 0) > 0;
    if (!hasBgOrBorder) continue;
    for (const child of Array.from(el.children).slice(0, 6)) {
      if (!isVisible(child)) continue;
      const cs = window.getComputedStyle(child);
      const childR = parseFloat(cs.borderTopLeftRadius) || 0;
      if (childR >= 8 && childR >= parentR && concentricRadiusSuspects.length < 6) {
        const childHasBox =
          (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') ||
          (parseFloat(cs.borderTopWidth) || 0) > 0;
        if (childHasBox) {
          concentricRadiusSuspects.push({
            parent_selector: selectorHint(el),
            parent_radius_px: Math.round(parentR),
            padding_px: Math.round(pad),
            child_selector: selectorHint(child),
            child_radius_px: Math.round(childR),
          });
          break;
        }
      }
    }
  }

  const aestheticSignals = {
    font_families_used: fontArr.slice(0, 8),
    heading_to_body_ratio: Math.round((h1Fs / Math.max(bodyFs, 1)) * 100) / 100,
    above_fold_chrome_elements: aboveFoldChromeCount,
    chromatic_accent_buckets: chromaticAccents.size,
    chrome_area_ratio: chromeAreaRatio,
    missing_tabular_nums_suspects: missingTabularNums,
    concentric_radius_suspects: concentricRadiusSuspects,
  };

  // --- Copy Redundancy & Unnecessary Text (Delete Test) Runtime Probe ---
  function textTokens(str) {
    const clean = (str || '').toLowerCase().replace(/[\\s\\p{P}\\p{S}]+/gu, ' ').trim();
    const tokens = new Set();
    for (const word of clean.split(' ')) {
      if (!word) continue;
      if (/^[a-z0-9]+$/.test(word)) {
        if (word.length >= 3) tokens.add(word);
      } else {
        // CJK bigrams for accurate Chinese semantic overlap
        for (let i = 0; i < word.length - 1; i++) {
          tokens.add(word.slice(i, i + 2));
        }
      }
    }
    return tokens;
  }

  function tokenOverlap(aStr, bStr) {
    const a = textTokens(aStr);
    const b = textTokens(bStr);
    if (a.size < 2 || b.size < 2) return 0;
    let common = 0;
    for (const t of a) {
      if (b.has(t)) common += 1;
    }
    return common / Math.min(a.size, b.size);
  }

  const echoSubtitles = [];
  const headingEls = Array.from(document.querySelectorAll('h1, h2, h3')).filter(isVisible);
  for (const hEl of headingEls.slice(0, 12)) {
    const hText = (hEl.innerText || '').trim();
    const next = hEl.nextElementSibling;
    if (next && isVisible(next) && /^(P|DIV|SPAN)$/.test(next.tagName)) {
      const subText = (next.innerText || '').trim().split('\\n')[0].trim();
      if (subText.length >= 8 && subText.length <= 160) {
        const overlap = tokenOverlap(hText, subText);
        if (overlap >= 0.4 && echoSubtitles.length < 8) {
          echoSubtitles.push({
            heading: hText.slice(0, 60),
            subtitle: subText.slice(0, 90),
            selector: selectorHint(next),
            overlap_ratio: Math.round(overlap * 100) / 100,
          });
        }
      }
    }
  }

  const botsplainingRe = /(?:在这里(?:您)?(?:可以|无缝|高效)|点击(?:下方|此处|按钮)即可|欢迎来到|帮助您(?:快速|高效)|请点击下方|click\\s+(?:here|below)\\s+to|use\\s+this\\s+(?:page|section|button|panel)\\s+to|welcome\\s+to|effortlessly\\s+manage|get\\s+started\\s+by\\s+clicking)/i;
  const botsplainingPhrases = [];
  const copyCounts = new Map();
  const copySelectors = new Map();

  for (const el of allEls.slice(0, 600)) {
    if (el.children.length > 0) continue;
    const txt = (el.innerText || '').trim().replace(/\\s+/g, ' ');
    if (!txt || txt.length < 6) continue;
    if (botsplainingRe.test(txt) && botsplainingPhrases.length < 10) {
      botsplainingPhrases.push({ selector: selectorHint(el), text: txt.slice(0, 100) });
    }
    if (txt.length >= 8 && txt.length <= 120 && !/^\\d+[\\s/:-]\\d+/.test(txt)) {
      const key = txt.toLowerCase();
      copyCounts.set(key, (copyCounts.get(key) || 0) + 1);
      if (!copySelectors.has(key)) copySelectors.set(key, { text: txt, selector: selectorHint(el) });
    }
  }

  const duplicateCopyBlocks = [];
  for (const [key, count] of copyCounts.entries()) {
    if (count >= 2 && duplicateCopyBlocks.length < 8) {
      const info = copySelectors.get(key);
      duplicateCopyBlocks.push({ text: info.text, count, first_selector: info.selector });
    }
  }

  const labelPlaceholderEchoes = [];
  for (const inp of inputs) {
    const ph = (inp.getAttribute('placeholder') || '').trim();
    if (!ph) continue;
    let labelText = '';
    if (inp.id) {
      const lbl = document.querySelector('label[for="' + CSS.escape(inp.id) + '"]');
      if (lbl) labelText = (lbl.innerText || '').trim();
    }
    if (!labelText) {
      const wrapped = inp.closest('label');
      if (wrapped) labelText = (wrapped.innerText || '').trim();
    }
    if (!labelText) continue;
    const cleanLbl = labelText.replace(/[*:：\\s]+/g, '').toLowerCase();
    const cleanPh = ph.replace(/^(?:请?输入(?:您的)?|请?填写(?:您的)?|enter\\s+(?:your\\s+)?|type\\s+(?:your\\s+)?)/i, '').replace(/[.。…\\s]+$/g, '').toLowerCase();
    if (cleanLbl.length >= 2 && (cleanPh === cleanLbl || cleanPh.includes(cleanLbl))) {
      labelPlaceholderEchoes.push({
        selector: selectorHint(inp),
        label: labelText.slice(0, 40),
        placeholder: ph.slice(0, 60),
      });
    }
  }

  let redundancyScore = 0;
  if (echoSubtitles.length > 0) redundancyScore += 25;
  if (botsplainingPhrases.length >= 2) redundancyScore += 30;
  else if (botsplainingPhrases.length === 1) redundancyScore += 18;
  if (duplicateCopyBlocks.length > 0) redundancyScore += 20;
  if (labelPlaceholderEchoes.length > 0) redundancyScore += 15;
  redundancyScore = Math.min(100, redundancyScore);

  const copyRedundancySignals = {
    redundancy_score_raw: redundancyScore,
    bloat_level_hint:
      redundancyScore >= 55 ? 'severe' : redundancyScore >= 30 ? 'bloated' : redundancyScore > 0 ? 'mild' : 'lean',
    echo_subtitles: echoSubtitles,
    botsplaining_phrases: botsplainingPhrases,
    label_placeholder_echoes: labelPlaceholderEchoes,
    duplicate_copy_blocks: duplicateCopyBlocks,
  };

  // --- Logical Coherence & Flow Continuity Runtime Probe ---
  const deadLinks = [];
  const noopControls = [];
  const preconditionSuspects = [];
  const countMismatchSuspects = [];

  for (const a of Array.from(document.querySelectorAll('a')).filter(isVisible)) {
    const rawHref = (a.getAttribute('href') || '').trim();
    if (rawHref === '' || rawHref === '#' || /^javascript:\\s*(?:void\\s*\\(\\s*0\\s*\\)|;?)\\s*$/i.test(rawHref)) {
      if (deadLinks.length < 10) {
        deadLinks.push({
          selector: selectorHint(a),
          text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 50),
          href: rawHref || '(empty)',
        });
      }
    }
  }

  const checkedCount = document.querySelectorAll('input[type="checkbox"]:checked').length;
  const batchActionRe = /(?:批量删除|批量操作|批量导出|删除选中|移除选中|delete\\s+selected|bulk\\s+(?:delete|remove|export|action))/i;
  for (const ctrl of interactives) {
    const inlineOnClick = (ctrl.getAttribute('onclick') || '').trim();
    if (inlineOnClick && /^(?:void\\s*\\(\\s*0\\s*\\)|return\\s+false;?)$/i.test(inlineOnClick)) {
      if (noopControls.length < 10) {
        noopControls.push({
          selector: selectorHint(ctrl),
          text: (ctrl.innerText || ctrl.getAttribute('aria-label') || '').trim().slice(0, 50),
          onclick: inlineOnClick,
        });
      }
    }
    const label = (ctrl.innerText || ctrl.getAttribute('aria-label') || '').trim();
    const isDisabled = Boolean(ctrl.disabled) || ctrl.getAttribute('aria-disabled') === 'true';
    if (checkedCount === 0 && !isDisabled && batchActionRe.test(label) && preconditionSuspects.length < 8) {
      preconditionSuspects.push({
        selector: selectorHint(ctrl),
        text: label.slice(0, 50),
        reason: '0 items checked/selected, yet batch action control is enabled',
      });
    }
  }

  const countRe = /(?:共\\s*(\\d+)\\s*(?:个|条|项|位)|(?:total|all)\\s*[:：]?\\s*(\\d+)\\s+(?:items?|projects?|tasks?|records?)|(\\d+)\\s+(?:projects?|items?|tasks?))/i;
  for (const el of allEls.slice(0, 400)) {
    if (el.children.length > 1) continue;
    const txt = (el.innerText || '').trim();
    if (!txt || txt.length > 60) continue;
    const m = txt.match(countRe);
    if (!m) continue;
    const claimed = Number.parseInt(m[1] || m[2] || m[3] || '0', 10);
    if (!Number.isFinite(claimed) || claimed < 1 || claimed > 50) continue;

    // Look for an adjacent or sibling list/cards container
    const candidates = [
      el.nextElementSibling,
      el.parentElement ? el.parentElement.nextElementSibling : null,
    ].filter(Boolean);
    for (const container of candidates) {
      if (!isVisible(container)) continue;
      const items = Array.from(
        container.querySelectorAll(':scope > li, :scope > tr, :scope > .card, :scope > article, :scope > [role="listitem"]'),
      ).filter(isVisible);
      if (items.length > 0 && items.length !== claimed && countMismatchSuspects.length < 6) {
        countMismatchSuspects.push({
          selector: selectorHint(el),
          claimed_text: txt,
          claimed_count: claimed,
          visible_items_count: items.length,
          container_selector: selectorHint(container),
        });
        break;
      }
    }
  }

  let coherenceRiskScore = 0;
  if (deadLinks.length > 0) coherenceRiskScore += 20;
  if (noopControls.length > 0) coherenceRiskScore += 25;
  if (preconditionSuspects.length > 0) coherenceRiskScore += 25;
  if (countMismatchSuspects.length > 0) coherenceRiskScore += 25;
  coherenceRiskScore = Math.min(100, coherenceRiskScore);

  const flowCoherenceSignals = {
    coherence_risk_score_raw: coherenceRiskScore,
    coherence_hint:
      coherenceRiskScore >= 50
        ? 'broken'
        : coherenceRiskScore >= 25
          ? 'fragmented'
          : coherenceRiskScore > 0
            ? 'minor_gaps'
            : 'coherent',
    dead_links: deadLinks,
    noop_controls: noopControls,
    precondition_suspects: preconditionSuspects,
    count_mismatch_suspects: countMismatchSuspects,
  };

  // --- Calm UI Material, Noise & Narrow-Viewport Typography Probe ---
  function parseMaxCssTimeMs(raw) {
    if (!raw || typeof raw !== 'string') return 0;
    let maxMs = 0;
    for (const part of raw.split(',')) {
      const t = part.trim().toLowerCase();
      if (!t || t === '0s' || t === '0ms') continue;
      if (t.endsWith('ms')) {
        const v = parseFloat(t);
        if (Number.isFinite(v) && v > maxMs) maxMs = v;
      } else if (t.endsWith('s')) {
        const v = parseFloat(t) * 1000;
        if (Number.isFinite(v) && v > maxMs) maxMs = v;
      }
    }
    return Math.round(maxMs);
  }

  const glassLegibilityHazards = [];
  const infiniteAnimations = [];
  const blockingColdOverlays = [];

  for (const el of allEls.slice(0, 550)) {
    const s = window.getComputedStyle(el);
    const rect = el.getBoundingClientRect();

    // 1. GLASS-LEGIBILITY-HAZARD: backdrop-filter blur with text over image/gradient/table/dense content
    const bf = (s.backdropFilter || s.webkitBackdropFilter || '').toLowerCase();
    if (bf && bf !== 'none' && bf.includes('blur') && rect.width >= 40 && rect.height >= 20) {
      const txt = (el.innerText || '').trim();
      if (txt.length >= 2 && glassLegibilityHazards.length < 8) {
        const cx = Math.min(vw - 2, Math.max(2, rect.left + rect.width / 2));
        const cy = Math.min(vh - 2, Math.max(2, rect.top + rect.height / 2));
        const stack = document.elementsFromPoint ? document.elementsFromPoint(cx, cy) : [];
        const selfIdx = stack.indexOf(el);
        const below = selfIdx >= 0 ? stack.slice(selfIdx + 1) : [];
        let busyUnderlay = null;
        for (const under of below) {
          if (el.contains(under)) continue;
          const utag = under.tagName;
          const us = window.getComputedStyle(under);
          const ubg = (us.backgroundImage || '').toLowerCase();
          if (/^(IMG|VIDEO|CANVAS|SVG|TABLE)$/.test(utag)) {
            busyUnderlay = utag.toLowerCase();
            break;
          }
          if (ubg && ubg !== 'none' && (ubg.includes('url(') || ubg.includes('gradient('))) {
            busyUnderlay = ubg.includes('url(') ? 'background-image' : 'gradient-surface';
            break;
          }
        }
        if (busyUnderlay) {
          glassLegibilityHazards.push({
            selector: selectorHint(el),
            backdrop_filter: bf.slice(0, 50),
            underlay_type: busyUnderlay,
            text_sample: txt.slice(0, 50),
            protected_by_ux_keep: isUxKeepProtected(el),
            preserve_hint: '保留毛玻璃材质与光影方向，仅通过微弱半透明底膜或 1px 描边把文字对比度拉到 >= 4.5:1，勿一刀切删材质',
          });
        }
      }
    }

    // 2. CALM-UI-NOISE: running infinite CSS animations (exempting data-ux-keep ambient signature motion) & cold-load blocking fixed overlays
    const animName = (s.animationName || '').trim();
    const animIter = (s.animationIterationCount || '').trim().toLowerCase();
    const animState = (s.animationPlayState || '').trim().toLowerCase();
    const animDurMs = parseMaxCssTimeMs(s.animationDuration);
    if (
      !isUxKeepProtected(el) &&
      animName &&
      animName !== 'none' &&
      animIter.includes('infinite') &&
      animState === 'running' &&
      animDurMs > 0
    ) {
      if (infiniteAnimations.length < 10) {
        infiniteAnimations.push({
          selector: selectorHint(el),
          animation_name: animName.slice(0, 40),
          duration_ms: animDurMs,
          text: (el.innerText || '').trim().slice(0, 40),
        });
      }
    }

    const zIdx = parseInt(s.zIndex, 10) || 0;
    if (
      s.position === 'fixed' &&
      zIdx >= 10 &&
      rect.width >= vw * 0.25 &&
      rect.height >= vh * 0.25 &&
      blockingColdOverlays.length < 5
    ) {
      blockingColdOverlays.push({
        selector: selectorHint(el),
        coverage_ratio: Math.round(((rect.width * rect.height) / Math.max(1, vw * vh)) * 100) / 100,
        z_index: zIdx,
      });
    }
  }

  // 3. FLUID-TYPE-BREAK (anti-dogmatic: measures actual overflow, tight line-height, or extreme wrapping)
  const fluidTypeBreaks = [];
  for (const hEl of Array.from(document.querySelectorAll('h1, h2')).filter(isVisible).slice(0, 8)) {
    const hs = window.getComputedStyle(hEl);
    const fs = parseFloat(hs.fontSize) || 16;
    if (fs < 20) continue;
    const rawLh = parseFloat(hs.lineHeight);
    const lh = Number.isFinite(rawLh) && rawLh > 0 ? rawLh : fs * 1.2;
    const lhRatio = Math.round((lh / fs) * 100) / 100;
    const r = hEl.getBoundingClientRect();
    const approxLines = Math.max(1, Math.round(r.height / Math.max(lh, 1)));
    const overflows = hEl.scrollWidth > hEl.clientWidth + 2 || r.right > expectedVw + 2;
    const reasons = [];
    if (overflows) reasons.push('heading_horizontal_overflow');
    if (lhRatio < 1.08) reasons.push('cramped_line_height(' + lhRatio + ')');
    if (expectedVw <= 430 && fs >= 22 && approxLines >= 4) {
      reasons.push('excessive_mobile_wrap(' + approxLines + '_lines)');
    }
    if (reasons.length > 0 && fluidTypeBreaks.length < 6) {
      fluidTypeBreaks.push({
        selector: selectorHint(hEl),
        text: (hEl.innerText || '').trim().slice(0, 60),
        font_size_px: Math.round(fs),
        line_height_ratio: lhRatio,
        approx_lines: approxLines,
        reasons,
        protected_by_ux_keep: isUxKeepProtected(hEl),
        preserve_hint: '保留桌面端创意字阶张力，仅补窄屏缩放或安全行高副作用',
      });
    }
  }

  const calmUiSignals = {
    glass_legibility_hazards: glassLegibilityHazards,
    infinite_animations_count: infiniteAnimations.length,
    infinite_animations: infiniteAnimations,
    blocking_cold_overlays: blockingColdOverlays,
    fluid_type_breaks: fluidTypeBreaks,
  };

  // --- Motion Physics Probe (SLUGGISH-MICRO-INTERACTION on high-frequency utility controls only) ---
  const sluggishMicroInteractions = [];
  let runningAnimationCount = 0;
  let longTransitionCount = 0;
  const overshootRe = /cubic-bezier\\(\\s*[^,]+,\\s*([^,]+),\\s*[^,]+,\\s*([^)]+)\\)/i;

  for (const ctrl of interactives) {
    if (isUxKeepProtected(ctrl)) continue; // Respect expressive/ceremonial motion marked with data-ux-keep
    const tag = ctrl.tagName;
    const role = (ctrl.getAttribute('role') || '').toLowerCase();
    const cr = ctrl.getBoundingClientRect();
    const isUtilityControl =
      tag === 'BUTTON' ||
      tag === 'INPUT' ||
      tag === 'SELECT' ||
      role === 'tab' ||
      role === 'menuitem' ||
      role === 'switch' ||
      (tag === 'A' && cr.height <= 56);
    if (!isUtilityControl) continue;

    const cs = window.getComputedStyle(ctrl);
    const durMs = parseMaxCssTimeMs(cs.transitionDuration);
    const tProp = (cs.transitionProperty || '').trim().toLowerCase();
    const tFn = (cs.transitionTimingFunction || '').trim();
    let bouncyOvershoot = false;
    const bm = tFn.match(overshootRe);
    if (bm) {
      const y1 = parseFloat(bm[1]);
      const y2 = parseFloat(bm[2]);
      if ((Number.isFinite(y1) && y1 < -0.15) || (Number.isFinite(y2) && y2 > 1.15)) {
        bouncyOvershoot = true;
      }
    }
    if (durMs > 200 && tProp !== 'none') longTransitionCount += 1;
    if ((durMs > 300 && tProp !== 'none') || bouncyOvershoot) {
      if (sluggishMicroInteractions.length < 10) {
        sluggishMicroInteractions.push({
          selector: selectorHint(ctrl),
          text: (ctrl.innerText || ctrl.getAttribute('aria-label') || '').trim().slice(0, 40),
          duration_ms: durMs,
          transition_property: tProp.slice(0, 40),
          timing_function: tFn.slice(0, 50),
          reason: durMs > 300 ? 'transition_over_300ms' : 'excessive_spring_overshoot',
        });
      }
    }
  }
  runningAnimationCount = infiniteAnimations.length;

  const motionPhysicsSignals = {
    sluggish_micro_interactions: sluggishMicroInteractions,
    running_infinite_animations_baseline: runningAnimationCount,
    long_transitions_baseline: longTransitionCount,
  };

  // --- AI-Native UX Conditional Probe & Real CLS ---
  const clsState = window.__uxCriticCls || { cls_score: 0, shift_entries: 0 };
  const streamingCls = {
    cls_score: Math.round((clsState.cls_score || 0) * 10000) / 10000,
    shift_entries: clsState.shift_entries || 0,
    verdict: (clsState.cls_score || 0) >= 0.25 ? 'poor' : (clsState.cls_score || 0) >= 0.1 ? 'needs_improvement' : 'good',
  };

  const aiTriggerRe = /(?:ask\\s*ai|ai\\s*(?:assistant|chat|copilot|agent)|问\\s*ai|ai\\s*助手|智能助手|copilot|prompt|chat-widget|ai-chat|ai-response|assistant-message)/i;
  const aiMarkers = [];
  for (const el of allEls.slice(0, 400)) {
    const idCls = ((el.id || '') + ' ' + (typeof el.className === 'string' ? el.className : '') + ' ' + (el.getAttribute('aria-label') || '') + ' ' + (el.getAttribute('placeholder') || '')).trim();
    const shortTxt = el.children.length === 0 ? (el.innerText || '').trim().slice(0, 60) : '';
    if (aiTriggerRe.test(idCls) || aiTriggerRe.test(shortTxt)) {
      aiMarkers.push({ el, selector: selectorHint(el), label: (shortTxt || idCls).slice(0, 60) });
      if (aiMarkers.length >= 12) break;
    }
  }
  const aiSurfaceDetected = aiMarkers.length > 0;
  const chatIsolationSuspects = [];
  const blackBoxSpinnerSuspects = [];
  const missingAiGuardrailSuspects = [];

  if (aiSurfaceDetected) {
    for (const marker of aiMarkers) {
      const r = marker.el.getBoundingClientRect();
      const ms = window.getComputedStyle(marker.el);
      // Floating bottom-right isolated AI bubble/launcher
      if (
        ms.position === 'fixed' &&
        r.bottom >= vh - 96 &&
        r.right >= vw - 96 &&
        r.width <= 380 &&
        chatIsolationSuspects.length < 6
      ) {
        chatIsolationSuspects.push({
          type: 'floating_chat_island',
          selector: marker.selector,
          label: marker.label,
        });
      }
      // Large unstructured AI text wall without inline action controls
      const fullTxt = (marker.el.innerText || '').trim();
      if (fullTxt.length >= 650 && chatIsolationSuspects.length < 6) {
        const inlineCtrls = marker.el.querySelectorAll('button, a, input, select').length;
        if (inlineCtrls === 0) {
          chatIsolationSuspects.push({
            type: 'unstructured_ai_text_wall',
            selector: marker.selector,
            char_count: fullTxt.length,
          });
        }
      }
    }

    // Black-box spinner inside or near AI regions without staged step labels
    const stageRe = /(?:step\\s*\\d|步骤|检索|分析|来源|source|reading|searching|planning)/i;
    for (const sp of Array.from(document.querySelectorAll('[role="progressbar"], .spinner, .animate-spin, [data-ai-loading]')).filter(isVisible)) {
      const parentTxt = (sp.parentElement ? sp.parentElement.innerText : '').trim();
      if (!stageRe.test(parentTxt) && blackBoxSpinnerSuspects.length < 5) {
        blackBoxSpinnerSuspects.push({
          selector: selectorHint(sp),
          surrounding_text: parentTxt.slice(0, 80) || '(spinner only)',
        });
      }
    }

    // AI auto-apply / mutation buttons without visible diff/preview/undo controls on page
    const guardrailCtrlRe = /(?:diff|对比预览|变更预览|预览变更|undo|撤销|回滚|revert)/i;
    const hasGuardrailControl =
      interactives.some((ctrl) =>
        guardrailCtrlRe.test((ctrl.innerText || ctrl.getAttribute('aria-label') || '').trim()),
      ) || Boolean(document.querySelector('[data-diff], .diff-view, ins, del'));
    if (!hasGuardrailControl) {
      const aiMutateRe = /(?:ai\\s*一键|ai\\s*批量|auto-?apply|apply\\s+all|一键应用|自动覆盖|run\\s+agent)/i;
      for (const ctrl of interactives) {
        const txt = (ctrl.innerText || ctrl.getAttribute('aria-label') || '').trim();
        if (aiMutateRe.test(txt) && missingAiGuardrailSuspects.length < 5) {
          missingAiGuardrailSuspects.push({
            selector: selectorHint(ctrl),
            text: txt.slice(0, 50),
          });
        }
      }
    }
  }

  const aiNativeSignals = {
    ai_surface_detected: aiSurfaceDetected,
    markers_count: aiMarkers.length,
    chat_isolation_suspects: chatIsolationSuspects,
    black_box_spinner_suspects: blackBoxSpinnerSuspects,
    missing_ai_guardrail_suspects: missingAiGuardrailSuspects,
    streaming_cls: streamingCls,
  };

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
    ai_slop_signals: aiSlopSignals,
    aesthetic_signals: aestheticSignals,
    copy_redundancy_signals: copyRedundancySignals,
    flow_coherence_signals: flowCoherenceSignals,
    calm_ui_signals: calmUiSignals,
    motion_physics_signals: motionPhysicsSignals,
    ai_native_signals: aiNativeSignals,
    protected_signature_elements: protectedSignatureElements,
  };
}
`;
async function drawSomOverlay(cleanPath, somElements, outPath) {
    const png = readPng(cleanPath);
    for (const item of somElements) {
        const { x, y, w, h } = item.rect;
        const x1 = Math.max(0, x);
        const y1 = Math.max(0, y);
        const cw = Math.min(png.width - x1, w);
        const ch = Math.min(png.height - y1, h);
        if (cw <= 0 || ch <= 0)
            continue;
        strokeRect(png, x1, y1, cw, ch, 2, [239, 68, 68]);
        drawBadgeLabel(png, x1, Math.max(0, y1 - 15), String(item.mark), [239, 68, 68], [255, 255, 255]);
    }
    writePng(png, outPath);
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
    // 4. Reload persistence coherence check (only if long-text submit actually rendered into DOM)
    let reloadPersistence = {
        tested: false,
        reason: "submit_or_text_not_triggered",
    };
    if (longTextResult.tested && submitResult.tested) {
        try {
            // Allow up to 1.4s for delayed async DOM insertion (e.g., 1.2s simulated request)
            let appearedBeforeReload = false;
            for (let attempt = 0; attempt < 7; attempt++) {
                const hasText = (await page.evaluate((needle) => (document.body?.innerText || "").includes(needle), stressString));
                if (hasText) {
                    appearedBeforeReload = true;
                    break;
                }
                await page.waitForTimeout(220);
            }
            if (appearedBeforeReload) {
                await page.reload({ waitUntil: "networkidle", timeout: 15000 });
                await page.waitForTimeout(200);
                const persistedAfterReload = (await page.evaluate((needle) => (document.body?.innerText || "").includes(needle), stressString));
                reloadPersistence = {
                    tested: true,
                    appeared_before_reload: true,
                    persisted_after_reload: persistedAfterReload,
                };
            }
            else {
                reloadPersistence = {
                    tested: false,
                    appeared_before_reload: false,
                    reason: "submitted_text_not_rendered_in_dom",
                };
            }
        }
        catch (err) {
            reloadPersistence = { tested: false, error: String(err) };
        }
    }
    results.reload_persistence_check = reloadPersistence;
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
            await page.addInitScript(`(() => {
        window.__uxCriticCls = { cls_score: 0, shift_entries: 0 };
        try {
          if (typeof PerformanceObserver !== 'undefined') {
            const po = new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                if (!entry.hadRecentInput) {
                  window.__uxCriticCls.cls_score += entry.value || 0;
                  window.__uxCriticCls.shift_entries += 1;
                }
              }
            });
            po.observe({ type: 'layout-shift', buffered: true });
          }
        } catch {}
      })();`);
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
            const slop = telemetry.ai_slop_signals;
            if (slop && slop.slop_score_raw >= 25) {
                const hitLabels = [];
                if (slop.purple_indigo_gradients?.length)
                    hitLabels.push(`紫蓝渐变(${slop.purple_indigo_gradients.length})`);
                if (slop.glow_shadows?.length)
                    hitLabels.push(`彩色发光阴影(${slop.glow_shadows.length})`);
                if (slop.nested_cards?.length)
                    hitLabels.push(`卡片套卡片(${slop.nested_cards.length})`);
                if (slop.decorative_eyebrows?.length)
                    hitLabels.push(`装饰性 eyebrow(${slop.decorative_eyebrows.length})`);
                if (slop.decorative_numbering?.length)
                    hitLabels.push(`01//编号装饰(${slop.decorative_numbering.length})`);
                if (slop.decorative_status_dots?.length)
                    hitLabels.push(`假 LIVE/AI 徽章(${slop.decorative_status_dots.length})`);
                if (slop.emoji_as_ui_icons?.length >= 2)
                    hitLabels.push(`Emoji 充当图标(${slop.emoji_as_ui_icons.length})`);
                if (slop.ai_buzzwords?.length)
                    hitLabels.push(`AI 营销套话(${slop.ai_buzzwords.slice(0, 4).join("/")})`);
                autoRedFlags.push(`[${vpName}][ai_slop] AI 味初筛分 ${slop.slop_score_raw}/100 (${slop.slop_level_hint})：命中 ${hitLabels.join("、")}`);
            }
            const aes = telemetry.aesthetic_signals;
            if (aes && aes.chromatic_accent_buckets >= 4) {
                autoRedFlags.push(`[${vpName}][aesthetic] 页面高饱和强调色过多（${aes.chromatic_accent_buckets} 类色相），疑似色彩缺乏克制与主次`);
            }
            if (aes && aes.chrome_area_ratio >= 0.45) {
                autoRedFlags.push(`[${vpName}][aesthetic] 首屏框架壳子占比偏高（chrome_area_ratio=${aes.chrome_area_ratio}），建议执行结构减法把空间还给核心内容`);
            }
            if (aes && aes.concentric_radius_suspects?.length >= 1) {
                autoRedFlags.push(`[${vpName}][aesthetic] 检测到 ${aes.concentric_radius_suspects.length} 处嵌套圆角违背同心圆角几何（内圆角 >= 外圆角，易显廉价）`);
            }
            const copySig = telemetry.copy_redundancy_signals;
            if (copySig && copySig.redundancy_score_raw >= 15) {
                const copyHits = [];
                if (copySig.echo_subtitles?.length)
                    copyHits.push(`副标题复读主标题(${copySig.echo_subtitles.length})`);
                if (copySig.botsplaining_phrases?.length)
                    copyHits.push(`Botsplaining 废话(${copySig.botsplaining_phrases.length})`);
                if (copySig.label_placeholder_echoes?.length) {
                    copyHits.push(`Label/Placeholder 复读(${copySig.label_placeholder_echoes.length})`);
                }
                if (copySig.duplicate_copy_blocks?.length)
                    copyHits.push(`同屏重复文案(${copySig.duplicate_copy_blocks.length})`);
                autoRedFlags.push(`[${vpName}][copy_redundancy] 文案冗余初筛分 ${copySig.redundancy_score_raw}/100 (${copySig.bloat_level_hint})：命中 ${copyHits.join("、")}`);
            }
            const flowSig = telemetry.flow_coherence_signals;
            if (flowSig && flowSig.coherence_risk_score_raw >= 15) {
                const flowHits = [];
                if (flowSig.dead_links?.length)
                    flowHits.push(`死链入口(${flowSig.dead_links.length})`);
                if (flowSig.noop_controls?.length)
                    flowHits.push(`空壳控件(${flowSig.noop_controls.length})`);
                if (flowSig.precondition_suspects?.length) {
                    flowHits.push(`前置条件失控/0选中可批量操作(${flowSig.precondition_suspects.length})`);
                }
                if (flowSig.count_mismatch_suspects?.length) {
                    flowHits.push(`计数与实际列表条数冲突(${flowSig.count_mismatch_suspects.length})`);
                }
                autoRedFlags.push(`[${vpName}][flow_coherence] 逻辑连贯性风险分 ${flowSig.coherence_risk_score_raw}/100 (${flowSig.coherence_hint})：命中 ${flowHits.join("、")}`);
            }
            if (consoleErrors.length > 0 || pageErrors.length > 0 || failedRequests.length > 0) {
                autoRedFlags.push(`[${vpName}] 运行时异常: ${consoleErrors.length} console errors, ${pageErrors.length} page errors, ${failedRequests.length} HTTP>=400`);
            }
            const calmSig = telemetry.calm_ui_signals;
            if (calmSig) {
                if (calmSig.glass_legibility_hazards?.length > 0) {
                    autoRedFlags.push(`[${vpName}][GLASS-LEGIBILITY-HAZARD] 检测到 ${calmSig.glass_legibility_hazards.length} 处毛玻璃浮层叠放在图片/渐变/表格之上（建议保留材质并补微弱半透明底膜/描边提升文字对比度，勿一刀切删毛玻璃）`);
                }
                if (calmSig.infinite_animations_count >= 2 || calmSig.blocking_cold_overlays?.length > 0) {
                    autoRedFlags.push(`[${vpName}][CALM-UI-NOISE] 检测到首屏噪音干扰：${calmSig.infinite_animations_count} 个持续运行无限动画、${calmSig.blocking_cold_overlays?.length ?? 0} 个冷启动大面积遮罩`);
                }
                if (calmSig.fluid_type_breaks?.length > 0) {
                    autoRedFlags.push(`[${vpName}][FLUID-TYPE-BREAK] 检测到 ${calmSig.fluid_type_breaks.length} 处大标题在当前视口下溢出、行高过紧或过度折行`);
                }
            }
            const motionSig = telemetry.motion_physics_signals;
            if (motionSig?.sluggish_micro_interactions?.length > 0) {
                autoRedFlags.push(`[${vpName}][SLUGGISH-MICRO-INTERACTION] 检测到 ${motionSig.sluggish_micro_interactions.length} 个高频交互控件动效耗时 >300ms 或过度回弹，影响操作利落感`);
            }
            const aiNativeSig = telemetry.ai_native_signals;
            if (aiNativeSig?.streaming_cls && aiNativeSig.streaming_cls.cls_score >= 0.1) {
                autoRedFlags.push(`[${vpName}][STREAMING-CLS] 实测累计布局偏移 CLS=${aiNativeSig.streaming_cls.cls_score} (${aiNativeSig.streaming_cls.verdict})，页面存在明显跳动`);
            }
            if (aiNativeSig?.ai_surface_detected) {
                if (aiNativeSig.chat_isolation_suspects?.length > 0) {
                    autoRedFlags.push(`[${vpName}][CHAT-ISOLATION-SMELL] 检测到 ${aiNativeSig.chat_isolation_suspects.length} 处孤岛悬浮 AI 聊天入口或无行内操作的大段纯文本墙`);
                }
                if (aiNativeSig.black_box_spinner_suspects?.length > 0) {
                    autoRedFlags.push(`[${vpName}][GLASS-BOX-AI] AI 区域检测到 ${aiNativeSig.black_box_spinner_suspects.length} 处缺少分阶段进度的黑盒 Spinner`);
                }
                if (aiNativeSig.missing_ai_guardrail_suspects?.length > 0) {
                    autoRedFlags.push(`[${vpName}][AI-GUARDRAIL-MISSING] 检测到 AI 自动写入/批量动作按钮但页面缺少明显 Diff 预览或撤销 (Undo) 护栏`);
                }
            }
            // Real Playwright `prefers-reduced-motion: reduce` verification on first viewport
            if (idx === 0) {
                let reducedMotionAudit = { tested: false };
                try {
                    const hadMotionBaseline = (motionSig?.running_infinite_animations_baseline ?? 0) > 0 ||
                        (motionSig?.long_transitions_baseline ?? 0) > 0;
                    await page.emulateMedia({ reducedMotion: "reduce" });
                    await page.waitForTimeout(80);
                    const unreduced = (await page.evaluate(`(() => {
            function maxMs(raw) {
              if (!raw || typeof raw !== 'string') return 0;
              let m = 0;
              for (const p of raw.split(',')) {
                const t = p.trim().toLowerCase();
                if (!t || t === '0s' || t === '0ms') continue;
                if (t.endsWith('ms')) { const v = parseFloat(t); if (v > m) m = v; }
                else if (t.endsWith('s')) { const v = parseFloat(t) * 1000; if (v > m) m = v; }
              }
              return Math.round(m);
            }
            const offenders = [];
            for (const el of Array.from(document.querySelectorAll('*')).slice(0, 500)) {
              const r = el.getBoundingClientRect();
              if (r.width <= 0 || r.height <= 0) continue;
              const s = window.getComputedStyle(el);
              if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) === 0) continue;
              const animName = (s.animationName || '').trim();
              const animState = (s.animationPlayState || '').trim().toLowerCase();
              const animMs = maxMs(s.animationDuration);
              const transMs = maxMs(s.transitionDuration);
              const transProp = (s.transitionProperty || '').trim().toLowerCase();
              if ((animName && animName !== 'none' && animState === 'running' && animMs > 100) || (transProp !== 'none' && transMs > 250)) {
                if (offenders.length < 8) {
                  offenders.push({
                    tag: el.tagName.toLowerCase(),
                    class_name: typeof el.className === 'string' ? el.className.trim().slice(0, 40) : '',
                    animation_ms: animMs,
                    transition_ms: transMs,
                  });
                }
              }
            }
            return offenders;
          })()`));
                    await page.emulateMedia({ reducedMotion: "no-preference" });
                    const respected = !hadMotionBaseline || unreduced.length === 0;
                    reducedMotionAudit = {
                        tested: true,
                        had_motion_to_reduce: hadMotionBaseline,
                        respected,
                        unreduced_offenders_count: unreduced.length,
                        unreduced_offenders: unreduced,
                    };
                    if (!respected) {
                        autoRedFlags.push(`[${vpName}][REDUCED-MOTION-RESPECT] 开启 prefers-reduced-motion: reduce 后仍有 ${unreduced.length} 个元素持续播放长动画或长过渡未收敛`);
                    }
                }
                catch (err) {
                    reducedMotionAudit = { tested: false, error: String(err) };
                }
                if (telemetry.motion_physics_signals) {
                    telemetry.motion_physics_signals.reduced_motion_audit = reducedMotionAudit;
                }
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
                const reload = torture.reload_persistence_check;
                if (reload?.tested && reload.persisted_after_reload === false) {
                    autoRedFlags.push(`[${vpName}][flow_coherence] 提交创建的新内容在刷新页面（reload）后消失，疑似未做持久化或状态脱节`);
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
