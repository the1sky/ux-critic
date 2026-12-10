/** Static source code AI-slop, aesthetic, motion & theme-token scanner + optional `impeccable detect` CLI bridge. */
type StaticTrack = "ai_slop" | "aesthetic" | "copy_redundancy" | "flow_coherence" | "interaction_feedback" | "design_governance";
export interface StaticMatch {
    rule_id: string;
    code?: string;
    track: StaticTrack;
    label: string;
    file: string;
    line: number;
    snippet: string;
}
export interface TokenGovernanceSummary {
    defined_css_tokens_count: number;
    token_usages_count: number;
    token_escape_count: number;
    token_escape_rate_pct: number;
    escape_breakdown: {
        hardcoded_hex_color: number;
        tailwind_arbitrary_value: number;
        heavy_diffuse_shadow: number;
    };
    verdict: "clean" | "minor_drift" | "drifting" | "severe_escape";
}
export interface ProtectedCreativeMarker {
    file: string;
    line: number;
    reason: string;
}
export declare function runCodeDetect(srcDir: string): Record<string, unknown>;
export {};
