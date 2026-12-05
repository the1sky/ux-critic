/** One-command setup helper: installs the ux-critic Agent Skill and optional Playwright Chromium. */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AGENT_SKILL_SUBPATHS: Record<string, string> = {
  agents: ".agents/skills/ux-critic",
  agy: ".gemini/config/skills/ux-critic",
  codex: ".codex/skills/ux-critic",
  claude: ".claude/skills/ux-critic",
  cursor: ".cursor/skills/ux-critic",
};

const AGY_LEGACY_SUBPATH = ".gemini/antigravity/skills/ux-critic";

export function findSkillSource(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(here, "..", "skill"),
    path.resolve(here, "..", "..", "skill"),
  ];
  for (const cand of candidates) {
    if (fs.existsSync(path.join(cand, "SKILL.md"))) {
      return cand;
    }
  }
  throw new Error(`Could not locate skill/SKILL.md in ${JSON.stringify(candidates)}`);
}

export function resolveTargetDirs(agent: string, homeDir?: string | null): Record<string, string> {
  const baseHome = path.resolve(homeDir || os.homedir());
  const normalized = agent === "antigravity" ? "agy" : agent;
  const hasLegacyAgy = fs.existsSync(path.join(baseHome, ".gemini", "antigravity"));

  if (normalized === "auto") {
    const selected: Record<string, string> = {
      agents: path.join(baseHome, AGENT_SKILL_SUBPATHS.agents),
      agy: path.join(baseHome, AGENT_SKILL_SUBPATHS.agy),
    };
    if (hasLegacyAgy) {
      selected.agy_legacy = path.join(baseHome, AGY_LEGACY_SUBPATH);
    }
    for (const name of ["codex", "claude", "cursor"] as const) {
      if (fs.existsSync(path.join(baseHome, `.${name}`))) {
        selected[name] = path.join(baseHome, AGENT_SKILL_SUBPATHS[name]);
      }
    }
    return selected;
  }

  if (normalized === "all") {
    const all: Record<string, string> = {};
    for (const [name, rel] of Object.entries(AGENT_SKILL_SUBPATHS)) {
      all[name] = path.join(baseHome, rel);
    }
    if (hasLegacyAgy) {
      all.agy_legacy = path.join(baseHome, AGY_LEGACY_SUBPATH);
    }
    return all;
  }

  if (normalized === "agy") {
    const targets: Record<string, string> = {
      agy: path.join(baseHome, AGENT_SKILL_SUBPATHS.agy),
    };
    if (hasLegacyAgy) {
      targets.agy_legacy = path.join(baseHome, AGY_LEGACY_SUBPATH);
    }
    return targets;
  }

  if (!(normalized in AGENT_SKILL_SUBPATHS)) {
    throw new Error(
      `Unknown agent target '${agent}'. Choose auto, all, agy, antigravity, agents, codex, claude, or cursor.`,
    );
  }
  return { [normalized]: path.join(baseHome, AGENT_SKILL_SUBPATHS[normalized]) };
}

export function installSkillFiles(options: {
  agent?: string;
  homeDir?: string | null;
  dryRun?: boolean;
}): {
  source: string;
  dry_run: boolean;
  installed_targets: Record<string, string>;
} {
  const { agent = "auto", homeDir = null, dryRun = false } = options;
  const src = findSkillSource();
  const targets = resolveTargetDirs(agent, homeDir);
  const installed: Record<string, string> = {};

  for (const [name, dest] of Object.entries(targets)) {
    if (!dryRun) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.rmSync(dest, { recursive: true, force: true });
      fs.cpSync(src, dest, { recursive: true });
    }
    installed[name] = dest;
  }

  return {
    source: src,
    dry_run: dryRun,
    installed_targets: installed,
  };
}

export function installPlaywrightChromium(dryRun = false): Record<string, unknown> {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const localBin = path.resolve(here, "..", "node_modules", ".bin", "playwright");
  const cmd = fs.existsSync(localBin) ? localBin : "npx";
  const args = fs.existsSync(localBin) ? ["install", "chromium"] : ["playwright", "install", "chromium"];

  if (dryRun) {
    return { skipped: false, dry_run: true, command: `${cmd} ${args.join(" ")}` };
  }

  const proc = spawnSync(cmd, args, { encoding: "utf-8" });
  return {
    ok: proc.status === 0,
    returncode: proc.status,
    command: `${cmd} ${args.join(" ")}`,
    stdout_tail: (proc.stdout || "").slice(-400),
    stderr_tail: (proc.stderr || "").slice(-400),
  };
}

export interface CompanionSkillInfo {
  installed: boolean;
  skill_name: string | null;
  skill_path: string | null;
  recommended_priority: "recommended" | "optional";
  repo_url: string;
  action_required: string;
}

