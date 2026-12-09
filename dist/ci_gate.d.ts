/** PR / CI Design Governance & UX Regression Gate (`ux-critic ci`). */
import { StaticMatch, TokenGovernanceSummary } from "./code_bridge.js";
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
export declare const GITHUB_WORKFLOW_TEMPLATE = "name: UX Critic PR Gate\n\non:\n  pull_request:\n    branches: [main, master]\n\npermissions:\n  contents: read\n  pull-requests: write\n\njobs:\n  ux-critic-gate:\n    runs-on: ubuntu-latest\n    steps:\n      - name: Checkout PR code\n        uses: actions/checkout@v4\n\n      - name: Setup Node.js\n        uses: actions/setup-node@v4\n        with:\n          node-version: \"22\"\n\n      - name: Install ux-critic\n        run: npm install -g github:the1sky/ux-critic\n\n      # Optional: uncomment if running live URL Playwright checks without system Chrome\n      # - name: Install Playwright Chromium\n      #   run: npx playwright install chromium\n\n      # Tip: Start your preview server or pass your preview URL + base URL below.\n      # For static Design Token & code-only governance, --src alone works out of the box!\n      - name: Run ux-critic CI gate\n        id: ux_critic\n        continue-on-error: true\n        run: |\n          ux-critic ci \\\n            --src ./src \\\n            --fail-on high \\\n            --max-token-escape-rate 20 \\\n            --comment-out ux-critic-pr-comment.md \\\n            --json-out ux-critic-ci.json\n          # To include live visual diff & runtime UX checks against base branch:\n          #   --url http://localhost:3000 \\\n          #   --base-url https://staging.example.com\n\n      - name: Upsert Sticky PR Comment\n        if: always() && hashFiles('ux-critic-pr-comment.md') != ''\n        uses: actions/github-script@v7\n        with:\n          script: |\n            const fs = require('fs');\n            const body = fs.readFileSync('ux-critic-pr-comment.md', 'utf8');\n            const marker = '<!-- ux-critic-ci-comment -->';\n            const { data: comments } = await github.rest.issues.listComments({\n              owner: context.repo.owner,\n              repo: context.repo.repo,\n              issue_number: context.issue.number,\n            });\n            const existing = comments.find((c) => c.body && c.body.includes(marker));\n            if (existing) {\n              await github.rest.issues.updateComment({\n                owner: context.repo.owner,\n                repo: context.repo.repo,\n                comment_id: existing.id,\n                body,\n              });\n            } else {\n              await github.rest.issues.createComment({\n                owner: context.repo.owner,\n                repo: context.repo.repo,\n                issue_number: context.issue.number,\n                body,\n              });\n            }\n\n      - name: Upload UX Critic CI artifacts\n        if: always()\n        uses: actions/upload-artifact@v4\n        with:\n          name: ux-critic-ci-report\n          path: |\n            ux-critic-ci.json\n            ux-critic-pr-comment.md\n            .ux-critic-ci/\n          if-no-files-found: ignore\n\n      - name: Enforce Gate Status\n        if: steps.ux_critic.outcome == 'failure'\n        run: exit 1\n";
export declare function writeWorkflowTemplate(targetPath?: string, force?: boolean): {
    path: string;
    created: boolean;
    already_existed: boolean;
};
export declare function runCiGate(opts: CiGateOptions): Promise<CiGateResult>;
