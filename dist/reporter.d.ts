/** Dual-view report generator (Agent-consumable JSON + human-readable high-taste Markdown). */
import { AuditSession } from "./models.js";
export declare function buildReportJson(session: AuditSession): Record<string, any>;
export declare function renderReportMarkdown(session: AuditSession): string;
export declare function renderReportHtml(session: AuditSession, baseDir?: string): string;
export declare function writeReports(session: AuditSession, outDir: string, mdName?: string, jsonName?: string, htmlName?: string): {
    markdown: string;
    json: string;
    html: string;
};
