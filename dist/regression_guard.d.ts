/** Multi-round Regression Guard, Stop-When-Good Convergence Gate & Anti-Oscillation Lock. */
import { AuditSession, RegressionGuardSummary } from "./models.js";
export declare function computeRegressionGuard(previous: AuditSession, current: AuditSession, diffFramesDir: string, roundNumber?: number): Promise<RegressionGuardSummary>;
