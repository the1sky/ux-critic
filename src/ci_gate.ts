/** PR / CI Design Governance & UX Regression Gate (`ux-critic ci`). */

import fs from "node:fs";
import path from "node:path";
import { runCodeDetect, StaticMatch, TokenGovernanceSummary } from "./code_bridge.js";
import { computeFrameDiff, FrameDiffResult } from "./visual_probes.js";
import { runWebProbe } from "./web_driver.js";

export type CiFailOnPolicy = "high" | "any" | "none";

export interface CiGateOptions {
  url?: string;
  baseUrl?: string;
  src?: string;
  baseSrc?: string;
  baseReportPath?: string;
  viewports: string[];
  runTorture: boolean;
  waitMs: number;
  workDir: string;
  failOn: CiFailOnPolicy;
  maxTokenEscapeRate?: number;
  maxTokenEscapes?: number;
  maxVisualDiffPct: number;
  failOnVisualDiff: boolean;
  commentOut?: string;
  jsonOut?: string;
}

export interface CiVisualDiffEntry {
  viewport: string;
  base_image: string;
  head_image: string;
  diff_image: string | null;
  changed_pixels: number;
  total_pixels: number;
  changed_pct: number;
  exceeds_threshold: boolean;
}

export interface CiBlockingIssue {
  source: "web" | "static" | "token_governance" | "visual_diff";
  rule_id: string;
  severity: "HIGH" | "MEDIUM";
  message: string;
  location?: string;
  is_new: boolean;
}

export interface CiGateResult {
  passed: boolean;
  exit_code: number;
  fail_on: CiFailOnPolicy;
  has_baseline: boolean;
  summary: {
    blocking_issues_count: number;
    new_red_flags_count: number;
    resolved_red_flags_count: number;
    total_head_red_flags: number;
    static_findings_count: number;
    new_static_findings_count: number;
    token_escape_count: number;
    token_escape_rate_pct: number;
    token_escape_delta: number | null;
    max_visual_diff_pct_observed: number | null;
  };
  blocking_issues: CiBlockingIssue[];
  preexisting_issues_count: number;
  web_delta: {
    head_red_flags: string[];
    base_red_flags: string[];
    new_red_flags: string[];
    resolved_red_flags: string[];
  };
  visual_diffs: CiVisualDiffEntry[];
  token_governance: TokenGovernanceSummary | null;
  static_matches_sample: StaticMatch[];
  pr_comment_markdown: string;
  written_files: {
    comment_out: string | null;
    json_out: string | null;
  };
}

export const GITHUB_WORKFLOW_TEMPLATE = `name: UX Critic PR Gate

on:
  pull_request:
    branches: [main, master]

permissions:
  contents: read
  pull-requests: write

jobs:
  ux-critic-gate:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout PR code
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: "22"

      - name: Install ux-critic
        run: npm install -g github:the1sky/ux-critic

      # Optional: uncomment if running live URL Playwright checks without system Chrome
      # - name: Install Playwright Chromium
      #   run: npx playwright install chromium

      # Tip: Start your preview server or pass your preview URL + base URL below.
      # For static Design Token & code-only governance, --src alone works out of the box!
      - name: Run ux-critic CI gate
        id: ux_critic
        continue-on-error: true
        run: |
          ux-critic ci \\
            --src ./src \\
            --fail-on high \\
            --max-token-escape-rate 20 \\
            --comment-out ux-critic-pr-comment.md \\
            --json-out ux-critic-ci.json
          # To include live visual diff & runtime UX checks against base branch:
          #   --url http://localhost:3000 \\
          #   --base-url https://staging.example.com

      - name: Upsert Sticky PR Comment
        if: always() && hashFiles('ux-critic-pr-comment.md') != ''
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            const body = fs.readFileSync('ux-critic-pr-comment.md', 'utf8');
            const marker = '<!-- ux-critic-ci-comment -->';
            const { data: comments } = await github.rest.issues.listComments({
              owner: context.repo.owner,
              repo: context.repo.repo,
              issue_number: context.issue.number,
            });
            const existing = comments.find((c) => c.body && c.body.includes(marker));
            if (existing) {
              await github.rest.issues.updateComment({
                owner: context.repo.owner,
                repo: context.repo.repo,
                comment_id: existing.id,
                body,
              });
            } else {
              await github.rest.issues.createComment({
                owner: context.repo.owner,
                repo: context.repo.repo,
                issue_number: context.issue.number,
                body,
              });
            }

      - name: Upload UX Critic CI artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: ux-critic-ci-report
          path: |
            ux-critic-ci.json
            ux-critic-pr-comment.md
            .ux-critic-ci/
          if-no-files-found: ignore

      - name: Enforce Gate Status
        if: steps.ux_critic.outcome == 'failure'
        run: exit 1
`;

