"""One-command setup helper: installs the ux-critic Agent Skill and Playwright Chromium."""

from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

AGENT_SKILL_TARGETS: dict[str, Path] = {
    "agents": Path("~/.agents/skills/ux-critic"),
    "codex": Path("~/.codex/skills/ux-critic"),
    "claude": Path("~/.claude/skills/ux-critic"),
    "cursor": Path("~/.cursor/skills/ux-critic"),
}


def find_skill_source() -> Path:
    """Locate the canonical skill directory (repo root `skill/` or bundled `ux_critic/_skill/`)."""
    pkg_dir = Path(__file__).resolve().parent
    candidates = [
        pkg_dir.parent / "skill",
        pkg_dir / "_skill",
    ]
    for candidate in candidates:
        if (candidate / "SKILL.md").exists():
            return candidate
    raise FileNotFoundError(f"Could not find SKILL.md in {[str(c) for c in candidates]}")


def resolve_target_dirs(agent: str, home_dir: Path | None = None) -> dict[str, Path]:
    """Resolve target skill installation paths based on `--agent` selector."""
    base_home = (home_dir or Path.home()).resolve()

    def _expand(rel_home_path: Path) -> Path:
        raw = str(rel_home_path)
        if raw.startswith("~/"):
            return base_home / raw[2:]
        return rel_home_path.expanduser().resolve()

    if agent == "auto":
        selected: dict[str, Path] = {"agents": _expand(AGENT_SKILL_TARGETS["agents"])}
        for name in ("codex", "claude", "cursor"):
            parent_root = base_home / f".{name}"
            if parent_root.exists():
                selected[name] = _expand(AGENT_SKILL_TARGETS[name])
        return selected

    if agent == "all":
        return {name: _expand(path) for name, path in AGENT_SKILL_TARGETS.items()}

    if agent not in AGENT_SKILL_TARGETS:
        raise ValueError(f"Unknown agent target '{agent}'. Choose auto, all, agents, codex, claude, or cursor.")
    return {agent: _expand(AGENT_SKILL_TARGETS[agent])}


def install_skill_files(
    agent: str = "auto",
    home_dir: Path | None = None,
    dry_run: bool = False,
) -> dict[str, Any]:
    """Copy skill/SKILL.md and references/ into the selected agent skill directories."""
    src = find_skill_source()
    targets = resolve_target_dirs(agent=agent, home_dir=home_dir)
    installed: dict[str, str] = {}

    for name, dest in targets.items():
        if not dry_run:
            dest.parent.mkdir(parents=True, exist_ok=True)
            if dest.is_symlink():
                dest.unlink()
            elif dest.exists():
                shutil.rmtree(dest)
            shutil.copytree(src, dest, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
        installed[name] = str(dest)

    return {
        "source": str(src),
        "dry_run": dry_run,
        "installed_targets": installed,
    }


def install_playwright_chromium(dry_run: bool = False) -> dict[str, Any]:
    """Run `python -m playwright install chromium` so Web probing works out of the box."""
    cmd = [sys.executable, "-m", "playwright", "install", "chromium"]
    if dry_run:
        return {"skipped": False, "dry_run": True, "command": " ".join(cmd)}
    proc = subprocess.run(cmd, capture_output=True, text=True)
    return {
        "ok": proc.returncode == 0,
        "returncode": proc.returncode,
        "command": " ".join(cmd),
        "stdout_tail": proc.stdout[-400:] if proc.stdout else "",
        "stderr_tail": proc.stderr[-400:] if proc.stderr else "",
    }
