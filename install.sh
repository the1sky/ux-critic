#!/usr/bin/env bash
# One-line installer for ux-critic (CLI + Agent Skill + optional Playwright Chromium)
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/the1sky/ux-critic/main/install.sh | bash
# Options (pass via `bash -s -- ...`):
#   --no-browser            Skip installing Playwright Chromium (Computer Use / visual-only mode)
#   --agent <target>        Skill target: auto (default), all, agents, codex, claude, cursor
#   --dir <install_dir>     Install location (default: ~/.local/share/ux-critic)

set -euo pipefail

REPO_URL="${UX_CRITIC_REPO_URL:-https://github.com/the1sky/ux-critic.git}"
INSTALL_DIR="${UX_CRITIC_HOME:-$HOME/.local/share/ux-critic}"
BIN_DIR="${UX_CRITIC_BIN_DIR:-$HOME/.local/bin}"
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
    --dir)
      INSTALL_DIR="${2:-$INSTALL_DIR}"
      shift 2
      ;;
    -h|--help)
      sed -n '2,9p' "$0"
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 1
      ;;
  esac
done

echo "==> Installing ux-critic..."

if ! command -v git >/dev/null 2>&1; then
  echo "Error: git is required." >&2
  exit 1
fi

PYTHON_BIN=""
for cand in python3.13 python3.12 python3.11 python3; do
  if command -v "$cand" >/dev/null 2>&1; then
    if "$cand" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 11) else 1)' 2>/dev/null; then
      PYTHON_BIN="$cand"
      break
    fi
  fi
done

if [[ -z "$PYTHON_BIN" ]]; then
  echo "Error: Python 3.11+ is required (found none on PATH)." >&2
  exit 1
fi

mkdir -p "$INSTALL_DIR" "$BIN_DIR"
REPO_DIR="$INSTALL_DIR/repo"
VENV_DIR="$INSTALL_DIR/.venv"

if [[ -d "$REPO_DIR/.git" ]]; then
  echo "==> Updating existing repository in $REPO_DIR..."
  git -C "$REPO_DIR" pull --ff-only
else
  echo "==> Cloning $REPO_URL into $REPO_DIR..."
  git clone --depth 1 "$REPO_URL" "$REPO_DIR"
fi

echo "==> Setting up isolated Python environment ($VENV_DIR)..."
if command -v uv >/dev/null 2>&1; then
  uv venv --python "$PYTHON_BIN" "$VENV_DIR" --quiet
  uv pip install --python "$VENV_DIR/bin/python" --quiet -e "$REPO_DIR"
else
  "$PYTHON_BIN" -m venv "$VENV_DIR"
  "$VENV_DIR/bin/python" -m pip install --upgrade pip setuptools wheel --quiet
  "$VENV_DIR/bin/python" -m pip install --quiet -e "$REPO_DIR"
fi

ln -sf "$VENV_DIR/bin/ux-critic" "$BIN_DIR/ux-critic"

SETUP_ARGS=(setup --agent "$AGENT_TARGET")
if [[ "$INSTALL_BROWSER" -eq 0 ]]; then
  SETUP_ARGS+=(--no-browser)
else
  SETUP_ARGS+=(--browser)
fi

echo "==> Configuring Agent Skill (target: $AGENT_TARGET)..."
"$VENV_DIR/bin/ux-critic" "${SETUP_ARGS[@]}"

echo ""
echo "ux-critic installed successfully!"
echo "  Binary: $BIN_DIR/ux-critic"
echo "  Repo:   $REPO_DIR"

case ":$PATH:" in
  *":$BIN_DIR:"*)
    echo "  Try:    ux-critic --help"
    ;;
  *)
    echo ""
    echo "Note: $BIN_DIR is not in your PATH yet. Add it with:"
    echo "  export PATH=\"$BIN_DIR:\$PATH\""
    ;;
esac