export function writeWorkflowTemplate(
  targetPath = ".github/workflows/ux-critic.yml",
  force = false,
): { path: string; created: boolean; already_existed: boolean } {
  const resolved = path.resolve(targetPath);
  const exists = fs.existsSync(resolved);
  if (exists && !force) {
    return { path: resolved, created: false, already_existed: true };
  }
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, GITHUB_WORKFLOW_TEMPLATE, "utf-8");
  return { path: resolved, created: true, already_existed: exists };
}

const HIGH_RISK_WEB_FLAG_PATTERNS: Array<{ rule_id: string; re: RegExp }> = [
  { rule_id: "UX-HORIZONTAL-OVERFLOW", re: /水平溢出|横向溢出/ },
  { rule_id: "UX-RUNTIME-ERROR", re: /运行时异常/ },
  { rule_id: "UX-FROZEN-SUBMIT", re: /点击假死|视觉变化 <0\.15%/ },
  { rule_id: "UX-DOUBLE-SUBMIT", re: /重复提交隐患/ },
  { rule_id: "FLOW-RELOAD-DATA-LOSS", re: /刷新页面（reload）后消失/ },
  { rule_id: "REDUCED-MOTION-RESPECT", re: /\[REDUCED-MOTION-RESPECT\]/ },
  { rule_id: "AI-GUARDRAIL-MISSING", re: /\[AI-GUARDRAIL-MISSING\]/ },
  { rule_id: "STREAMING-CLS", re: /\[STREAMING-CLS\]/ },
];

const HIGH_RISK_STATIC_RULES = new Set([
  "THEME-UNDEFINED-CSS-TOKEN",
  "FLOW-NOOP-HANDLER",
  "FLOW-TODO-ALERT",
  "FLOW-DEAD-HREF",
]);

function matchWebFlagRule(flag: string): { rule_id: string; highRisk: boolean } {
  for (const item of HIGH_RISK_WEB_FLAG_PATTERNS) {
    if (item.re.test(flag)) {
      return { rule_id: item.rule_id, highRisk: true };
    }
  }
  const tagMatch = flag.match(/\[([A-Z0-9_-]{4,})\]/);
  return { rule_id: tagMatch ? tagMatch[1] : "UX-WEB-RED-FLAG", highRisk: false };
}

function staticFingerprint(m: StaticMatch): string {
  return `${m.rule_id}::${m.file}::${m.snippet.trim()}`;
}

