/** 3-Layer Taste Lens: Universal Hygiene + 5-Axis Dynamic Context + Project Contract. */
import { ProductContext, ProjectTasteContract } from "./models.js";
export declare const UNIVERSAL_HYGIENE_RULES: Array<{
    id: string;
    name: string;
    rule: string;
}>;
export declare function loadTasteContract(configPath?: string | null, searchDir?: string): ProjectTasteContract;
export declare function mergeContractIntoContext(context: ProductContext, contract: ProjectTasteContract): ProductContext;
export interface ActiveTasteLens {
    calibration_mode: string;
    calibration_warning: string | null;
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
