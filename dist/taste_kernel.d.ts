/** 3-Layer Taste Lens: Universal Hygiene + 5-Axis Dynamic Context + Surface Mode + Project Contract. */
import { ProductContext, ProjectTasteContract, SurfaceMode } from "./models.js";
export declare const UNIVERSAL_HYGIENE_RULES: Array<{
    id: string;
    name: string;
    rule: string;
}>;
/** Impeccable-inspired surface modes deciding whether expression or scanability wins on this screen. */
export declare const SURFACE_MODE_PROFILES: Record<Exclude<SurfaceMode, "auto">, {
    label: string;
    priority: string;
    aesthetic_bar: string;
    preferred_moves: string[];
}>;
export interface ContextPreset {
    surface_mode: Exclude<SurfaceMode, "auto">;
    summary: string;
    target_user: string;
    axes: {
        user_expertise: number;
        usage_frequency: number;
        action_risk: number;
        primary_intent: number;
        mobility_context: number;
    };
}
export declare const CONTEXT_PRESETS: Record<string, ContextPreset>;
export declare function loadTasteContract(configPath?: string | null, searchDir?: string): ProjectTasteContract;
export declare function mergeContractIntoContext(context: ProductContext, contract: ProjectTasteContract): ProductContext;
export interface ActiveTasteLens {
    calibration_mode: string;
    calibration_warning: string | null;
    resolved_surface_mode: Exclude<SurfaceMode, "auto">;
    surface_mode_guidance: (typeof SURFACE_MODE_PROFILES)[Exclude<SurfaceMode, "auto">];
    ai_slop_calibration_note: string;
    copy_economy_guidance: string;
    flow_coherence_guidance: string;
    axes_summary: Record<string, string>;
    dimension_weights: Record<string, number>;
    layer1_universal_hygiene: typeof UNIVERSAL_HYGIENE_RULES;
    layer2_calibrated_guidance: string[];
    layer2_anti_misdiagnosis: string[];
    layer3_project_contract: {
        source_path: string | null;
        reference_benchmarks: string[];
        tone_notes: string[];
        pet_peeves: string[];
        intentional_tradeoffs: ProjectTasteContract["intentional_tradeoffs"];
    };
}
export declare function buildActiveTasteLens(context: ProductContext, contract?: ProjectTasteContract): ActiveTasteLens;
