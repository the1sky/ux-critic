/** 3-Layer Taste Lens + Personal Taste Profile: Universal Hygiene + 5-Axis Context + Surface Mode Benchmarks + Personal/Project Contracts. */
import { PersonalTasteProfile, ProductContext, ProjectTasteContract, SurfaceMode, TasteExemplar } from "./models.js";
export declare const UNIVERSAL_HYGIENE_RULES: Array<{
    id: string;
    name: string;
    rule: string;
}>;
/** Impeccable-inspired surface modes with world-class Taste Anchors deciding what 95/100 craft looks like. */
export declare const SURFACE_MODE_PROFILES: Record<Exclude<SurfaceMode, "auto">, {
    label: string;
    priority: string;
    aesthetic_bar: string;
    preferred_moves: string[];
    benchmark_anchors: string[];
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
export declare function resolvePersonalProfilePath(homeDir?: string | null): string;
export declare function loadPersonalTasteProfile(profilePath?: string | null, homeDir?: string | null): PersonalTasteProfile;
export declare function serializePersonalTasteProfileToml(profile: PersonalTasteProfile): string;
export declare function initPersonalTasteProfile(options?: {
    homeDir?: string | null;
    force?: boolean;
    dryRun?: boolean;
}): {
    created: boolean;
    already_existed: boolean;
    dry_run: boolean;
    path: string;
    profile: PersonalTasteProfile;
};
export declare function appendTasteExemplar(input: {
    title: string;
    rejected: string;
    preferred: string;
    why: string;
    tags?: string[];
}, options?: {
    homeDir?: string | null;
}): {
    path: string;
    exemplar: TasteExemplar;
    deduplicated: boolean;
    total_exemplars: number;
};
export declare function removeTasteExemplar(id: string, options?: {
    homeDir?: string | null;
}): {
    path: string;
    removed: boolean;
    id: string;
    total_exemplars: number;
};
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
    micro_craft_and_subtraction_guidance: string;
    creative_preservation_guidance: string;
    ai_native_ux_guidance: string;
    calm_ui_and_motion_guidance: string;
    axes_summary: Record<string, string>;
    dimension_weights: Record<string, number>;
    layer0_personal_taste_profile: PersonalTasteProfile;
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
export declare function buildActiveTasteLens(context: ProductContext, contract?: ProjectTasteContract, personalProfile?: PersonalTasteProfile): ActiveTasteLens;
