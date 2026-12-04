"""Persistent session evidence ledger for Playwright and Computer Use runs."""

from __future__ import annotations

import secrets
from datetime import datetime, timezone
from pathlib import Path

from .models import AuditSession, Finding, ProductContext, ProjectTasteContract, StepRecord

DEFAULT_SESSIONS_DIR = ".ux-critic-sessions"


class SessionLedger:
    """Manages session storage, frame directories, steps, probes, and findings."""

    def __init__(self, root_dir: str | Path | None = None) -> None:
        self.root_dir = Path(root_dir or Path.cwd() / DEFAULT_SESSIONS_DIR).resolve()

    def session_dir(self, session_id: str) -> Path:
        return self.root_dir / session_id

    def frames_dir(self, session_id: str) -> Path:
        d = self.session_dir(session_id) / "frames"
        d.mkdir(parents=True, exist_ok=True)
        return d

    def session_file(self, session_id: str) -> Path:
        return self.session_dir(session_id) / "session.json"

    def create(self, context: ProductContext, contract: ProjectTasteContract) -> AuditSession:
        ts = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
        session_id = f"ux-{ts}-{secrets.token_hex(3)}"
        session = AuditSession(session_id=session_id, context=context, contract=contract)
        self.frames_dir(session_id)
        self.save(session)
        return session

    def load(self, session_id: str) -> AuditSession:
        path = self.session_file(session_id)
        if not path.exists():
            raise FileNotFoundError(f"Session '{session_id}' not found at {path}")
        return AuditSession.model_validate_json(path.read_text(encoding="utf-8"))

    def save(self, session: AuditSession) -> Path:
        session.updated_at = datetime.now(timezone.utc).isoformat()
        path = self.session_file(session.session_id)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(session.model_dump_json(indent=2), encoding="utf-8")
        return path

    def next_step_id(self, session: AuditSession) -> str:
        return f"STEP-{len(session.steps) + 1:03d}"

    def next_finding_id(self, session: AuditSession) -> str:
        existing = {f.id for f in session.findings}
        idx = len(session.findings) + 1
        while f"UX-{idx:03d}" in existing:
            idx += 1
        return f"UX-{idx:03d}"

    def append_step(self, session_id: str, step: StepRecord) -> AuditSession:
        session = self.load(session_id)
        session.steps.append(step)
        self.save(session)
        return session

    def append_finding(self, session_id: str, finding: Finding) -> AuditSession:
        session = self.load(session_id)
        session.findings.append(finding)
        self.save(session)
        return session

    def append_web_probe(self, session_id: str, probe_data: dict) -> AuditSession:
        session = self.load(session_id)
        session.web_probes.append(probe_data)
        self.save(session)
        return session

    def list_sessions(self) -> list[dict[str, str | int]]:
        if not self.root_dir.exists():
            return []
        rows: list[dict[str, str | int]] = []
        for child in sorted(self.root_dir.iterdir(), reverse=True):
            sf = child / "session.json"
            if sf.exists():
                try:
                    s = AuditSession.model_validate_json(sf.read_text(encoding="utf-8"))
                    rows.append(
                        {
                            "session_id": s.session_id,
                            "target": s.context.target,
                            "platform": s.context.platform.value,
                            "calibration_mode": s.context.calibration_mode,
                            "steps": len(s.steps),
                            "findings": len(s.findings),
                            "updated_at": s.updated_at,
                        }
                    )
                except Exception:
                    continue
        return rows
