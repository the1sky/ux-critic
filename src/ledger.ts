/** Persistent JSON-backed session evidence ledger. */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  AestheticAssessment,
  AiNativeUxAssessment,
  AiSlopAssessment,
  AuditSession,
  AuditSessionSchema,
  CopyAuditAssessment,
  Finding,
  FlowCoherenceAssessment,
  ProductContext,
  ProjectTasteContract,
  RegressionGuardSummary,
  StepRecord,
} from "./models.js";

export const DEFAULT_SESSIONS_DIR = ".ux-critic-sessions";

export class SessionLedger {
  public readonly rootDir: string;

  constructor(rootDir?: string | null) {
    this.rootDir = path.resolve(rootDir || path.join(process.cwd(), DEFAULT_SESSIONS_DIR));
  }

  sessionDir(sessionId: string): string {
    return path.join(this.rootDir, sessionId);
  }

  framesDir(sessionId: string): string {
    const dir = path.join(this.sessionDir(sessionId), "frames");
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  sessionFile(sessionId: string): string {
    return path.join(this.sessionDir(sessionId), "session.json");
  }

  latestPointerFile(): string {
    return path.join(this.rootDir, ".latest");
  }

  resolveSessionId(sessionId?: string | null): string {
    if (sessionId && sessionId !== "latest") {
      return sessionId;
    }
    const ptr = this.latestPointerFile();
    if (fs.existsSync(ptr)) {
      const id = fs.readFileSync(ptr, "utf-8").trim();
      if (id && fs.existsSync(this.sessionFile(id))) {
        return id;
      }
    }
    const all = this.listSessions();
    if (all.length > 0) {
      return String(all[0].session_id);
    }
    throw new Error("No active ux-critic session found. Run `ux-critic audit <target>` or `ux-critic session init` first.");
  }

  create(context: ProductContext, contract: ProjectTasteContract): AuditSession {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const ts = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
    const sessionId = `ux-${ts}-${crypto.randomBytes(3).toString("hex")}`;

    const session = AuditSessionSchema.parse({
      session_id: sessionId,
      context,
      contract,
    });
    this.framesDir(sessionId);
    this.save(session);
    fs.writeFileSync(this.latestPointerFile(), `${sessionId}\n`, "utf-8");
    return session;
  }

  load(sessionId?: string | null): AuditSession {
    const resolved = this.resolveSessionId(sessionId);
    const filePath = this.sessionFile(resolved);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Session '${resolved}' not found at ${filePath}`);
    }
    return AuditSessionSchema.parse(JSON.parse(fs.readFileSync(filePath, "utf-8")));
  }

  save(session: AuditSession): string {
    session.updated_at = new Date().toISOString();
    const filePath = this.sessionFile(session.session_id);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(session, null, 2), "utf-8");
    return filePath;
  }

  nextStepId(session: AuditSession): string {
    return `STEP-${String(session.steps.length + 1).padStart(3, "0")}`;
  }

  nextFindingId(session: AuditSession): string {
    const existing = new Set(session.findings.map((f) => f.id));
    let idx = session.findings.length + 1;
    while (existing.has(`UX-${String(idx).padStart(3, "0")}`)) {
      idx += 1;
    }
    return `UX-${String(idx).padStart(3, "0")}`;
  }

  appendStep(sessionId: string, step: StepRecord): AuditSession {
    const session = this.load(sessionId);
    session.steps.push(step);
    this.save(session);
    return session;
  }

  appendFinding(sessionId: string, finding: Finding): AuditSession {
    const session = this.load(sessionId);
    session.findings.push(finding);
    this.save(session);
    return session;
  }

  appendWebProbe(sessionId: string, probeData: Record<string, unknown>): AuditSession {
    const session = this.load(sessionId);
    session.web_probes.push(probeData);
    this.save(session);
    return session;
  }

  appendCodeProbe(sessionId: string, probeData: Record<string, unknown>): AuditSession {
    const session = this.load(sessionId);
    session.code_probes.push(probeData);
    this.save(session);
    return session;
  }

  setAestheticAssessment(sessionId: string, assessment: AestheticAssessment): AuditSession {
    const session = this.load(sessionId);
    session.aesthetic_assessment = assessment;
    this.save(session);
    return session;
  }

  setAiSlopAssessment(sessionId: string, assessment: AiSlopAssessment): AuditSession {
    const session = this.load(sessionId);
    session.ai_slop_assessment = assessment;
    this.save(session);
    return session;
  }

  setCopyAssessment(sessionId: string, assessment: CopyAuditAssessment): AuditSession {
    const session = this.load(sessionId);
    session.copy_assessment = assessment;
    this.save(session);
    return session;
  }

  setFlowAssessment(sessionId: string, assessment: FlowCoherenceAssessment): AuditSession {
    const session = this.load(sessionId);
    session.flow_assessment = assessment;
    this.save(session);
    return session;
  }

  setAiNativeAssessment(sessionId: string, assessment: AiNativeUxAssessment): AuditSession {
    const session = this.load(sessionId);
    session.ai_native_assessment = assessment;
    this.save(session);
    return session;
  }

  setRegressionGuard(sessionId: string, summary: RegressionGuardSummary): AuditSession {
    const session = this.load(sessionId);
    session.regression_guard = summary;
    this.save(session);
    return session;
  }

  findPreviousSessionForTarget(
    target: string,
    excludeSessionId?: string,
  ): { previous: AuditSession; roundNumber: number } | null {
    if (!fs.existsSync(this.rootDir)) return null;
    const norm = (t: string) => t.trim().replace(/\/+$/, "").toLowerCase();
    const wanted = norm(target);

    const entries = fs.readdirSync(this.rootDir, { withFileTypes: true }).sort((a, b) =>
      b.name.localeCompare(a.name),
    );
    const matching: AuditSession[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (excludeSessionId && entry.name === excludeSessionId) continue;
      const sf = path.join(this.rootDir, entry.name, "session.json");
      if (!fs.existsSync(sf)) continue;
      try {
        const s = AuditSessionSchema.parse(JSON.parse(fs.readFileSync(sf, "utf-8")));
        if (norm(s.context.target) === wanted) {
          matching.push(s);
        }
      } catch {
        continue;
      }
    }
    if (matching.length === 0) return null;
    matching.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    return {
      previous: matching[0],
      roundNumber: matching.length + 1,
    };
  }

  listSessions(): Array<Record<string, string | number>> {
    if (!fs.existsSync(this.rootDir)) return [];
    const entries = fs.readdirSync(this.rootDir, { withFileTypes: true }).sort((a, b) =>
      b.name.localeCompare(a.name),
    );
    const rows: Array<Record<string, string | number>> = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const sf = path.join(this.rootDir, entry.name, "session.json");
      if (!fs.existsSync(sf)) continue;
      try {
        const s = AuditSessionSchema.parse(JSON.parse(fs.readFileSync(sf, "utf-8")));
        rows.push({
          session_id: s.session_id,
          target: s.context.target,
          platform: s.context.platform,
          calibration_mode: s.context.calibration_mode,
          steps: s.steps.length,
          findings: s.findings.length,
          updated_at: s.updated_at,
        });
      } catch {
        // skip corrupted entries
      }
    }
    return rows;
  }
}