function renderPrCommentMarkdown(result: Omit<CiGateResult, "pr_comment_markdown" | "written_files">): string {
  const lines: string[] = [];
  lines.push("<!-- ux-critic-ci-comment -->");
  lines.push(
    result.passed
      ? "## ✅ UX Critic PR Gate — PASSED"
      : "## ❌ UX Critic PR Gate — BLOCKED",
  );
  lines.push("");
  lines.push(
    `- **门禁策略 (\`--fail-on\`)**: \`${result.fail_on}\` · **基线对比**: ${result.has_baseline ? "✅ 已开启（仅阻断本 PR 新增高危问题）" : "单分支全量检查"}`,
  );
  lines.push("");

  lines.push("| 指标 | 实测结果 |");
  lines.push("| :--- | :--- |");
  lines.push(`| **阻断级违例 (Blocking Issues)** | ${result.summary.blocking_issues_count} 条 |`);
  lines.push(
    `| **运行时 UX 红旗** | 当前 ${result.summary.total_head_red_flags} 条${result.has_baseline ? `（新增 +${result.summary.new_red_flags_count} / 已修复 -${result.summary.resolved_red_flags_count}）` : ""} |`,
  );
  if (result.token_governance) {
    const tg = result.token_governance;
    const deltaStr =
      result.summary.token_escape_delta === null
        ? ""
        : result.summary.token_escape_delta > 0
          ? `（较基线 +${result.summary.token_escape_delta}）`
          : result.summary.token_escape_delta < 0
            ? `（较基线 ${result.summary.token_escape_delta}）`
            : "（较基线持平）";
    lines.push(
      `| **Design Token 逃逸率** | **${tg.token_escape_rate_pct}%**（${tg.token_escape_count} 处逃逸 / ${tg.token_usages_count} 处 Token 使用 · \`${tg.verdict}\`）${deltaStr} |`,
    );
  }
  if (result.visual_diffs.length > 0) {
    const vdSummary = result.visual_diffs
      .map((v) => `${v.viewport}: ${v.changed_pct}%${v.exceeds_threshold ? " ⚠️" : ""}`)
      .join(" · ");
    lines.push(`| **视觉截图像素差异 (vs Base)** | ${vdSummary} |`);
  }
  lines.push("");

  if (result.blocking_issues.length > 0) {
    lines.push("### 🚨 阻断合并的高危 UX / Design Token 违例");
    lines.push("");
    lines.push("| 来源 | 规则 ID | 位置 | 问题描述 |");
    lines.push("| :--- | :--- | :--- | :--- |");
    for (const issue of result.blocking_issues.slice(0, 20)) {
      lines.push(
        `| \`${issue.source}\` | \`${issue.rule_id}\` | ${issue.location ? `\`${issue.location.replaceAll("|", "/")}\`` : "—"} | ${issue.message.replaceAll("|", "/")} |`,
      );
    }
    lines.push("");
  } else {
    lines.push("> ✨ 未发现触发门禁阻断的新增高危 UX 或 Design Token 违例。");
    lines.push("");
  }

  if (result.token_governance && result.token_governance.token_escape_count > 0) {
    const b = result.token_governance.escape_breakdown;
    lines.push("### 🎨 Design Token 逃逸明细（`TOKEN-ESCAPE-VIOLATION`）");
    lines.push("");
    lines.push(
      `- 硬编码色值 (` +
        "`hardcoded_hex_color`" +
        `): **${b.hardcoded_hex_color}** · Tailwind 魔法任意值 (` +
        "`tailwind_arbitrary_value`" +
        `): **${b.tailwind_arbitrary_value}** · 重度弥散阴影 (` +
        "`heavy_diffuse_shadow`" +
        `): **${b.heavy_diffuse_shadow}**`,
    );
    const escapeSamples = result.static_matches_sample.filter((m) => m.rule_id === "TOKEN-ESCAPE-VIOLATION").slice(0, 10);
    if (escapeSamples.length > 0) {
      lines.push("");
      lines.push("| 文件:行号 | 类型 | 片段 |");
      lines.push("| :--- | :--- | :--- |");
      for (const s of escapeSamples) {
        lines.push(
          `| \`${s.file}:${s.line}\` | \`${s.code ?? "token_escape"}\` | \`${s.snippet.replaceAll("|", "/").replaceAll("`", "'")}\` |`,
        );
      }
    }
    lines.push("");
  }

  if (result.web_delta.resolved_red_flags.length > 0) {
    lines.push("### 🎉 本次 PR 修复的已有体验红旗");
    lines.push("");
    for (const f of result.web_delta.resolved_red_flags.slice(0, 10)) {
      lines.push(`- ~~${f}~~`);
    }
    lines.push("");
  }

  if (result.preexisting_issues_count > 0) {
    lines.push(
      `<details><summary>ℹ️ 已忽略 ${result.preexisting_issues_count} 条基线分支原本存在的历史问题（不阻断本次 PR）</summary>\n\n建议后续单独清理历史债。\n</details>`,
    );
    lines.push("");
  }

  lines.push("<sub>Generated by <strong>ux-critic ci</strong> — Design Governance & UX Regression Gate</sub>");
  return lines.join("\n");
}

