/** Persistent JSON-backed session evidence ledger. */
import { AestheticAssessment, AiNativeUxAssessment, AiSlopAssessment, AuditSession, CopyAuditAssessment, Finding, FlowCoherenceAssessment, ProductContext, ProjectTasteContract, RegressionGuardSummary, StepRecord } from "./models.js";
export declare const DEFAULT_SESSIONS_DIR = ".ux-critic-sessions";
export declare class SessionLedger {
    readonly rootDir: string;
    constructor(rootDir?: string | null);
    sessionDir(sessionId: string): string;
    framesDir(sessionId: string): string;
    sessionFile(sessionId: string): string;
    latestPointerFile(): string;
    resolveSessionId(sessionId?: string | null): string;
    create(context: ProductContext, contract: ProjectTasteContract): AuditSession;
    load(sessionId?: string | null): AuditSession;
    save(session: AuditSession): string;
    nextStepId(session: AuditSession): string;
    nextFindingId(session: AuditSession): string;
    appendStep(sessionId: string, step: StepRecord): AuditSession;
    appendFinding(sessionId: string, finding: Finding): AuditSession;
    appendWebProbe(sessionId: string, probeData: Record<string, unknown>): AuditSession;
    appendCodeProbe(sessionId: string, probeData: Record<string, unknown>): AuditSession;
    setAestheticAssessment(sessionId: string, assessment: AestheticAssessment): AuditSession;
    setAiSlopAssessment(sessionId: string, assessment: AiSlopAssessment): AuditSession;
    setCopyAssessment(sessionId: string, assessment: CopyAuditAssessment): AuditSession;
    setFlowAssessment(sessionId: string, assessment: FlowCoherenceAssessment): AuditSession;
    setAiNativeAssessment(sessionId: string, assessment: AiNativeUxAssessment): AuditSession;
    setRegressionGuard(sessionId: string, summary: RegressionGuardSummary): AuditSession;
    findPreviousSessionForTarget(target: string, excludeSessionId?: string): {
        previous: AuditSession;
        roundNumber: number;
    } | null;
    listSessions(): Array<Record<string, string | number>>;
}
