/** Deterministic Critique Quality Linter — rejects platitudes and enforces evidence + dual-Why. */
import { AuditSession, Finding, ProjectTasteContract } from "./models.js";
export interface LintResult {
    ok: boolean;
    errors: string[];
    warnings: string[];
}
export declare function lintFinding(finding: Finding, contract?: ProjectTasteContract, sessionCalibrated?: boolean): LintResult;
export declare function lintSession(session: AuditSession): LintResult;