export function discoverCompanionSkills(
  homeDir?: string | null,
  cwd?: string | null,
): {
  impeccable: CompanionSkillInfo;
  unslop: CompanionSkillInfo;
  unslop_ui: CompanionSkillInfo;
  ux_writing: CompanionSkillInfo;
} {
  const baseHome = path.resolve(homeDir || process.env.UX_CRITIC_HOME || os.homedir());
  const baseCwd = path.resolve(cwd || process.cwd());

  const searchRoots = [
    path.join(baseCwd, ".agents", "skills"),
    path.join(baseCwd, ".agent", "skills"),
    path.join(baseHome, ".gemini", "config", "skills"),
    path.join(baseHome, ".gemini", "antigravity", "skills"),
    path.join(baseHome, ".gemini", "skills"),
    path.join(baseHome, ".agents", "skills"),
    path.join(baseHome, ".codex", "skills"),
    path.join(baseHome, ".claude", "skills"),
    path.join(baseHome, ".cursor", "skills"),
  ];

  const findFirst = (names: string[]): { name: string; filePath: string } | null => {
    for (const root of searchRoots) {
      for (const name of names) {
        const candidate = path.join(root, name, "SKILL.md");
        if (fs.existsSync(candidate)) {
          return { name, filePath: candidate };
        }
      }
    }
    return null;
  };

  const imp = findFirst(["impeccable"]);
  const uns = findFirst(["unslop", "ui-unslop", "unslop-anything"]);
  const unsUi = findFirst(["unslop-ui"]);
  const uxw = findFirst(["ux-writing", "ux-writing-skill", "stop-slop-zh", "stop-slop"]);

  return {
    impeccable: imp
      ? {
          installed: true,
          skill_name: imp.name,
          skill_path: imp.filePath,
          recommended_priority: "recommended",
          repo_url: "https://github.com/pbakaus/impeccable",
          action_required: `MUST load native skill '${imp.name}' (${imp.filePath}) for holistic aesthetic review AND visual/token/layout fixes before editing UI code.`,
        }
      : {
          installed: false,
          skill_name: null,
          skill_path: null,
          recommended_priority: "recommended",
          repo_url: "https://github.com/pbakaus/impeccable",
          action_required: "Not installed locally — fall back to built-in references/aesthetic_and_unslop.md. Optional upgrade: https://github.com/pbakaus/impeccable",
        },
    unslop: uns
      ? {
          installed: true,
          skill_name: uns.name,
          skill_path: uns.filePath,
          recommended_priority: "optional",
          repo_url: "https://github.com/heydamir/unslop",
          action_required: `MUST load native skill '${uns.name}' (${uns.filePath}) for visual AI-slop audit (Swap Test) AND 9-pass de-slop remediation before editing UI code.`,
        }
      : {
          installed: false,
          skill_name: null,
          skill_path: null,
          recommended_priority: "optional",
          repo_url: "https://github.com/heydamir/unslop",
          action_required: "Not installed locally — fall back to built-in references/aesthetic_and_unslop.md. Optional upgrade: https://github.com/heydamir/unslop",
        },
    unslop_ui: unsUi
      ? {
          installed: true,
          skill_name: unsUi.name,
          skill_path: unsUi.filePath,
          recommended_priority: "recommended",
          repo_url: "https://github.com/felipebasurto/unslop-ui",
          action_required: `MUST load native skill '${unsUi.name}' (${unsUi.filePath}) for surgical removal of redundant UI copy, repeated subtitles, botsplaining, and decorative labels.`,
        }
      : {
          installed: false,
          skill_name: null,
          skill_path: null,
          recommended_priority: "recommended",
          repo_url: "https://github.com/felipebasurto/unslop-ui",
          action_required: "Optional upgrade for dedicated UI copy pruning (https://github.com/felipebasurto/unslop-ui) — fall back to built-in Delete Test rules.",
        },
    ux_writing: uxw
      ? {
          installed: true,
          skill_name: uxw.name,
          skill_path: uxw.filePath,
          recommended_priority: "optional",
          repo_url: "https://github.com/content-designer/ux-writing-skill",
          action_required: `MUST load native skill '${uxw.name}' (${uxw.filePath}) when rewriting or tightening UI microcopy and error/empty-state text.`,
        }
      : {
          installed: false,
          skill_name: null,
          skill_path: null,
          recommended_priority: "optional",
          repo_url: "https://github.com/content-designer/ux-writing-skill",
          action_required: "Optional upgrade for microcopy / Chinese de-fluff (https://github.com/content-designer/ux-writing-skill or stop-slop-zh) — fall back to built-in Delete Test & microcopy rubric.",
        },
  };
}
