/** One-command setup helper: installs the ux-critic Agent Skill and optional Playwright Chromium. */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AGENT_SKILL_SUBPATHS: Record<string, string> = {
  agents: ".agents/skills/ux-critic",
  codex: ".codex/skills/ux-critic",
  claude: ".claude/skills/ux-critic",
  cursor: ".cursor/skills/ux-critic",
};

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

  if (agent === "auto") {
    const selected: Record<string, string> = {
      agents: path.join(baseHome, AGENT_SKILL_SUBPATHS.agents),
    };
    for (const name of ["codex", "claude", "cursor"] as const) {
      if (fs.existsSync(path.join(baseHome, `.${name}`))) {
        selected[name] = path.join(baseHome, AGENT_SKILL_SUBPATHS[name]);
      }
    }
    return selected;
  }

  if (agent === "all") {
    const all: Record<string, string> = {};
    for (const [name, rel] of Object.entries(AGENT_SKILL_SUBPATHS)) {
      all[name] = path.join(baseHome, rel);
    }
    return all;
  }

  if (!(agent in AGENT_SKILL_SUBPATHS)) {
    throw new Error(`Unknown agent target '${agent}'. Choose auto, all, agents, codex, claude, or cursor.`);
  }
  return { [agent]: path.join(baseHome, AGENT_SKILL_SUBPATHS[agent]) };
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
