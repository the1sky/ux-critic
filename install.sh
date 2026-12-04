#!/usr/bin/env bash
# One-line installer for ux-critic (pure Node.js/TypeScript + Playwright + Agent Skill)
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/the1sky/ux-critic/main/install.sh | bash
# Options (pass via `bash -s -- ...`):
#   --no-browser            Skip installing Playwright Chromium (uses system Chrome or visual-only mode)
#   --agent <target>        Skill target: auto (default), all, agy, agents, codex, claude, cursor

set -euo pipefail

REPO_SPEC="${UX_CRITIC_NPM_SPEC:-github:the1sky/ux-critic}"
INSTALL_BROWSER=1
AGENT_TARGET="auto"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --no-browser)
      INSTALL_BROWSER=0
      shift
      ;;
    --agent)
      AGENT_TARGET="${2:-auto}"
      shift 2
      ;;
    -h|--help)
      sed -n '2,8p' "$0"
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 1
      ;;
  esac
done

echo "==> Installing ux-critic via npm..."

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Error: Node.js 20+ and npm are required." >&2
  exit 1
fi

if ! node -e 'process.exit(parseInt(process.versions.node.split(".")[0], 10) >= 20 ? 0 : 1)'; then
  echo "Error: Node.js 20+ is required (found $(node -v))." >&2
  exit 1
fi

npm install -g "$REPO_SPEC"

SETUP_ARGS=(setup --agent "$AGENT_TARGET")
if [[ "$INSTALL_BROWSER" -eq 0 ]]; then
  SETUP_ARGS+=(--no-browser)
else
  SETUP_ARGS+=(--browser)
fi

echo "==> Configuring Agent Skill (target: $AGENT_TARGET)..."
ux-critic "${SETUP_ARGS[@]}"

echo ""
echo "ux-critic installed successfully!"
echo "  Try: ux-critic --help"
