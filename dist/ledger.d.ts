/** Persistent JSON-backed session evidence ledger. */
import { AuditSession, Finding, ProductContext, ProjectTasteContract, StepRecord } from "./models.js";
export declare const DEFAULT_SESSIONS_DIR = ".ux-critic-sessions";
export declare class SessionLedger {
    readonly rootDir: string;
    constructor(rootDir?: string | null);
    sessionDir(sessionId: string): string;
    framesDir(sessionId: string): string;
    sessionFile(sessionId: string): string;
    create(context: ProductContext, contract: ProjectTasteContract): AuditSession;
    load(sessionId: string): AuditSession;
    save(session: AuditSession): string;
    nextStepId(session: AuditSession): string;
    nextFindingId(session: AuditSession): string;
    appendStep(sessionId: string, step: StepRecord): AuditSession;
    appendFinding(sessionId: string, finding: Finding): AuditSession;
    appendWebProbe(sessionId: string, probeData: Record<string, unknown>): AuditSession;
    listSessions(): Array<Record<string, string | number>>;
}
