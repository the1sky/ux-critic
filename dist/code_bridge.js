/** Static source code AI-slop & aesthetic scanner + optional `impeccable detect` CLI bridge. */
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
    const matches = [];
    for (const file of files) {
        let content;
        try {
            content = fs.readFileSync(file, "utf-8");
        }
        catch {
            continue;
        }
        const lines = content.split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
            const lineText = lines[i];
            for (const rule of STATIC_RULES) {
                if (rule.pattern.test(lineText)) {
                    matches.push({
                        rule_id: rule.id,
                        track: rule.track,
                        label: rule.label,
                        file: path.relative(resolved, file) || path.basename(file),
                        line: i + 1,
                        snippet: lineText.trim().slice(0, 120),
                    });
                    if (matches.length >= 60)
                        break;
                }
            }
            if (matches.length >= 60)
                break;
        }
        if (matches.length >= 60)
            break;
    }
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
        files_scanned: files.length,
        has_design_md: hasDesignMd,
        builtin_static_findings_count: matches.length,
        counts_by_rule: byRule,
        matches: matches.slice(0, 40),
        impeccable_cli: impeccableResult,
    };
}