export async function runCiGate(opts: CiGateOptions): Promise<CiGateResult> {
  if (!opts.url && !opts.src) {
    throw new Error("`ux-critic ci` requires at least one of `--url <target>` or `--src <path>` (or `--init-workflow`).");
  }

  fs.mkdirSync(opts.workDir, { recursive: true });
  const headFramesDir = path.join(opts.workDir, "head_frames");
  const baseFramesDir = path.join(opts.workDir, "base_frames");
  const diffFramesDir = path.join(opts.workDir, "diff_frames");

  let headWeb: Record<string, any> | null = null;
  let baseWeb: Record<string, any> | null = null;

  if (opts.url) {
    headWeb = await runWebProbe({
      url: opts.url,
      framesDir: headFramesDir,
      viewports: opts.viewports,
      runTorture: opts.runTorture,
      waitMs: opts.waitMs,
    });
  }
  if (opts.baseUrl) {
    baseWeb = await runWebProbe({
      url: opts.baseUrl,
      framesDir: baseFramesDir,
      viewports: opts.viewports,
      runTorture: opts.runTorture,
      waitMs: opts.waitMs,
    });
  }

  let headCode: Record<string, any> | null = null;
  let baseCode: Record<string, any> | null = null;
  if (opts.src) {
    headCode = runCodeDetect(opts.src);
  }
  if (opts.baseSrc) {
    baseCode = runCodeDetect(opts.baseSrc);
  }

  let baseReportData: Record<string, any> | null = null;
  if (opts.baseReportPath && fs.existsSync(opts.baseReportPath)) {
    baseReportData = JSON.parse(fs.readFileSync(opts.baseReportPath, "utf-8")) as Record<string, any>;
  }

  const hasBaseline = Boolean(baseWeb || baseCode || baseReportData);

  // 1. Web Red-Flags Delta
  const headRedFlags: string[] = Array.isArray(headWeb?.auto_red_flags) ? headWeb.auto_red_flags : [];
  const baseRedFlags: string[] = Array.isArray(baseWeb?.auto_red_flags)
    ? baseWeb.auto_red_flags
    : Array.isArray(baseReportData?.web_delta?.head_red_flags)
      ? baseReportData.web_delta.head_red_flags
      : [];
  const baseFlagSet = new Set(baseRedFlags);
  const headFlagSet = new Set(headRedFlags);
  const newRedFlags = hasBaseline ? headRedFlags.filter((f) => !baseFlagSet.has(f)) : [...headRedFlags];
  const resolvedRedFlags = hasBaseline ? baseRedFlags.filter((f) => !headFlagSet.has(f)) : [];

  // 2. Visual Screenshot Diff per viewport when both head & base URLs were probed
  const visualDiffs: CiVisualDiffEntry[] = [];
  if (headWeb?.viewports && baseWeb?.viewports) {
    fs.mkdirSync(diffFramesDir, { recursive: true });
    for (const vp of Object.keys(headWeb.viewports)) {
      const headClean = headWeb.viewports[vp]?.screenshots?.clean as string | undefined;
      const baseClean = baseWeb.viewports[vp]?.screenshots?.clean as string | undefined;
      if (!headClean || !baseClean || !fs.existsSync(headClean) || !fs.existsSync(baseClean)) continue;
      const diffOut = path.join(diffFramesDir, `${vp}_vs_base_diff.png`);
      const diffRes: FrameDiffResult = await computeFrameDiff(baseClean, headClean, diffOut);
      const changedPct = Math.round(diffRes.changed_ratio * 10000) / 100;
      visualDiffs.push({
        viewport: vp,
        base_image: baseClean,
        head_image: headClean,
        diff_image: diffRes.diff_image,
        changed_pixels: diffRes.changed_pixels,
        total_pixels: diffRes.total_pixels,
        changed_pct: changedPct,
        exceeds_threshold: changedPct > opts.maxVisualDiffPct,
      });
    }
  }

  // 3. Static Findings & Token Governance Delta
  const headMatches: StaticMatch[] = Array.isArray(headCode?.matches) ? headCode.matches : [];
  const baseMatches: StaticMatch[] = Array.isArray(baseCode?.matches)
    ? baseCode.matches
    : Array.isArray(baseReportData?.static_matches_sample)
      ? baseReportData.static_matches_sample
      : [];
  const baseStaticSet = new Set(baseMatches.map(staticFingerprint));
  const newStaticMatches = hasBaseline ? headMatches.filter((m) => !baseStaticSet.has(staticFingerprint(m))) : [...headMatches];

  const tokenGov: TokenGovernanceSummary | null = (headCode?.token_governance as TokenGovernanceSummary | undefined) ?? null;
  const baseTokenEscapes: number | null =
    typeof baseCode?.token_governance?.token_escape_count === "number"
      ? baseCode.token_governance.token_escape_count
      : typeof baseReportData?.token_governance?.token_escape_count === "number"
        ? baseReportData.token_governance.token_escape_count
        : null;
  const tokenEscapeDelta =
    tokenGov && baseTokenEscapes !== null ? tokenGov.token_escape_count - baseTokenEscapes : null;

  // 4. Evaluate Gate Policy
  const blockingIssues: CiBlockingIssue[] = [];
  let preexistingIssuesCount = 0;

  // 4a. Web red flags
  for (const flag of headRedFlags) {
    const isNew = !hasBaseline || !baseFlagSet.has(flag);
    const { rule_id, highRisk } = matchWebFlagRule(flag);
    const qualifies = opts.failOn === "any" || (opts.failOn === "high" && highRisk);
    if (!qualifies) continue;
    if (!isNew) {
      preexistingIssuesCount += 1;
      continue;
    }
    blockingIssues.push({
      source: "web",
      rule_id,
      severity: highRisk ? "HIGH" : "MEDIUM",
      message: flag,
      is_new: true,
    });
  }

  // 4b. Static matches
  for (const m of headMatches) {
    const isNew = !hasBaseline || !baseStaticSet.has(staticFingerprint(m));
    const isHigh = HIGH_RISK_STATIC_RULES.has(m.rule_id);
    const qualifies = opts.failOn === "any" || (opts.failOn === "high" && isHigh);
    if (!qualifies) continue;
    if (!isNew) {
      preexistingIssuesCount += 1;
      continue;
    }
    blockingIssues.push({
      source: "static",
      rule_id: m.rule_id,
      severity: isHigh ? "HIGH" : "MEDIUM",
      message: `${m.label}: ${m.snippet}`,
      location: `${m.file}:${m.line}`,
      is_new: true,
    });
  }

  // 4c. Design Token Governance thresholds
  if (tokenGov && opts.failOn !== "none") {
    if (opts.maxTokenEscapeRate !== undefined && tokenGov.token_escape_rate_pct > opts.maxTokenEscapeRate) {
      blockingIssues.push({
        source: "token_governance",
        rule_id: "TOKEN-ESCAPE-RATE-EXCEEDED",
        severity: "HIGH",
        message: `Design Token 逃逸率 ${tokenGov.token_escape_rate_pct}% 超过门禁阈值 ${opts.maxTokenEscapeRate}%（共 ${tokenGov.token_escape_count} 处野生样式）`,
        location: opts.src,
        is_new: true,
      });
    }
    if (opts.maxTokenEscapes !== undefined && tokenGov.token_escape_count > opts.maxTokenEscapes) {
      blockingIssues.push({
        source: "token_governance",
        rule_id: "TOKEN-ESCAPE-COUNT-EXCEEDED",
        severity: "HIGH",
        message: `Design Token 逃逸总数 ${tokenGov.token_escape_count} 超过门禁上限 ${opts.maxTokenEscapes}`,
        location: opts.src,
        is_new: true,
      });
    }
  }

  // 4d. Visual diff regression gate (if --fail-on-visual-diff or --fail-on any)
  for (const vd of visualDiffs) {
    if (vd.exceeds_threshold && (opts.failOnVisualDiff || opts.failOn === "any") && opts.failOn !== "none") {
      blockingIssues.push({
        source: "visual_diff",
        rule_id: "VISUAL-DIFF-REGRESSION",
        severity: "HIGH",
        message: `${vd.viewport} 视口像素差异达 ${vd.changed_pct}%，超过阈值 ${opts.maxVisualDiffPct}%`,
        location: vd.diff_image ?? vd.head_image,
        is_new: true,
      });
    }
  }

  const passed = opts.failOn === "none" || blockingIssues.length === 0;
  const maxDiffObserved =
    visualDiffs.length > 0 ? Math.max(...visualDiffs.map((v) => v.changed_pct)) : null;

  const coreResult: Omit<CiGateResult, "pr_comment_markdown" | "written_files"> = {
    passed,
    exit_code: passed ? 0 : 1,
    fail_on: opts.failOn,
    has_baseline: hasBaseline,
    summary: {
      blocking_issues_count: blockingIssues.length,
      new_red_flags_count: newRedFlags.length,
      resolved_red_flags_count: resolvedRedFlags.length,
      total_head_red_flags: headRedFlags.length,
      static_findings_count: headMatches.length,
      new_static_findings_count: newStaticMatches.length,
      token_escape_count: tokenGov?.token_escape_count ?? 0,
      token_escape_rate_pct: tokenGov?.token_escape_rate_pct ?? 0,
      token_escape_delta: tokenEscapeDelta,
      max_visual_diff_pct_observed: maxDiffObserved,
    },
    blocking_issues: blockingIssues,
    preexisting_issues_count: preexistingIssuesCount,
    web_delta: {
      head_red_flags: headRedFlags,
      base_red_flags: baseRedFlags,
      new_red_flags: newRedFlags,
      resolved_red_flags: resolvedRedFlags,
    },
    visual_diffs: visualDiffs,
    token_governance: tokenGov,
    static_matches_sample: headMatches.slice(0, 40),
  };

  const prCommentMarkdown = renderPrCommentMarkdown(coreResult);

  let writtenComment: string | null = null;
  if (opts.commentOut) {
    const resolvedComment = path.resolve(opts.commentOut);
    fs.mkdirSync(path.dirname(resolvedComment), { recursive: true });
    fs.writeFileSync(resolvedComment, prCommentMarkdown, "utf-8");
    writtenComment = resolvedComment;
  }

  const fullResult: CiGateResult = {
    ...coreResult,
    pr_comment_markdown: prCommentMarkdown,
    written_files: {
      comment_out: writtenComment,
      json_out: opts.jsonOut ? path.resolve(opts.jsonOut) : null,
    },
  };

  if (opts.jsonOut) {
    const resolvedJson = path.resolve(opts.jsonOut);
    fs.mkdirSync(path.dirname(resolvedJson), { recursive: true });
    fs.writeFileSync(resolvedJson, JSON.stringify(fullResult, null, 2), "utf-8");
  }

  return fullResult;
}
