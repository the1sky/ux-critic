/** Static source code AI-slop, aesthetic, motion & theme-token scanner + optional `impeccable detect` CLI bridge. */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const SOURCE_EXTENSIONS = new Set([".tsx", ".jsx", ".ts", ".js", ".vue", ".svelte", ".html", ".css", ".scss"]);
const IGNORE_DIRS = new Set(["node_modules", ".git", "dist", ".next", "build", ".nuxt", ".test-dist", "coverage"]);
const STATIC_RULES = [
    {
        id: "SLOP-PURPLE-GRADIENT",
        track: "ai_slop",
        label: "Tailwind/CSS 紫蓝渐变模板 (purple/violet/indigo gradient)",
        pattern: /(?:from|via|to)-(?:purple|violet|indigo|fuchsia)-\d{3}|linear-gradient\([^)]*(?:#[6789a-f][0-9a-f][4-9a-f][0-9a-f][e-f][0-9a-f]|purple|violet|indigo)/i,
    },
    {
        id: "SLOP-SCALE-HOVER",
        track: "ai_slop",
        label: "千篇一律的 hover:scale-105 卡片浮起动效",
        pattern: /hover:scale-105|scale\(1\.05\)/i,
    },
    {
        id: "SLOP-GLASS-BLUR",
        track: "ai_slop",
        label: "玻璃拟态 backdrop-blur 堆砌",
        pattern: /backdrop-blur(?:-[a-z0-9]+)?|backdrop-filter:\s*blur/i,
    },
    {
        id: "SLOP-NUMBERING",
        track: "ai_slop",
        label: "装饰性 01 // 编号前缀",
        pattern: /\b0[1-9]\s*(?:\/\/|\||—)\s*\S/,
    },
    {
        id: "SLOP-PULSE-LIVE",
        track: "ai_slop",
        label: "疑似装饰性脉冲绿点 / LIVE 徽章",
        pattern: /animate-pulse|animate-ping|>\s*LIVE\s*</,
    },
    {
        id: "SLOP-BUZZWORDS",
        track: "ai_slop",
        label: "高频 AI 营销套话（赋能/闭环/下一代/Seamless/Supercharge 等）",
        pattern: /(?:全面赋能|数字化.*闭环|下一代|无缝集成|重塑未来|智能引擎|\bsupercharge\b|\bunlock the power\b|\bseamless(?:ly)?\b|\brevolutionize\b|\bnext-gen\b|\bgame-changer\b|\bai-powered\b)/i,
    },
    {
        id: "COPY-BOTSPLAINING",
        track: "copy_redundancy",
        label: "疑似 Botsplaining 废话说明（在这里您可以/点击下方即可/Use this page to 等）",
        pattern: /(?:在这里(?:您)?可以|点击(?:下方|此处|按钮)即可|欢迎来到|帮助您(?:快速|高效)|click\s+(?:here|below)\s+to|use\s+this\s+(?:page|section|button|panel)\s+to|get\s+started\s+by\s+clicking)/i,
    },
    {
        id: "FLOW-NOOP-HANDLER",
        track: "flow_coherence",
        label: "疑似空壳交互（空 onClick/onChange 或 inline void(0)/return false）",
        pattern: /(?:on(?:Click|Change|Submit)\s*=\s*\{\s*\(\s*\)\s*=>\s*\{\s*(?:\/\*[\s\S]*?\*\/\s*)?\}\s*\}|onclick\s*=\s*["']\s*(?:void\s*\(\s*0\s*\)|return\s+false;?)\s*["'])/i,
    },
    {
        id: "FLOW-DEAD-HREF",
        track: "flow_coherence",
        label: "疑似死链入口（href='#' / javascript:void(0)）",
        pattern: /\bhref\s*=\s*["'](?:#|javascript:\s*void\s*\(\s*0\s*\);?)["']/i,
    },
    {
        id: "FLOW-TODO-ALERT",
        track: "flow_coherence",
        label: "疑似未落地占位弹窗（TODO / 敬请期待 / 功能开发中）",
        pattern: /alert\s*\([^)]*(?:TODO|FIXME|coming\s+soon|not\s+implemented|未实现|敬请期待|功能开发中)/i,
    },
    {
        id: "AESTHETIC-OUTLINE-NONE",
        track: "aesthetic",
        label: "粗暴移除焦点环 (outline: none / outline-none)",
        pattern: /outline:\s*none|outline-none/i,
    },
];
function walkFiles(dir, out, maxFiles = 200) {
    if (out.length >= maxFiles)
        return;
    let entries;
    try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
    }
    catch {
        return;
    }
    for (const entry of entries) {
        if (out.length >= maxFiles)
            break;
        if (entry.isDirectory()) {
            if (!IGNORE_DIRS.has(entry.name)) {
                walkFiles(path.join(dir, entry.name), out, maxFiles);
            }
        }
        else if (entry.isFile()) {
            const ext = path.extname(entry.name).toLowerCase();
            if (SOURCE_EXTENSIONS.has(ext)) {
                out.push(path.join(dir, entry.name));
            }
        }
    }
}
function stripCssCommentsPreserveLines(css) {
    return css.replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "));
}
function countLinesBefore(text, index) {
    let count = 0;
    for (let i = 0; i < index && i < text.length; i++) {
        if (text.charCodeAt(i) === 10)
            count += 1;
    }
    return count;
}
function extractCssBlocks(loaded) {
    const blocks = [];
    for (const lf of loaded) {
        if (lf.ext === ".css" || lf.ext === ".scss") {
            blocks.push({
                relPath: lf.relPath,
                content: stripCssCommentsPreserveLines(lf.content),
                startLine: 1,
            });
        }
        else if (lf.ext === ".html" || lf.ext === ".vue" || lf.ext === ".svelte") {
            const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
            let m;
            while ((m = styleRe.exec(lf.content)) !== null) {
                const innerOffset = m.index + m[0].indexOf(">") + 1;
                blocks.push({
                    relPath: lf.relPath,
                    content: stripCssCommentsPreserveLines(m[1]),
                    startLine: 1 + countLinesBefore(lf.content, innerOffset),
                });
            }
        }
    }
    return blocks;
}
function parseCssRulesRecursive(css, relPath, baseLine, mediaContext, out) {
    let i = 0;
    const n = css.length;
    while (i < n) {
        while (i < n && /[\s;]/.test(css[i]))
            i++;
        if (i >= n)
            break;
        const headerStart = i;
        while (i < n && css[i] !== "{" && css[i] !== ";")
            i++;
        if (i >= n)
            break;
        if (css[i] === ";") {
            i++;
            continue;
        }
        const header = css.slice(headerStart, i).trim();
        const blockOpen = i;
        let depth = 1;
        i++;
        while (i < n && depth > 0) {
            if (css[i] === "{")
                depth++;
            else if (css[i] === "}")
                depth--;
            i++;
        }
        const body = css.slice(blockOpen + 1, i - 1);
        const line = baseLine + countLinesBefore(css, headerStart);
        if (/^@keyframes\b/i.test(header)) {
            continue;
        }
        if (/^@(?:media|supports|layer)\b/i.test(header)) {
            const innerLine = baseLine + countLinesBefore(css, blockOpen + 1);
            parseCssRulesRecursive(body, relPath, innerLine, `${mediaContext} ${header}`.trim(), out);
            continue;
        }
        if (header.startsWith("@")) {
            continue;
        }
        // If SCSS/CSS nesting contains inner braces, still record direct declarations above nested blocks
        const directBody = body.includes("{") ? body.replace(/[^{};]+\{[\s\S]*?\}/g, "") : body;
        out.push({
            relPath,
            selector: header.replace(/\s+/g, " "),
            body: directBody,
            line,
            mediaContext,
        });
    }
}
function toKebabCase(name) {
    return name
        .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
        .replace(/[\s_]+/g, "-")
        .toLowerCase();
}
function detectHardMountedPanels(loaded, cssRules) {
    const animatedTokens = new Set();
    for (const rule of cssRules) {
        if (/(?:^|;)\s*(?:transition|animation)\s*:/i.test(rule.body)) {
            for (const cls of rule.selector.matchAll(/\.([a-zA-Z0-9_-]+)/g)) {
                animatedTokens.add(cls[1].toLowerCase());
            }
            for (const tag of rule.selector.matchAll(/(?:^|[\s>+~,])([a-z][a-z0-9-]*)\b/gi)) {
                animatedTokens.add(tag[1].toLowerCase());
            }
        }
    }
    const panelTagRe = /^(?:[A-Z][A-Za-z0-9_]*(?:Aside|Drawer|Rail|Modal|Panel|Popover|Sheet|Sidebar|Inspector|Dialog|Dropdown|Collapse)[A-Za-z0-9_]*|aside|dialog)$/;
    const panelPropHintRe = /(?:drawer|panel|sidebar|rail|modal|popover|sheet|inspector|collapsible|dialog)/i;
    const motionPropRe = /(?:transition|animate-|duration-\d|data-transition)/i;
    const out = [];
    const seen = new Set();
    for (const lf of loaded) {
        if (![".tsx", ".jsx", ".ts", ".js"].includes(lf.ext))
            continue;
        // Match `{cond && <Tag ...>}` or `{cond && (\n <Tag ...>)}`
        const hardMountRe = /\{\s*!?[A-Za-z0-9_$.()?[\]!=\s|&]+?&&\s*\(?\s*<([A-Za-z][A-Za-z0-9_.]*)([^>]*?)>/g;
        let m;
        while ((m = hardMountRe.exec(lf.content)) !== null) {
            const tag = m[1];
            const props = m[2] || "";
            if (tag.startsWith("motion."))
                continue;
            const isPanelTag = panelTagRe.test(tag);
            const isPanelContainer = /^(?:div|section|nav|aside)$/i.test(tag) && panelPropHintRe.test(props);
            if (!isPanelTag && !isPanelContainer)
                continue;
            const lineNum = 1 + countLinesBefore(lf.content, m.index);
            const contextStart = Math.max(0, lineNum - 6);
            const precedingCtx = lf.lines.slice(contextStart, lineNum).join("\n");
            if (/AnimatePresence/i.test(precedingCtx))
                continue;
            if (motionPropRe.test(props))
                continue;
            // Check if referenced CSS classes or kebab-case component name have transition/animation in CSS
            const classTokens = [];
            const classMatch = props.match(/className\s*=\s*(?:["'`]([^"'`]+)["'`]|\{[^}]*["'`]([^"'`]+)["'`][^}]*\})/);
            if (classMatch) {
                const rawClasses = (classMatch[1] || classMatch[2] || "").split(/\s+/).filter(Boolean);
                for (const c of rawClasses)
                    classTokens.push(c.toLowerCase());
            }
            classTokens.push(toKebabCase(tag));
            const hasCssTransition = classTokens.some((tok) => animatedTokens.has(tok));
            if (hasCssTransition)
                continue;
            const key = `${lf.relPath}:${lineNum}:${tag}`;
            if (seen.has(key))
                continue;
            seen.add(key);
            const snippet = m[0].replace(/\s+/g, " ").trim().slice(0, 120);
            out.push({
                rule_id: "MOTION-HARD-MOUNT-PANEL",
                code: "missing_transition_motion",
                track: "interaction_feedback",
                label: "条件硬挂载面板/抽屉缺少显隐过渡动效 (missing_transition_motion)",
                file: lf.relPath,
                line: lineNum,
                snippet,
            });
            if (out.length >= 12)
                return out;
        }
    }
    return out;
}
function detectPeerActiveStateSplit(cssRules) {
    const activeMarkerRe = /(?:\.is-active\b|\.active\b|\[aria-current\s*=\s*["']?page["']?\]|\[data-active\s*=\s*["']?true["']?\]|\[data-state\s*=\s*["']?active["']?\])/i;
    const containerKeywords = ["sidebar", "sidenav", "rail", "aside", "nav", "menu", "drawer", "topbar"];
    const extractDecl = (body, propRe) => {
        const m = body.match(propRe);
        return m ? m[1].replace(/\s+/g, " ").trim().toLowerCase() : "";
    };
    const buckets = new Map();
    for (const rule of cssRules) {
        const selectors = rule.selector.split(",").map((s) => s.trim()).filter(Boolean);
        for (const sel of selectors) {
            if (!activeMarkerRe.test(sel))
                continue;
            const bg = extractDecl(rule.body, /(?:^|;)\s*background-color\s*:\s*([^;]+)/i) ||
                extractDecl(rule.body, /(?:^|;)\s*background\s*:\s*([^;]+)/i);
            const border = extractDecl(rule.body, /(?:^|;)\s*border-color\s*:\s*([^;]+)/i) ||
                extractDecl(rule.body, /(?:^|;)\s*border\s*:\s*([^;]+)/i);
            if (!bg && !border)
                continue;
            let themeScope = "default";
            if (/\[data-theme\s*=\s*["']?dark["']?\]|\.dark\b|prefers-color-scheme:\s*dark/i.test(`${sel} ${rule.mediaContext}`)) {
                themeScope = "dark";
            }
            else if (/\[data-theme\s*=\s*["']?light["']?\]|\.light\b|prefers-color-scheme:\s*light/i.test(`${sel} ${rule.mediaContext}`)) {
                themeScope = "light";
            }
            const lowerSel = sel.toLowerCase();
            let containerKey = "";
            for (const kw of containerKeywords) {
                if (lowerSel.includes(kw)) {
                    containerKey = kw;
                    break;
                }
            }
            if (!containerKey)
                continue;
            const baseSelector = sel
                .replace(/\[data-theme\s*=\s*["']?(?:dark|light)["']?\]\s*/gi, "")
                .replace(/\.(?:dark|light)\s+/gi, "")
                .replace(activeMarkerRe, "")
                .replace(/\s+/g, " ")
                .trim();
            const signature = `bg=${bg || "(none)"} | border=${border || "(none)"}`;
            const bucketKey = `${themeScope}::${containerKey}`;
            const list = buckets.get(bucketKey) ?? [];
            list.push({
                selector: sel,
                baseSelector: baseSelector || sel,
                bg,
                border,
                signature,
                relPath: rule.relPath,
                line: rule.line,
            });
            buckets.set(bucketKey, list);
        }
    }
    const out = [];
    for (const [bucketKey, entries] of buckets.entries()) {
        const distinctSelectors = new Map();
        for (const e of entries) {
            if (!distinctSelectors.has(e.baseSelector)) {
                distinctSelectors.set(e.baseSelector, e);
            }
        }
        if (distinctSelectors.size < 2)
            continue;
        const uniqueEntries = Array.from(distinctSelectors.values());
        const uniqueSigs = new Set(uniqueEntries.map((e) => e.signature));
        if (uniqueSigs.size < 2)
            continue;
        const [themeScope, containerKey] = bucketKey.split("::");
        const first = uniqueEntries[0];
        const second = uniqueEntries.find((e) => e.signature !== first.signature) ?? uniqueEntries[1];
        out.push({
            rule_id: "THEME-ACTIVE-STATE-SPLIT",
            code: "peer_active_state_split",
            track: "aesthetic",
            label: `同容器 (${containerKey}/${themeScope}) 相邻选中态样式体系分裂`,
            file: second.relPath,
            line: second.line,
            snippet: `${first.selector} [${first.signature}] vs ${second.selector} [${second.signature}]`.slice(0, 180),
        });
        if (out.length >= 8)
            break;
    }
    return out;
}
function detectUndefinedCssTokens(loaded, cssBlocks) {
    const definedTokens = new Set();
    // 1. Collect all CSS custom properties defined anywhere in CSS blocks
    for (const blk of cssBlocks) {
        for (const m of blk.content.matchAll(/(?:^|[;{\s])(--[a-zA-Z0-9_-]+)\s*:/gm)) {
            definedTokens.add(m[1]);
        }
    }
    // Also collect JS/TS dynamic CSS variable definitions (e.g. setProperty('--foo', ...) or '--foo': ...)
    for (const lf of loaded) {
        if (![".ts", ".tsx", ".js", ".jsx", ".vue", ".svelte"].includes(lf.ext))
            continue;
        for (const m of lf.content.matchAll(/(?:setProperty\(\s*["'](--[a-zA-Z0-9_-]+)["']|["'](--[a-zA-Z0-9_-]+)["']\s*:)/g)) {
            const tok = m[1] || m[2];
            if (tok)
                definedTokens.add(tok);
        }
    }
    const ignoredPrefixes = ["--tw-", "--radix-", "--next-", "--webkit-", "--sb-"];
    const out = [];
    const seen = new Set();
    const scanTextForFallbacks = (text, relPath, startLine) => {
        const varFallbackRe = /var\(\s*(--[a-zA-Z0-9_-]+)\s*,\s*([^)]+)\)/g;
        let m;
        while ((m = varFallbackRe.exec(text)) !== null) {
            const token = m[1];
            const fallback = m[2].trim();
            if (ignoredPrefixes.some((p) => token.startsWith(p)))
                continue;
            if (definedTokens.has(token))
                continue;
            const dedupKey = `${relPath}:${token}`;
            if (seen.has(dedupKey))
                continue;
            seen.add(dedupKey);
            const line = startLine + countLinesBefore(text, m.index);
            out.push({
                rule_id: "THEME-UNDEFINED-CSS-TOKEN",
                code: "undefined_css_token_fallback",
                track: "aesthetic",
                label: `未定义 CSS Token 静默回退（${token} 全仓零定义，暗/浅主题切换可能对比度失效）`,
                file: relPath,
                line,
                snippet: `var(${token}, ${fallback})`.slice(0, 120),
            });
            if (out.length >= 12)
                return;
        }
    };
    for (const blk of cssBlocks) {
        scanTextForFallbacks(blk.content, blk.relPath, blk.startLine);
        if (out.length >= 12)
            break;
    }
    if (out.length < 12) {
        for (const lf of loaded) {
            if ([".tsx", ".jsx", ".html"].includes(lf.ext)) {
                scanTextForFallbacks(lf.content, lf.relPath, 1);
                if (out.length >= 12)
                    break;
            }
        }
    }
    return out;
}
function buildKeepProtectionMap(loaded) {
    const protectedLinesByFile = new Map();
    const markers = [];
    const startRe = /(?:\/\*|\/\/)\s*ux-critic-(?:keep|ignore)-start(?:\s*[:：-]\s*([^*\/\n]+))?/i;
    const endRe = /(?:\/\*|\/\/)\s*ux-critic-(?:keep|ignore)-end/i;
    const singleRe = /(?:\/\*|\/\/)\s*ux-critic-(?:keep|ignore)(?!-(?:start|end))(?:\s*[:：-]\s*([^*\/\n]+))?/i;
    const attrRe = /\bdata-ux-keep(?:\s*=\s*["']([^"']*)["'])?/i;
    for (const lf of loaded) {
        const protectedSet = new Set();
        let inBlock = false;
        for (let i = 0; i < lf.lines.length; i++) {
            const lineNum = i + 1;
            const lineText = lf.lines[i];
            const trimmed = lineText.trim();
            const sm = lineText.match(startRe);
            if (sm) {
                inBlock = true;
                protectedSet.add(lineNum);
                markers.push({
                    file: lf.relPath,
                    line: lineNum,
                    reason: (sm[1] || "").trim() || "ux-critic-keep-start 创意保护区",
                });
                continue;
            }
            if (endRe.test(lineText)) {
                protectedSet.add(lineNum);
                inBlock = false;
                continue;
            }
            if (inBlock) {
                protectedSet.add(lineNum);
                continue;
            }
            const singleMatch = lineText.match(singleRe);
            if (singleMatch) {
                protectedSet.add(lineNum);
                // If directive sits on its own comment line, protect the following line too!
                const codeBeforeComment = trimmed.replace(/(?:\/\*[\s\S]*?\*\/|\/\/.*)$/, "").trim();
                if (!codeBeforeComment && lineNum < lf.lines.length) {
                    protectedSet.add(lineNum + 1);
                }
                markers.push({
                    file: lf.relPath,
                    line: lineNum,
                    reason: (singleMatch[1] || "").trim() || "ux-critic-keep 创意保护",
                });
                continue;
            }
            const attrMatch = lineText.match(attrRe);
            if (attrMatch) {
                protectedSet.add(lineNum);
                markers.push({
                    file: lf.relPath,
                    line: lineNum,
                    reason: (attrMatch[1] || "").trim() || "data-ux-keep 创意保护",
                });
            }
        }
        if (protectedSet.size > 0) {
            protectedLinesByFile.set(lf.relPath, protectedSet);
        }
    }
    return { protectedLinesByFile, markers };
}
function detectTokenEscapes(loaded, cssBlocks, cssRules, protectedLinesByFile) {
    const isProtected = (relPath, line) => Boolean(protectedLinesByFile.get(relPath)?.has(line));
    const definedTokens = new Set();
    let tokenUsagesCount = 0;
    for (const blk of cssBlocks) {
        for (const m of blk.content.matchAll(/(?:^|[;{\s])(--[a-zA-Z0-9_-]+)\s*:/gm)) {
            definedTokens.add(m[1]);
        }
        for (const _ of blk.content.matchAll(/\bvar\(\s*--[a-zA-Z0-9_-]+/g)) {
            tokenUsagesCount += 1;
        }
    }
    for (const lf of loaded) {
        if ([".tsx", ".jsx", ".ts", ".js", ".vue", ".svelte", ".html"].includes(lf.ext)) {
            for (const _ of lf.content.matchAll(/\bvar\(\s*--[a-zA-Z0-9_-]+/g)) {
                tokenUsagesCount += 1;
            }
            // Count semantic Tailwind token utility classes (excluding arbitrary-[...] and shadow-2xl)
            for (const m of lf.content.matchAll(/(?:^|[\s"'`:])(?:bg|text|border|ring|p|px|py|pt|pr|pb|pl|m|mx|my|gap|rounded|shadow)-[a-z0-9]+(?:-[a-z0-9]+)?(?=$|[\s"'`])/g)) {
                const cls = m[0].trim();
                if (!cls.includes("[") && !cls.endsWith("shadow-2xl")) {
                    tokenUsagesCount += 1;
                }
            }
        }
    }
    const tokenDefFileRe = /(?:^|[/_-])(?:tokens?|themes?|variables?|palette|colors?)\.(?:css|scss)$/i;
    const visualColorPropRe = /^(?:color|background|background-color|border|border-color|border-top|border-right|border-bottom|border-left|outline|outline-color|fill|stroke|caret-color|accent-color)$/i;
    const matches = [];
    const breakdown = {
        hardcoded_hex_color: 0,
        tailwind_arbitrary_value: 0,
        heavy_diffuse_shadow: 0,
    };
    let totalEscapes = 0;
    const pushEscape = (code, label, file, line, snippet) => {
        totalEscapes += 1;
        breakdown[code] += 1;
        if (matches.length < 30) {
            matches.push({
                rule_id: "TOKEN-ESCAPE-VIOLATION",
                code,
                track: "design_governance",
                label,
                file,
                line,
                snippet: snippet.slice(0, 120),
            });
        }
    };
    // 1. Scan CSS component rules for hardcoded hex colors & heavy diffuse box-shadows
    for (const rule of cssRules) {
        if (tokenDefFileRe.test(rule.relPath))
            continue;
        if (isProtected(rule.relPath, rule.line))
            continue;
        const isRootThemeDefOnly = /^(?::root|html|\[data-theme[^\]]*\]|\.dark|\.light|@theme)(?:\s*,\s*(?::root|html|\[data-theme[^\]]*\]|\.dark|\.light))*$/i.test(rule.selector.trim());
        const decls = rule.body.split(";");
        let offsetInBody = 0;
        for (const rawDecl of decls) {
            const decl = rawDecl.trim();
            const declLine = rule.line + countLinesBefore(rule.body, offsetInBody);
            offsetInBody += rawDecl.length + 1;
            if (!decl || !decl.includes(":"))
                continue;
            if (isProtected(rule.relPath, declLine))
                continue;
            const colonIdx = decl.indexOf(":");
            const prop = decl.slice(0, colonIdx).trim();
            const val = decl.slice(colonIdx + 1).trim();
            // Custom property declarations (--foo: #hex) are valid token definitions, never escapes!
            if (prop.startsWith("--"))
                continue;
            // Strip var(--token, fallback) before checking bare hex so fallback colors aren't double-counted
            const valWithoutVar = val.replace(/var\(\s*--[a-zA-Z0-9_-]+(?:\s*,\s*[^)]+)?\)/g, "");
            if (!isRootThemeDefOnly && visualColorPropRe.test(prop)) {
                const hexMatch = valWithoutVar.match(/#[0-9a-fA-F]{3,8}\b/);
                if (hexMatch) {
                    pushEscape("hardcoded_hex_color", `绕过 Design Token 硬编码色值 (${hexMatch[0]})`, rule.relPath, declLine, `${rule.selector} { ${prop}: ${val} }`);
                }
            }
            if (/^box-shadow$/i.test(prop)) {
                // Detect heavy diffuse shadow blur radius >= 36px (e.g. `0 25px 50px ...` or `0px 25px 50px ...`)
                const shadowMatch = valWithoutVar.match(/-?\d+(?:\.\d+)?(?:px)?\s+-?\d+(?:\.\d+)?(?:px)?\s+(\d+(?:\.\d+)?)px/i);
                if (shadowMatch && Number.parseFloat(shadowMatch[1]) >= 36) {
                    pushEscape("heavy_diffuse_shadow", `重度弥散阴影逃逸 (blur=${shadowMatch[1]}px ≥ 36px)`, rule.relPath, declLine, `${rule.selector} { box-shadow: ${val} }`);
                }
            }
        }
    }
    // 2. Scan JSX/TSX/HTML/Vue/Svelte for Tailwind arbitrary values, shadow-2xl, and inline hex styles
    const twArbitraryRe = /(?:^|[\s"'`:])((?:p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y|space-x|space-y|text|bg|border|ring|fill|stroke|rounded|w|h|min-w|max-w|min-h|max-h|shadow|leading|tracking)-\[([^\]]+)\])/g;
    const twHeavyShadowRe = /(?:^|[\s"'`:])(shadow-2xl)(?=$|[\s"'`])/;
    const inlineJsxStyleRe = /\bstyle\s*=\s*\{\{([^}]+)\}\}/g;
    const inlineHtmlStyleRe = /\bstyle\s*=\s*["']([^"']+)["']/g;
    for (const lf of loaded) {
        if (![".tsx", ".jsx", ".ts", ".js", ".vue", ".svelte", ".html"].includes(lf.ext))
            continue;
        for (let i = 0; i < lf.lines.length; i++) {
            if (isProtected(lf.relPath, i + 1))
                continue;
            const lineText = lf.lines[i];
            const trimmed = lineText.trim();
            if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*"))
                continue;
            // 2a. Tailwind arbitrary values (skipping token-backed `bg-[var(--...)]`)
            twArbitraryRe.lastIndex = 0;
            let am;
            while ((am = twArbitraryRe.exec(lineText)) !== null) {
                const fullCls = am[1];
                const inner = am[2].trim();
                if (/^var\(\s*--/i.test(inner))
                    continue; // var(--token) is valid token usage!
                if (/^(?:#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\(|\d+(?:\.\d+)?(?:px|rem|em)|0_)/i.test(inner)) {
                    pushEscape("tailwind_arbitrary_value", `Tailwind 任意魔法值逃逸 (${fullCls})`, lf.relPath, i + 1, trimmed);
                }
            }
            // 2b. Heavy diffuse Tailwind shadow-2xl
            if (twHeavyShadowRe.test(lineText)) {
                pushEscape("heavy_diffuse_shadow", "重度弥散阴影逃逸 (shadow-2xl)", lf.relPath, i + 1, trimmed);
            }
            // 2c. Inline style hardcoded hex colors
            inlineJsxStyleRe.lastIndex = 0;
            let sm;
            while ((sm = inlineJsxStyleRe.exec(lineText)) !== null) {
                const cleaned = sm[1].replace(/var\(\s*--[a-zA-Z0-9_-]+(?:\s*,\s*[^)]+)?\)/g, "");
                const hm = cleaned.match(/#[0-9a-fA-F]{3,8}\b/);
                if (hm) {
                    pushEscape("hardcoded_hex_color", `内联样式硬编码色值逃逸 (${hm[0]})`, lf.relPath, i + 1, trimmed);
                }
            }
            inlineHtmlStyleRe.lastIndex = 0;
            while ((sm = inlineHtmlStyleRe.exec(lineText)) !== null) {
                const cleaned = sm[1].replace(/var\(\s*--[a-zA-Z0-9_-]+(?:\s*,\s*[^)]+)?\)/g, "");
                const hm = cleaned.match(/#[0-9a-fA-F]{3,8}\b/);
                if (hm) {
                    pushEscape("hardcoded_hex_color", `内联样式硬编码色值逃逸 (${hm[0]})`, lf.relPath, i + 1, trimmed);
                }
            }
        }
    }
    const denom = Math.max(1, tokenUsagesCount + totalEscapes);
    const escapeRatePct = totalEscapes === 0 ? 0 : Math.round((totalEscapes / denom) * 1000) / 10;
    const verdict = totalEscapes === 0
        ? "clean"
        : totalEscapes >= 10 || escapeRatePct > 35
            ? "severe_escape"
            : totalEscapes >= 4 || escapeRatePct >= 15
                ? "drifting"
                : "minor_drift";
    return {
        matches,
        governance: {
            defined_css_tokens_count: definedTokens.size,
            token_usages_count: tokenUsagesCount,
            token_escape_count: totalEscapes,
            token_escape_rate_pct: escapeRatePct,
            escape_breakdown: breakdown,
            verdict,
        },
    };
}
function tryImpeccableDetect(srcDir) {
    // Check local node_modules/.bin/impeccable or global `impeccable` binary (never downloads over network!)
    const candidates = [
        path.join(srcDir, "node_modules", ".bin", "impeccable"),
        path.join(process.cwd(), "node_modules", ".bin", "impeccable"),
        "impeccable",
    ];
    for (const bin of candidates) {
        if (bin !== "impeccable" && !fs.existsSync(bin))
            continue;
        const probe = spawnSync(bin, ["detect", srcDir], { encoding: "utf-8", timeout: 15000 });
        if (probe.error)
            continue;
        let parsed = null;
        try {
            parsed = JSON.parse(probe.stdout);
        }
        catch {
            parsed = null;
        }
        return {
            available: true,
            binary: bin,
            exit_code: probe.status,
            parsed_output: parsed,
            raw_output: parsed ? undefined : (probe.stdout || probe.stderr || "").slice(0, 4000),
        };
    }
    return {
        available: false,
        note: "本机未检测到 `impeccable` CLI，已自动使用 ux-critic 内置静态扫描器。若需联动 Impeccable 源码检测，可安装 `pbakaus/impeccable`。",
    };
}
export function runCodeDetect(srcDir) {
    const resolved = path.resolve(srcDir);
    if (!fs.existsSync(resolved)) {
        throw new Error(`Source path not found: ${resolved}`);
    }
    const stat = fs.statSync(resolved);
    const files = [];
    if (stat.isFile()) {
        files.push(resolved);
    }
    else {
        walkFiles(resolved, files);
    }
    const loadedFiles = [];
    for (const file of files) {
        try {
            const content = fs.readFileSync(file, "utf-8");
            loadedFiles.push({
                file,
                relPath: path.relative(resolved, file) || path.basename(file),
                ext: path.extname(file).toLowerCase(),
                content,
                lines: content.split(/\r?\n/),
            });
        }
        catch {
            continue;
        }
    }
    const { protectedLinesByFile, markers: protectedCreativeMarkers } = buildKeepProtectionMap(loadedFiles);
    const lineMatches = [];
    for (const lf of loadedFiles) {
        const fileProtected = protectedLinesByFile.get(lf.relPath);
        for (let i = 0; i < lf.lines.length; i++) {
            const lineText = lf.lines[i];
            const lineProtected = Boolean(fileProtected?.has(i + 1));
            for (const rule of STATIC_RULES) {
                // Respect ux-critic-keep / data-ux-keep for stylistic AI-slop rules, NEVER silence functional/a11y bugs!
                if (lineProtected && rule.track === "ai_slop")
                    continue;
                if (rule.pattern.test(lineText)) {
                    lineMatches.push({
                        rule_id: rule.id,
                        track: rule.track,
                        label: rule.label,
                        file: lf.relPath,
                        line: i + 1,
                        snippet: lineText.trim().slice(0, 120),
                    });
                    if (lineMatches.length >= 45)
                        break;
                }
            }
            if (lineMatches.length >= 45)
                break;
        }
        if (lineMatches.length >= 45)
            break;
    }
    // Cross-file structural analyzers (motion, peer active-state parity, undefined CSS tokens, token escape governance)
    const cssBlocks = extractCssBlocks(loadedFiles);
    const cssRules = [];
    for (const blk of cssBlocks) {
        parseCssRulesRecursive(blk.content, blk.relPath, blk.startLine, "", cssRules);
    }
    const tokenEscapeResult = detectTokenEscapes(loadedFiles, cssBlocks, cssRules, protectedLinesByFile);
    const structuralMatches = [
        ...detectHardMountedPanels(loadedFiles, cssRules),
        ...detectPeerActiveStateSplit(cssRules),
        ...detectUndefinedCssTokens(loadedFiles, cssBlocks),
        ...tokenEscapeResult.matches,
    ];
    // Prioritize structural findings so they are never truncated out by noisy line matches
    const matches = [...structuralMatches, ...lineMatches];
    const rootDir = stat.isDirectory() ? resolved : path.dirname(resolved);
    const hasDesignMd = fs.existsSync(path.join(rootDir, "DESIGN.md")) ||
        fs.existsSync(path.join(process.cwd(), "DESIGN.md"));
    const impeccableResult = tryImpeccableDetect(resolved);
    const byRule = {};
    for (const m of matches) {
        byRule[m.rule_id] = (byRule[m.rule_id] || 0) + 1;
    }
    return {
        target_path: resolved,
        files_scanned: loadedFiles.length,
        has_design_md: hasDesignMd,
        protected_creative_markers_count: protectedCreativeMarkers.length,
        protected_creative_markers: protectedCreativeMarkers.slice(0, 20),
        builtin_static_findings_count: matches.length,
        counts_by_rule: byRule,
        token_governance: tokenEscapeResult.governance,
        matches: matches.slice(0, 60),
        impeccable_cli: impeccableResult,
    };
}
