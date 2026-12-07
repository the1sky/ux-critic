/** Static source code AI-slop, aesthetic, motion & theme-token scanner + optional `impeccable detect` CLI bridge. */
type StaticTrack = "ai_slop" | "aesthetic" | "copy_redundancy" | "flow_coherence" | "interaction_feedback";
export interface StaticMatch {
    rule_id: string;
    code?: string;
    track: StaticTrack;
    label: string;
    file: string;
    line: number;
    snippet: string;
}
export declare function runCodeDetect(srcDir: string): Record<string, unknown>;
export {};
