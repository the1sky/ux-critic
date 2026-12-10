/** Core Zod schemas and TypeScript types for ux-critic. */
import { z } from "zod";
export declare const PlatformTypeSchema: z.ZodEnum<["web", "desktop", "mobile", "ai_native"]>;
export type PlatformType = z.infer<typeof PlatformTypeSchema>;
export declare const SurfaceModeSchema: z.ZodEnum<["auto", "persuade", "operate", "read", "experience"]>;
export type SurfaceMode = z.infer<typeof SurfaceModeSchema>;
export declare const SeveritySchema: z.ZodEnum<["P0_BLOCKER", "P1_FRICTION", "P2_CRAFT", "NITPICK"]>;
export type Severity = z.infer<typeof SeveritySchema>;
export declare const CategorySchema: z.ZodEnum<["clarity", "visual_craft", "aesthetic", "ai_slop", "copy_redundancy", "flow_coherence", "ai_native_ux", "interaction_feedback", "microcopy", "cognitive_load", "edge_case", "responsive", "accessibility"]>;
export type Category = z.infer<typeof CategorySchema>;
export declare const ContextAxesSchema: z.ZodObject<{
    user_expertise: z.ZodDefault<z.ZodNumber>;
    usage_frequency: z.ZodDefault<z.ZodNumber>;
    action_risk: z.ZodDefault<z.ZodNumber>;
    primary_intent: z.ZodDefault<z.ZodNumber>;
    mobility_context: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    user_expertise: number;
    usage_frequency: number;
    action_risk: number;
    primary_intent: number;
    mobility_context: number;
}, {
    user_expertise?: number | undefined;
    usage_frequency?: number | undefined;
    action_risk?: number | undefined;
    primary_intent?: number | undefined;
    mobility_context?: number | undefined;
}>;
export type ContextAxes = z.infer<typeof ContextAxesSchema>;
export declare const ProductContextSchema: z.ZodObject<{
    target: z.ZodString;
    platform: z.ZodDefault<z.ZodEnum<["web", "desktop", "mobile", "ai_native"]>>;
    surface_mode: z.ZodDefault<z.ZodEnum<["auto", "persuade", "operate", "read", "experience"]>>;
    summary: z.ZodDefault<z.ZodString>;
    target_user: z.ZodDefault<z.ZodString>;
    calibration_mode: z.ZodDefault<z.ZodEnum<["explicit", "inferred", "uncalibrated"]>>;
    axes: z.ZodDefault<z.ZodObject<{
        user_expertise: z.ZodDefault<z.ZodNumber>;
        usage_frequency: z.ZodDefault<z.ZodNumber>;
        action_risk: z.ZodDefault<z.ZodNumber>;
        primary_intent: z.ZodDefault<z.ZodNumber>;
        mobility_context: z.ZodDefault<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        user_expertise: number;
        usage_frequency: number;
        action_risk: number;
        primary_intent: number;
        mobility_context: number;
    }, {
        user_expertise?: number | undefined;
        usage_frequency?: number | undefined;
        action_risk?: number | undefined;
        primary_intent?: number | undefined;
        mobility_context?: number | undefined;
    }>>;
    reference_benchmarks: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    assumptions: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    summary: string;
    target: string;
    platform: "desktop" | "mobile" | "web" | "ai_native";
    surface_mode: "auto" | "persuade" | "operate" | "read" | "experience";
    target_user: string;
    calibration_mode: "explicit" | "inferred" | "uncalibrated";
    axes: {
        user_expertise: number;
        usage_frequency: number;
        action_risk: number;
        primary_intent: number;
        mobility_context: number;
    };
    reference_benchmarks: string[];
    assumptions: string[];
}, {
    target: string;
    summary?: string | undefined;
    platform?: "desktop" | "mobile" | "web" | "ai_native" | undefined;
    surface_mode?: "auto" | "persuade" | "operate" | "read" | "experience" | undefined;
    target_user?: string | undefined;
    calibration_mode?: "explicit" | "inferred" | "uncalibrated" | undefined;
    axes?: {
        user_expertise?: number | undefined;
        usage_frequency?: number | undefined;
        action_risk?: number | undefined;
        primary_intent?: number | undefined;
        mobility_context?: number | undefined;
    } | undefined;
    reference_benchmarks?: string[] | undefined;
    assumptions?: string[] | undefined;
}>;
export type ProductContext = z.infer<typeof ProductContextSchema>;
export declare const IntentionalTradeoffSchema: z.ZodObject<{
    id: z.ZodString;
    rule: z.ZodString;
    reason: z.ZodString;
    keywords: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    reason: string;
    id: string;
    rule: string;
    keywords: string[];
}, {
    reason: string;
    id: string;
    rule: string;
    keywords?: string[] | undefined;
}>;
export type IntentionalTradeoff = z.infer<typeof IntentionalTradeoffSchema>;
export declare const ProjectTasteContractSchema: z.ZodObject<{
    source_path: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    summary: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    target_user: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    platform: z.ZodOptional<z.ZodNullable<z.ZodEnum<["web", "desktop", "mobile", "ai_native"]>>>;
    surface_mode: z.ZodOptional<z.ZodNullable<z.ZodEnum<["auto", "persuade", "operate", "read", "experience"]>>>;
    axes: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodNumber>>;
    reference_benchmarks: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    tone_notes: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    pet_peeves: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    intentional_tradeoffs: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        rule: z.ZodString;
        reason: z.ZodString;
        keywords: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    }, "strip", z.ZodTypeAny, {
        reason: string;
        id: string;
        rule: string;
        keywords: string[];
    }, {
        reason: string;
        id: string;
        rule: string;
        keywords?: string[] | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    axes: Record<string, number>;
    reference_benchmarks: string[];
    source_path: string | null;
    tone_notes: string[];
    pet_peeves: string[];
    intentional_tradeoffs: {
        reason: string;
        id: string;
        rule: string;
        keywords: string[];
    }[];
    summary?: string | null | undefined;
    platform?: "desktop" | "mobile" | "web" | "ai_native" | null | undefined;
    surface_mode?: "auto" | "persuade" | "operate" | "read" | "experience" | null | undefined;
    target_user?: string | null | undefined;
}, {
    summary?: string | null | undefined;
    platform?: "desktop" | "mobile" | "web" | "ai_native" | null | undefined;
    surface_mode?: "auto" | "persuade" | "operate" | "read" | "experience" | null | undefined;
    target_user?: string | null | undefined;
    axes?: Record<string, number> | undefined;
    reference_benchmarks?: string[] | undefined;
    source_path?: string | null | undefined;
    tone_notes?: string[] | undefined;
    pet_peeves?: string[] | undefined;
    intentional_tradeoffs?: {
        reason: string;
        id: string;
        rule: string;
        keywords?: string[] | undefined;
    }[] | undefined;
}>;
export type ProjectTasteContract = z.infer<typeof ProjectTasteContractSchema>;
export declare const TasteExemplarSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    rejected: z.ZodString;
    preferred: z.ZodString;
    why: z.ZodString;
    tags: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    recorded_at: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    id: string;
    title: string;
    rejected: string;
    preferred: string;
    why: string;
    tags: string[];
    recorded_at: string;
}, {
    id: string;
    title: string;
    rejected: string;
    preferred: string;
    why: string;
    tags?: string[] | undefined;
    recorded_at?: string | undefined;
}>;
export type TasteExemplar = z.infer<typeof TasteExemplarSchema>;
export declare const PersonalTasteProfileSchema: z.ZodObject<{
    source_path: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    favorite_benchmarks: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    aesthetic_stances: z.ZodDefault<z.ZodObject<{
        depth_preference: z.ZodDefault<z.ZodString>;
        density_preference: z.ZodDefault<z.ZodString>;
        motion_preference: z.ZodDefault<z.ZodString>;
        theme_preference: z.ZodDefault<z.ZodString>;
        creative_preference: z.ZodDefault<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        depth_preference: string;
        density_preference: string;
        motion_preference: string;
        theme_preference: string;
        creative_preference: string;
    }, {
        depth_preference?: string | undefined;
        density_preference?: string | undefined;
        motion_preference?: string | undefined;
        theme_preference?: string | undefined;
        creative_preference?: string | undefined;
    }>>;
    pet_peeves: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    exemplars: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        rejected: z.ZodString;
        preferred: z.ZodString;
        why: z.ZodString;
        tags: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        recorded_at: z.ZodDefault<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        title: string;
        rejected: string;
        preferred: string;
        why: string;
        tags: string[];
        recorded_at: string;
    }, {
        id: string;
        title: string;
        rejected: string;
        preferred: string;
        why: string;
        tags?: string[] | undefined;
        recorded_at?: string | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    source_path: string | null;
    pet_peeves: string[];
    favorite_benchmarks: string[];
    aesthetic_stances: {
        depth_preference: string;
        density_preference: string;
        motion_preference: string;
        theme_preference: string;
        creative_preference: string;
    };
    exemplars: {
        id: string;
        title: string;
        rejected: string;
        preferred: string;
        why: string;
        tags: string[];
        recorded_at: string;
    }[];
}, {
    source_path?: string | null | undefined;
    pet_peeves?: string[] | undefined;
    favorite_benchmarks?: string[] | undefined;
    aesthetic_stances?: {
        depth_preference?: string | undefined;
        density_preference?: string | undefined;
        motion_preference?: string | undefined;
        theme_preference?: string | undefined;
        creative_preference?: string | undefined;
    } | undefined;
    exemplars?: {
        id: string;
        title: string;
        rejected: string;
        preferred: string;
        why: string;
        tags?: string[] | undefined;
        recorded_at?: string | undefined;
    }[] | undefined;
}>;
export type PersonalTasteProfile = z.infer<typeof PersonalTasteProfileSchema>;
export declare const StepRecordSchema: z.ZodObject<{
    step_id: z.ZodString;
    timestamp: z.ZodDefault<z.ZodString>;
    driver: z.ZodDefault<z.ZodEnum<["playwright", "computer_use", "manual"]>>;
    action: z.ZodString;
    expected: z.ZodString;
    actual: z.ZodString;
    expectation_gap: z.ZodDefault<z.ZodBoolean>;
    viewport: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    elapsed_ms: z.ZodDefault<z.ZodNullable<z.ZodNumber>>;
    before_image: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    after_image: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    diff_image: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    visual_diff_metrics: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    notes: z.ZodDefault<z.ZodNullable<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    diff_image: string | null;
    viewport: string | null;
    expected: string;
    step_id: string;
    timestamp: string;
    driver: "playwright" | "computer_use" | "manual";
    action: string;
    actual: string;
    expectation_gap: boolean;
    elapsed_ms: number | null;
    before_image: string | null;
    after_image: string | null;
    visual_diff_metrics: Record<string, unknown>;
    notes: string | null;
}, {
    expected: string;
    step_id: string;
    action: string;
    actual: string;
    diff_image?: string | null | undefined;
    viewport?: string | null | undefined;
    timestamp?: string | undefined;
    driver?: "playwright" | "computer_use" | "manual" | undefined;
    expectation_gap?: boolean | undefined;
    elapsed_ms?: number | null | undefined;
    before_image?: string | null | undefined;
    after_image?: string | null | undefined;
    visual_diff_metrics?: Record<string, unknown> | undefined;
    notes?: string | null | undefined;
}>;
export type StepRecord = z.infer<typeof StepRecordSchema>;
export declare const EvidenceSchema: z.ZodObject<{
    repro_steps: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    screenshots: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    step_ids: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    target_selector: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    probe_metrics: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    observed_quote: z.ZodDefault<z.ZodNullable<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    screenshots: string[];
    repro_steps: string[];
    step_ids: string[];
    target_selector: string | null;
    probe_metrics: Record<string, unknown>;
    observed_quote: string | null;
}, {
    screenshots?: string[] | undefined;
    repro_steps?: string[] | undefined;
    step_ids?: string[] | undefined;
    target_selector?: string | null | undefined;
    probe_metrics?: Record<string, unknown> | undefined;
    observed_quote?: string | null | undefined;
}>;
export type Evidence = z.infer<typeof EvidenceSchema>;
export declare const DualWhySchema: z.ZodObject<{
    user_impact: z.ZodString;
    product_impact: z.ZodString;
}, "strip", z.ZodTypeAny, {
    user_impact: string;
    product_impact: string;
}, {
    user_impact: string;
    product_impact: string;
}>;
export type DualWhy = z.infer<typeof DualWhySchema>;
export declare const RecommendationSchema: z.ZodObject<{
    quick_win: z.ZodString;
    ideal_fix: z.ZodString;
}, "strip", z.ZodTypeAny, {
    quick_win: string;
    ideal_fix: string;
}, {
    quick_win: string;
    ideal_fix: string;
}>;
export type Recommendation = z.infer<typeof RecommendationSchema>;
export declare const FindingSchema: z.ZodObject<{
    id: z.ZodString;
    severity: z.ZodEnum<["P0_BLOCKER", "P1_FRICTION", "P2_CRAFT", "NITPICK"]>;
    category: z.ZodEnum<["clarity", "visual_craft", "aesthetic", "ai_slop", "copy_redundancy", "flow_coherence", "ai_native_ux", "interaction_feedback", "microcopy", "cognitive_load", "edge_case", "responsive", "accessibility"]>;
    taste_principle: z.ZodString;
    viewport: z.ZodDefault<z.ZodString>;
    context_link: z.ZodDefault<z.ZodString>;
    evidence: z.ZodObject<{
        repro_steps: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        screenshots: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        step_ids: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        target_selector: z.ZodDefault<z.ZodNullable<z.ZodString>>;
        probe_metrics: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        observed_quote: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    }, "strip", z.ZodTypeAny, {
        screenshots: string[];
        repro_steps: string[];
        step_ids: string[];
        target_selector: string | null;
        probe_metrics: Record<string, unknown>;
        observed_quote: string | null;
    }, {
        screenshots?: string[] | undefined;
        repro_steps?: string[] | undefined;
        step_ids?: string[] | undefined;
        target_selector?: string | null | undefined;
        probe_metrics?: Record<string, unknown> | undefined;
        observed_quote?: string | null | undefined;
    }>;
    what: z.ZodString;
    why: z.ZodObject<{
        user_impact: z.ZodString;
        product_impact: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        user_impact: string;
        product_impact: string;
    }, {
        user_impact: string;
        product_impact: string;
    }>;
    recommendation: z.ZodObject<{
        quick_win: z.ZodString;
        ideal_fix: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        quick_win: string;
        ideal_fix: string;
    }, {
        quick_win: string;
        ideal_fix: string;
    }>;
    verification_hint: z.ZodString;
    tradeoff_override_reason: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    created_at: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    viewport: string;
    id: string;
    why: {
        user_impact: string;
        product_impact: string;
    };
    severity: "P0_BLOCKER" | "P1_FRICTION" | "P2_CRAFT" | "NITPICK";
    category: "ai_slop" | "aesthetic" | "copy_redundancy" | "flow_coherence" | "interaction_feedback" | "clarity" | "visual_craft" | "ai_native_ux" | "microcopy" | "cognitive_load" | "edge_case" | "responsive" | "accessibility";
    taste_principle: string;
    context_link: string;
    evidence: {
        screenshots: string[];
        repro_steps: string[];
        step_ids: string[];
        target_selector: string | null;
        probe_metrics: Record<string, unknown>;
        observed_quote: string | null;
    };
    what: string;
    recommendation: {
        quick_win: string;
        ideal_fix: string;
    };
    verification_hint: string;
    tradeoff_override_reason: string | null;
    created_at: string;
}, {
    id: string;
    why: {
        user_impact: string;
        product_impact: string;
    };
    severity: "P0_BLOCKER" | "P1_FRICTION" | "P2_CRAFT" | "NITPICK";
    category: "ai_slop" | "aesthetic" | "copy_redundancy" | "flow_coherence" | "interaction_feedback" | "clarity" | "visual_craft" | "ai_native_ux" | "microcopy" | "cognitive_load" | "edge_case" | "responsive" | "accessibility";
    taste_principle: string;
    evidence: {
        screenshots?: string[] | undefined;
        repro_steps?: string[] | undefined;
        step_ids?: string[] | undefined;
        target_selector?: string | null | undefined;
        probe_metrics?: Record<string, unknown> | undefined;
        observed_quote?: string | null | undefined;
    };
    what: string;
    recommendation: {
        quick_win: string;
        ideal_fix: string;
    };
    verification_hint: string;
    viewport?: string | undefined;
    context_link?: string | undefined;
    tradeoff_override_reason?: string | null | undefined;
    created_at?: string | undefined;
}>;
export type Finding = z.infer<typeof FindingSchema>;
export declare const AestheticAssessmentSchema: z.ZodObject<{
    surface_mode: z.ZodDefault<z.ZodEnum<["auto", "persuade", "operate", "read", "experience"]>>;
    signature_keep_list: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    overall_verdict: z.ZodString;
    typography_and_hierarchy: z.ZodDefault<z.ZodString>;
    color_and_restraint: z.ZodDefault<z.ZodString>;
    spacing_and_rhythm: z.ZodDefault<z.ZodString>;
    strengths: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    top_gaps: z.ZodArray<z.ZodString, "many">;
    recommended_moves: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    updated_at: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    surface_mode: "auto" | "persuade" | "operate" | "read" | "experience";
    signature_keep_list: string[];
    overall_verdict: string;
    typography_and_hierarchy: string;
    color_and_restraint: string;
    spacing_and_rhythm: string;
    strengths: string[];
    top_gaps: string[];
    recommended_moves: string[];
    updated_at: string;
}, {
    overall_verdict: string;
    top_gaps: string[];
    surface_mode?: "auto" | "persuade" | "operate" | "read" | "experience" | undefined;
    signature_keep_list?: string[] | undefined;
    typography_and_hierarchy?: string | undefined;
    color_and_restraint?: string | undefined;
    spacing_and_rhythm?: string | undefined;
    strengths?: string[] | undefined;
    recommended_moves?: string[] | undefined;
    updated_at?: string | undefined;
}>;
export type AestheticAssessment = z.infer<typeof AestheticAssessmentSchema>;
export declare const AiSlopAssessmentSchema: z.ZodObject<{
    slop_level: z.ZodEnum<["none", "mild", "moderate", "heavy"]>;
    swap_test_passed: z.ZodBoolean;
    swap_test_note: z.ZodString;
    tells_detected: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    direction_anchor: z.ZodDefault<z.ZodString>;
    recommended_passes: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    summary_advice: z.ZodString;
    updated_at: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    updated_at: string;
    slop_level: "none" | "mild" | "moderate" | "heavy";
    swap_test_passed: boolean;
    swap_test_note: string;
    tells_detected: string[];
    direction_anchor: string;
    recommended_passes: string[];
    summary_advice: string;
}, {
    slop_level: "none" | "mild" | "moderate" | "heavy";
    swap_test_passed: boolean;
    swap_test_note: string;
    summary_advice: string;
    updated_at?: string | undefined;
    tells_detected?: string[] | undefined;
    direction_anchor?: string | undefined;
    recommended_passes?: string[] | undefined;
}>;
export type AiSlopAssessment = z.infer<typeof AiSlopAssessmentSchema>;
export declare const CopyCutCandidateSchema: z.ZodObject<{
    location: z.ZodString;
    original: z.ZodString;
    action: z.ZodEnum<["delete", "trim", "merge"]>;
    suggested: z.ZodDefault<z.ZodString>;
    why_unnecessary: z.ZodString;
}, "strip", z.ZodTypeAny, {
    action: "trim" | "delete" | "merge";
    location: string;
    original: string;
    suggested: string;
    why_unnecessary: string;
}, {
    action: "trim" | "delete" | "merge";
    location: string;
    original: string;
    why_unnecessary: string;
    suggested?: string | undefined;
}>;
export type CopyCutCandidate = z.infer<typeof CopyCutCandidateSchema>;
export declare const CopyAuditAssessmentSchema: z.ZodObject<{
    bloat_level: z.ZodEnum<["lean", "mild", "bloated", "severe"]>;
    summary_verdict: z.ZodString;
    cut_candidates: z.ZodDefault<z.ZodArray<z.ZodObject<{
        location: z.ZodString;
        original: z.ZodString;
        action: z.ZodEnum<["delete", "trim", "merge"]>;
        suggested: z.ZodDefault<z.ZodString>;
        why_unnecessary: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        action: "trim" | "delete" | "merge";
        location: string;
        original: string;
        suggested: string;
        why_unnecessary: string;
    }, {
        action: "trim" | "delete" | "merge";
        location: string;
        original: string;
        why_unnecessary: string;
        suggested?: string | undefined;
    }>, "many">>;
    preserved_critical_copy: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    updated_at: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    updated_at: string;
    bloat_level: "mild" | "lean" | "bloated" | "severe";
    summary_verdict: string;
    cut_candidates: {
        action: "trim" | "delete" | "merge";
        location: string;
        original: string;
        suggested: string;
        why_unnecessary: string;
    }[];
    preserved_critical_copy: string[];
}, {
    bloat_level: "mild" | "lean" | "bloated" | "severe";
    summary_verdict: string;
    updated_at?: string | undefined;
    cut_candidates?: {
        action: "trim" | "delete" | "merge";
        location: string;
        original: string;
        why_unnecessary: string;
        suggested?: string | undefined;
    }[] | undefined;
    preserved_critical_copy?: string[] | undefined;
}>;
export type CopyAuditAssessment = z.infer<typeof CopyAuditAssessmentSchema>;
export declare const FlowJourneyCheckSchema: z.ZodObject<{
    journey: z.ZodString;
    step_entry: z.ZodString;
    expected_outcome: z.ZodString;
    actual_outcome: z.ZodString;
    status: z.ZodEnum<["coherent", "friction", "broken"]>;
    break_type: z.ZodDefault<z.ZodEnum<["none", "fake_control", "state_drift", "terminology_drift", "dead_end", "precondition_bug"]>>;
}, "strip", z.ZodTypeAny, {
    status: "coherent" | "friction" | "broken";
    journey: string;
    step_entry: string;
    expected_outcome: string;
    actual_outcome: string;
    break_type: "none" | "fake_control" | "state_drift" | "terminology_drift" | "dead_end" | "precondition_bug";
}, {
    status: "coherent" | "friction" | "broken";
    journey: string;
    step_entry: string;
    expected_outcome: string;
    actual_outcome: string;
    break_type?: "none" | "fake_control" | "state_drift" | "terminology_drift" | "dead_end" | "precondition_bug" | undefined;
}>;
export type FlowJourneyCheck = z.infer<typeof FlowJourneyCheckSchema>;
export declare const FlowCoherenceAssessmentSchema: z.ZodObject<{
    coherence_level: z.ZodEnum<["coherent", "minor_gaps", "fragmented", "broken"]>;
    summary_verdict: z.ZodString;
    journeys_tested: z.ZodDefault<z.ZodArray<z.ZodObject<{
        journey: z.ZodString;
        step_entry: z.ZodString;
        expected_outcome: z.ZodString;
        actual_outcome: z.ZodString;
        status: z.ZodEnum<["coherent", "friction", "broken"]>;
        break_type: z.ZodDefault<z.ZodEnum<["none", "fake_control", "state_drift", "terminology_drift", "dead_end", "precondition_bug"]>>;
    }, "strip", z.ZodTypeAny, {
        status: "coherent" | "friction" | "broken";
        journey: string;
        step_entry: string;
        expected_outcome: string;
        actual_outcome: string;
        break_type: "none" | "fake_control" | "state_drift" | "terminology_drift" | "dead_end" | "precondition_bug";
    }, {
        status: "coherent" | "friction" | "broken";
        journey: string;
        step_entry: string;
        expected_outcome: string;
        actual_outcome: string;
        break_type?: "none" | "fake_control" | "state_drift" | "terminology_drift" | "dead_end" | "precondition_bug" | undefined;
    }>, "many">>;
    terminology_conflicts: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    broken_controls_or_dead_ends: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    persistence_and_navigation_note: z.ZodDefault<z.ZodString>;
    updated_at: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    updated_at: string;
    summary_verdict: string;
    coherence_level: "coherent" | "broken" | "minor_gaps" | "fragmented";
    journeys_tested: {
        status: "coherent" | "friction" | "broken";
        journey: string;
        step_entry: string;
        expected_outcome: string;
        actual_outcome: string;
        break_type: "none" | "fake_control" | "state_drift" | "terminology_drift" | "dead_end" | "precondition_bug";
    }[];
    terminology_conflicts: string[];
    broken_controls_or_dead_ends: string[];
    persistence_and_navigation_note: string;
}, {
    summary_verdict: string;
    coherence_level: "coherent" | "broken" | "minor_gaps" | "fragmented";
    updated_at?: string | undefined;
    journeys_tested?: {
        status: "coherent" | "friction" | "broken";
        journey: string;
        step_entry: string;
        expected_outcome: string;
        actual_outcome: string;
        break_type?: "none" | "fake_control" | "state_drift" | "terminology_drift" | "dead_end" | "precondition_bug" | undefined;
    }[] | undefined;
    terminology_conflicts?: string[] | undefined;
    broken_controls_or_dead_ends?: string[] | undefined;
    persistence_and_navigation_note?: string | undefined;
}>;
export type FlowCoherenceAssessment = z.infer<typeof FlowCoherenceAssessmentSchema>;
export declare const AiNativeUxAssessmentSchema: z.ZodObject<{
    ai_surface_detected: z.ZodDefault<z.ZodBoolean>;
    maturity_level: z.ZodEnum<["exemplary", "usable", "black_box", "broken"]>;
    summary_verdict: z.ZodString;
    glass_box_transparency: z.ZodDefault<z.ZodString>;
    guardrails_and_undo: z.ZodDefault<z.ZodString>;
    context_integration: z.ZodDefault<z.ZodString>;
    streaming_stability: z.ZodDefault<z.ZodString>;
    top_ai_ux_gaps: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    updated_at: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    updated_at: string;
    summary_verdict: string;
    ai_surface_detected: boolean;
    maturity_level: "broken" | "exemplary" | "usable" | "black_box";
    glass_box_transparency: string;
    guardrails_and_undo: string;
    context_integration: string;
    streaming_stability: string;
    top_ai_ux_gaps: string[];
}, {
    summary_verdict: string;
    maturity_level: "broken" | "exemplary" | "usable" | "black_box";
    updated_at?: string | undefined;
    ai_surface_detected?: boolean | undefined;
    glass_box_transparency?: string | undefined;
    guardrails_and_undo?: string | undefined;
    context_integration?: string | undefined;
    streaming_stability?: string | undefined;
    top_ai_ux_gaps?: string[] | undefined;
}>;
export type AiNativeUxAssessment = z.infer<typeof AiNativeUxAssessmentSchema>;
export declare const RegressionVisualDeltaSchema: z.ZodObject<{
    viewport: z.ZodString;
    previous_image: z.ZodString;
    current_image: z.ZodString;
    diff_image: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    changed_pct: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    diff_image: string | null;
    viewport: string;
    previous_image: string;
    current_image: string;
    changed_pct: number;
}, {
    viewport: string;
    previous_image: string;
    current_image: string;
    changed_pct: number;
    diff_image?: string | null | undefined;
}>;
export type RegressionVisualDelta = z.infer<typeof RegressionVisualDeltaSchema>;
export declare const RegressionMetricDeltaSchema: z.ZodObject<{
    metric: z.ZodString;
    viewport: z.ZodDefault<z.ZodString>;
    previous: z.ZodNumber;
    current: z.ZodNumber;
    direction: z.ZodEnum<["improved", "regressed", "unchanged"]>;
}, "strip", z.ZodTypeAny, {
    viewport: string;
    metric: string;
    previous: number;
    current: number;
    direction: "improved" | "regressed" | "unchanged";
}, {
    metric: string;
    previous: number;
    current: number;
    direction: "improved" | "regressed" | "unchanged";
    viewport?: string | undefined;
}>;
export type RegressionMetricDelta = z.infer<typeof RegressionMetricDeltaSchema>;
export declare const RegressionGuardSummarySchema: z.ZodObject<{
    previous_session_id: z.ZodString;
    previous_updated_at: z.ZodString;
    round_number: z.ZodDefault<z.ZodNumber>;
    status: z.ZodEnum<["regressed", "improved", "converged", "mixed"]>;
    convergence_verdict: z.ZodEnum<["stop_recommended", "fix_regressions_first", "continue_targeted_fixes"]>;
    convergence_note: z.ZodString;
    regressions_detected: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    fixed_since_previous: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    persisting_red_flags: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    metric_deltas: z.ZodDefault<z.ZodArray<z.ZodObject<{
        metric: z.ZodString;
        viewport: z.ZodDefault<z.ZodString>;
        previous: z.ZodNumber;
        current: z.ZodNumber;
        direction: z.ZodEnum<["improved", "regressed", "unchanged"]>;
    }, "strip", z.ZodTypeAny, {
        viewport: string;
        metric: string;
        previous: number;
        current: number;
        direction: "improved" | "regressed" | "unchanged";
    }, {
        metric: string;
        previous: number;
        current: number;
        direction: "improved" | "regressed" | "unchanged";
        viewport?: string | undefined;
    }>, "many">>;
    visual_deltas: z.ZodDefault<z.ZodArray<z.ZodObject<{
        viewport: z.ZodString;
        previous_image: z.ZodString;
        current_image: z.ZodString;
        diff_image: z.ZodDefault<z.ZodNullable<z.ZodString>>;
        changed_pct: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        diff_image: string | null;
        viewport: string;
        previous_image: string;
        current_image: string;
        changed_pct: number;
    }, {
        viewport: string;
        previous_image: string;
        current_image: string;
        changed_pct: number;
        diff_image?: string | null | undefined;
    }>, "many">>;
    previous_decisions_locked: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    status: "improved" | "regressed" | "converged" | "mixed";
    previous_session_id: string;
    previous_updated_at: string;
    round_number: number;
    convergence_verdict: "stop_recommended" | "fix_regressions_first" | "continue_targeted_fixes";
    convergence_note: string;
    regressions_detected: string[];
    fixed_since_previous: string[];
    persisting_red_flags: string[];
    metric_deltas: {
        viewport: string;
        metric: string;
        previous: number;
        current: number;
        direction: "improved" | "regressed" | "unchanged";
    }[];
    visual_deltas: {
        diff_image: string | null;
        viewport: string;
        previous_image: string;
        current_image: string;
        changed_pct: number;
    }[];
    previous_decisions_locked: string[];
}, {
    status: "improved" | "regressed" | "converged" | "mixed";
    previous_session_id: string;
    previous_updated_at: string;
    convergence_verdict: "stop_recommended" | "fix_regressions_first" | "continue_targeted_fixes";
    convergence_note: string;
    round_number?: number | undefined;
    regressions_detected?: string[] | undefined;
    fixed_since_previous?: string[] | undefined;
    persisting_red_flags?: string[] | undefined;
    metric_deltas?: {
        metric: string;
        previous: number;
        current: number;
        direction: "improved" | "regressed" | "unchanged";
        viewport?: string | undefined;
    }[] | undefined;
    visual_deltas?: {
        viewport: string;
        previous_image: string;
        current_image: string;
        changed_pct: number;
        diff_image?: string | null | undefined;
    }[] | undefined;
    previous_decisions_locked?: string[] | undefined;
}>;
export type RegressionGuardSummary = z.infer<typeof RegressionGuardSummarySchema>;
export declare const AuditSessionSchema: z.ZodObject<{
    session_id: z.ZodString;
    created_at: z.ZodDefault<z.ZodString>;
    updated_at: z.ZodDefault<z.ZodString>;
    context: z.ZodObject<{
        target: z.ZodString;
        platform: z.ZodDefault<z.ZodEnum<["web", "desktop", "mobile", "ai_native"]>>;
        surface_mode: z.ZodDefault<z.ZodEnum<["auto", "persuade", "operate", "read", "experience"]>>;
        summary: z.ZodDefault<z.ZodString>;
        target_user: z.ZodDefault<z.ZodString>;
        calibration_mode: z.ZodDefault<z.ZodEnum<["explicit", "inferred", "uncalibrated"]>>;
        axes: z.ZodDefault<z.ZodObject<{
            user_expertise: z.ZodDefault<z.ZodNumber>;
            usage_frequency: z.ZodDefault<z.ZodNumber>;
            action_risk: z.ZodDefault<z.ZodNumber>;
            primary_intent: z.ZodDefault<z.ZodNumber>;
            mobility_context: z.ZodDefault<z.ZodNumber>;
        }, "strip", z.ZodTypeAny, {
            user_expertise: number;
            usage_frequency: number;
            action_risk: number;
            primary_intent: number;
            mobility_context: number;
        }, {
            user_expertise?: number | undefined;
            usage_frequency?: number | undefined;
            action_risk?: number | undefined;
            primary_intent?: number | undefined;
            mobility_context?: number | undefined;
        }>>;
        reference_benchmarks: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        assumptions: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    }, "strip", z.ZodTypeAny, {
        summary: string;
        target: string;
        platform: "desktop" | "mobile" | "web" | "ai_native";
        surface_mode: "auto" | "persuade" | "operate" | "read" | "experience";
        target_user: string;
        calibration_mode: "explicit" | "inferred" | "uncalibrated";
        axes: {
            user_expertise: number;
            usage_frequency: number;
            action_risk: number;
            primary_intent: number;
            mobility_context: number;
        };
        reference_benchmarks: string[];
        assumptions: string[];
    }, {
        target: string;
        summary?: string | undefined;
        platform?: "desktop" | "mobile" | "web" | "ai_native" | undefined;
        surface_mode?: "auto" | "persuade" | "operate" | "read" | "experience" | undefined;
        target_user?: string | undefined;
        calibration_mode?: "explicit" | "inferred" | "uncalibrated" | undefined;
        axes?: {
            user_expertise?: number | undefined;
            usage_frequency?: number | undefined;
            action_risk?: number | undefined;
            primary_intent?: number | undefined;
            mobility_context?: number | undefined;
        } | undefined;
        reference_benchmarks?: string[] | undefined;
        assumptions?: string[] | undefined;
    }>;
    contract: z.ZodDefault<z.ZodObject<{
        source_path: z.ZodDefault<z.ZodNullable<z.ZodString>>;
        summary: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        target_user: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        platform: z.ZodOptional<z.ZodNullable<z.ZodEnum<["web", "desktop", "mobile", "ai_native"]>>>;
        surface_mode: z.ZodOptional<z.ZodNullable<z.ZodEnum<["auto", "persuade", "operate", "read", "experience"]>>>;
        axes: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodNumber>>;
        reference_benchmarks: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        tone_notes: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        pet_peeves: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        intentional_tradeoffs: z.ZodDefault<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            rule: z.ZodString;
            reason: z.ZodString;
            keywords: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        }, "strip", z.ZodTypeAny, {
            reason: string;
            id: string;
            rule: string;
            keywords: string[];
        }, {
            reason: string;
            id: string;
            rule: string;
            keywords?: string[] | undefined;
        }>, "many">>;
    }, "strip", z.ZodTypeAny, {
        axes: Record<string, number>;
        reference_benchmarks: string[];
        source_path: string | null;
        tone_notes: string[];
        pet_peeves: string[];
        intentional_tradeoffs: {
            reason: string;
            id: string;
            rule: string;
            keywords: string[];
        }[];
        summary?: string | null | undefined;
        platform?: "desktop" | "mobile" | "web" | "ai_native" | null | undefined;
        surface_mode?: "auto" | "persuade" | "operate" | "read" | "experience" | null | undefined;
        target_user?: string | null | undefined;
    }, {
        summary?: string | null | undefined;
        platform?: "desktop" | "mobile" | "web" | "ai_native" | null | undefined;
        surface_mode?: "auto" | "persuade" | "operate" | "read" | "experience" | null | undefined;
        target_user?: string | null | undefined;
        axes?: Record<string, number> | undefined;
        reference_benchmarks?: string[] | undefined;
        source_path?: string | null | undefined;
        tone_notes?: string[] | undefined;
        pet_peeves?: string[] | undefined;
        intentional_tradeoffs?: {
            reason: string;
            id: string;
            rule: string;
            keywords?: string[] | undefined;
        }[] | undefined;
    }>>;
    steps: z.ZodDefault<z.ZodArray<z.ZodObject<{
        step_id: z.ZodString;
        timestamp: z.ZodDefault<z.ZodString>;
        driver: z.ZodDefault<z.ZodEnum<["playwright", "computer_use", "manual"]>>;
        action: z.ZodString;
        expected: z.ZodString;
        actual: z.ZodString;
        expectation_gap: z.ZodDefault<z.ZodBoolean>;
        viewport: z.ZodDefault<z.ZodNullable<z.ZodString>>;
        elapsed_ms: z.ZodDefault<z.ZodNullable<z.ZodNumber>>;
        before_image: z.ZodDefault<z.ZodNullable<z.ZodString>>;
        after_image: z.ZodDefault<z.ZodNullable<z.ZodString>>;
        diff_image: z.ZodDefault<z.ZodNullable<z.ZodString>>;
        visual_diff_metrics: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        notes: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    }, "strip", z.ZodTypeAny, {
        diff_image: string | null;
        viewport: string | null;
        expected: string;
        step_id: string;
        timestamp: string;
        driver: "playwright" | "computer_use" | "manual";
        action: string;
        actual: string;
        expectation_gap: boolean;
        elapsed_ms: number | null;
        before_image: string | null;
        after_image: string | null;
        visual_diff_metrics: Record<string, unknown>;
        notes: string | null;
    }, {
        expected: string;
        step_id: string;
        action: string;
        actual: string;
        diff_image?: string | null | undefined;
        viewport?: string | null | undefined;
        timestamp?: string | undefined;
        driver?: "playwright" | "computer_use" | "manual" | undefined;
        expectation_gap?: boolean | undefined;
        elapsed_ms?: number | null | undefined;
        before_image?: string | null | undefined;
        after_image?: string | null | undefined;
        visual_diff_metrics?: Record<string, unknown> | undefined;
        notes?: string | null | undefined;
    }>, "many">>;
    findings: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        severity: z.ZodEnum<["P0_BLOCKER", "P1_FRICTION", "P2_CRAFT", "NITPICK"]>;
        category: z.ZodEnum<["clarity", "visual_craft", "aesthetic", "ai_slop", "copy_redundancy", "flow_coherence", "ai_native_ux", "interaction_feedback", "microcopy", "cognitive_load", "edge_case", "responsive", "accessibility"]>;
        taste_principle: z.ZodString;
        viewport: z.ZodDefault<z.ZodString>;
        context_link: z.ZodDefault<z.ZodString>;
        evidence: z.ZodObject<{
            repro_steps: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
            screenshots: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
            step_ids: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
            target_selector: z.ZodDefault<z.ZodNullable<z.ZodString>>;
            probe_metrics: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
            observed_quote: z.ZodDefault<z.ZodNullable<z.ZodString>>;
        }, "strip", z.ZodTypeAny, {
            screenshots: string[];
            repro_steps: string[];
            step_ids: string[];
            target_selector: string | null;
            probe_metrics: Record<string, unknown>;
            observed_quote: string | null;
        }, {
            screenshots?: string[] | undefined;
            repro_steps?: string[] | undefined;
            step_ids?: string[] | undefined;
            target_selector?: string | null | undefined;
            probe_metrics?: Record<string, unknown> | undefined;
            observed_quote?: string | null | undefined;
        }>;
        what: z.ZodString;
        why: z.ZodObject<{
            user_impact: z.ZodString;
            product_impact: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            user_impact: string;
            product_impact: string;
        }, {
            user_impact: string;
            product_impact: string;
        }>;
        recommendation: z.ZodObject<{
            quick_win: z.ZodString;
            ideal_fix: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            quick_win: string;
            ideal_fix: string;
        }, {
            quick_win: string;
            ideal_fix: string;
        }>;
        verification_hint: z.ZodString;
        tradeoff_override_reason: z.ZodDefault<z.ZodNullable<z.ZodString>>;
        created_at: z.ZodDefault<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        viewport: string;
        id: string;
        why: {
            user_impact: string;
            product_impact: string;
        };
        severity: "P0_BLOCKER" | "P1_FRICTION" | "P2_CRAFT" | "NITPICK";
        category: "ai_slop" | "aesthetic" | "copy_redundancy" | "flow_coherence" | "interaction_feedback" | "clarity" | "visual_craft" | "ai_native_ux" | "microcopy" | "cognitive_load" | "edge_case" | "responsive" | "accessibility";
        taste_principle: string;
        context_link: string;
        evidence: {
            screenshots: string[];
            repro_steps: string[];
            step_ids: string[];
            target_selector: string | null;
            probe_metrics: Record<string, unknown>;
            observed_quote: string | null;
        };
        what: string;
        recommendation: {
            quick_win: string;
            ideal_fix: string;
        };
        verification_hint: string;
        tradeoff_override_reason: string | null;
        created_at: string;
    }, {
        id: string;
        why: {
            user_impact: string;
            product_impact: string;
        };
        severity: "P0_BLOCKER" | "P1_FRICTION" | "P2_CRAFT" | "NITPICK";
        category: "ai_slop" | "aesthetic" | "copy_redundancy" | "flow_coherence" | "interaction_feedback" | "clarity" | "visual_craft" | "ai_native_ux" | "microcopy" | "cognitive_load" | "edge_case" | "responsive" | "accessibility";
        taste_principle: string;
        evidence: {
            screenshots?: string[] | undefined;
            repro_steps?: string[] | undefined;
            step_ids?: string[] | undefined;
            target_selector?: string | null | undefined;
            probe_metrics?: Record<string, unknown> | undefined;
            observed_quote?: string | null | undefined;
        };
        what: string;
        recommendation: {
            quick_win: string;
            ideal_fix: string;
        };
        verification_hint: string;
        viewport?: string | undefined;
        context_link?: string | undefined;
        tradeoff_override_reason?: string | null | undefined;
        created_at?: string | undefined;
    }>, "many">>;
    web_probes: z.ZodDefault<z.ZodArray<z.ZodRecord<z.ZodString, z.ZodUnknown>, "many">>;
    code_probes: z.ZodDefault<z.ZodArray<z.ZodRecord<z.ZodString, z.ZodUnknown>, "many">>;
    aesthetic_assessment: z.ZodDefault<z.ZodNullable<z.ZodObject<{
        surface_mode: z.ZodDefault<z.ZodEnum<["auto", "persuade", "operate", "read", "experience"]>>;
        signature_keep_list: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        overall_verdict: z.ZodString;
        typography_and_hierarchy: z.ZodDefault<z.ZodString>;
        color_and_restraint: z.ZodDefault<z.ZodString>;
        spacing_and_rhythm: z.ZodDefault<z.ZodString>;
        strengths: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        top_gaps: z.ZodArray<z.ZodString, "many">;
        recommended_moves: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        updated_at: z.ZodDefault<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        surface_mode: "auto" | "persuade" | "operate" | "read" | "experience";
        signature_keep_list: string[];
        overall_verdict: string;
        typography_and_hierarchy: string;
        color_and_restraint: string;
        spacing_and_rhythm: string;
        strengths: string[];
        top_gaps: string[];
        recommended_moves: string[];
        updated_at: string;
    }, {
        overall_verdict: string;
        top_gaps: string[];
        surface_mode?: "auto" | "persuade" | "operate" | "read" | "experience" | undefined;
        signature_keep_list?: string[] | undefined;
        typography_and_hierarchy?: string | undefined;
        color_and_restraint?: string | undefined;
        spacing_and_rhythm?: string | undefined;
        strengths?: string[] | undefined;
        recommended_moves?: string[] | undefined;
        updated_at?: string | undefined;
    }>>>;
    ai_slop_assessment: z.ZodDefault<z.ZodNullable<z.ZodObject<{
        slop_level: z.ZodEnum<["none", "mild", "moderate", "heavy"]>;
        swap_test_passed: z.ZodBoolean;
        swap_test_note: z.ZodString;
        tells_detected: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        direction_anchor: z.ZodDefault<z.ZodString>;
        recommended_passes: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        summary_advice: z.ZodString;
        updated_at: z.ZodDefault<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        updated_at: string;
        slop_level: "none" | "mild" | "moderate" | "heavy";
        swap_test_passed: boolean;
        swap_test_note: string;
        tells_detected: string[];
        direction_anchor: string;
        recommended_passes: string[];
        summary_advice: string;
    }, {
        slop_level: "none" | "mild" | "moderate" | "heavy";
        swap_test_passed: boolean;
        swap_test_note: string;
        summary_advice: string;
        updated_at?: string | undefined;
        tells_detected?: string[] | undefined;
        direction_anchor?: string | undefined;
        recommended_passes?: string[] | undefined;
    }>>>;
    copy_assessment: z.ZodDefault<z.ZodNullable<z.ZodObject<{
        bloat_level: z.ZodEnum<["lean", "mild", "bloated", "severe"]>;
        summary_verdict: z.ZodString;
        cut_candidates: z.ZodDefault<z.ZodArray<z.ZodObject<{
            location: z.ZodString;
            original: z.ZodString;
            action: z.ZodEnum<["delete", "trim", "merge"]>;
            suggested: z.ZodDefault<z.ZodString>;
            why_unnecessary: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            action: "trim" | "delete" | "merge";
            location: string;
            original: string;
            suggested: string;
            why_unnecessary: string;
        }, {
            action: "trim" | "delete" | "merge";
            location: string;
            original: string;
            why_unnecessary: string;
            suggested?: string | undefined;
        }>, "many">>;
        preserved_critical_copy: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        updated_at: z.ZodDefault<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        updated_at: string;
        bloat_level: "mild" | "lean" | "bloated" | "severe";
        summary_verdict: string;
        cut_candidates: {
            action: "trim" | "delete" | "merge";
            location: string;
            original: string;
            suggested: string;
            why_unnecessary: string;
        }[];
        preserved_critical_copy: string[];
    }, {
        bloat_level: "mild" | "lean" | "bloated" | "severe";
        summary_verdict: string;
        updated_at?: string | undefined;
        cut_candidates?: {
            action: "trim" | "delete" | "merge";
            location: string;
            original: string;
            why_unnecessary: string;
            suggested?: string | undefined;
        }[] | undefined;
        preserved_critical_copy?: string[] | undefined;
    }>>>;
    flow_assessment: z.ZodDefault<z.ZodNullable<z.ZodObject<{
        coherence_level: z.ZodEnum<["coherent", "minor_gaps", "fragmented", "broken"]>;
        summary_verdict: z.ZodString;
        journeys_tested: z.ZodDefault<z.ZodArray<z.ZodObject<{
            journey: z.ZodString;
            step_entry: z.ZodString;
            expected_outcome: z.ZodString;
            actual_outcome: z.ZodString;
            status: z.ZodEnum<["coherent", "friction", "broken"]>;
            break_type: z.ZodDefault<z.ZodEnum<["none", "fake_control", "state_drift", "terminology_drift", "dead_end", "precondition_bug"]>>;
        }, "strip", z.ZodTypeAny, {
            status: "coherent" | "friction" | "broken";
            journey: string;
            step_entry: string;
            expected_outcome: string;
            actual_outcome: string;
            break_type: "none" | "fake_control" | "state_drift" | "terminology_drift" | "dead_end" | "precondition_bug";
        }, {
            status: "coherent" | "friction" | "broken";
            journey: string;
            step_entry: string;
            expected_outcome: string;
            actual_outcome: string;
            break_type?: "none" | "fake_control" | "state_drift" | "terminology_drift" | "dead_end" | "precondition_bug" | undefined;
        }>, "many">>;
        terminology_conflicts: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        broken_controls_or_dead_ends: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        persistence_and_navigation_note: z.ZodDefault<z.ZodString>;
        updated_at: z.ZodDefault<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        updated_at: string;
        summary_verdict: string;
        coherence_level: "coherent" | "broken" | "minor_gaps" | "fragmented";
        journeys_tested: {
            status: "coherent" | "friction" | "broken";
            journey: string;
            step_entry: string;
            expected_outcome: string;
            actual_outcome: string;
            break_type: "none" | "fake_control" | "state_drift" | "terminology_drift" | "dead_end" | "precondition_bug";
        }[];
        terminology_conflicts: string[];
        broken_controls_or_dead_ends: string[];
        persistence_and_navigation_note: string;
    }, {
        summary_verdict: string;
        coherence_level: "coherent" | "broken" | "minor_gaps" | "fragmented";
        updated_at?: string | undefined;
        journeys_tested?: {
            status: "coherent" | "friction" | "broken";
            journey: string;
            step_entry: string;
            expected_outcome: string;
            actual_outcome: string;
            break_type?: "none" | "fake_control" | "state_drift" | "terminology_drift" | "dead_end" | "precondition_bug" | undefined;
        }[] | undefined;
        terminology_conflicts?: string[] | undefined;
        broken_controls_or_dead_ends?: string[] | undefined;
        persistence_and_navigation_note?: string | undefined;
    }>>>;
    ai_native_assessment: z.ZodDefault<z.ZodNullable<z.ZodObject<{
        ai_surface_detected: z.ZodDefault<z.ZodBoolean>;
        maturity_level: z.ZodEnum<["exemplary", "usable", "black_box", "broken"]>;
        summary_verdict: z.ZodString;
        glass_box_transparency: z.ZodDefault<z.ZodString>;
        guardrails_and_undo: z.ZodDefault<z.ZodString>;
        context_integration: z.ZodDefault<z.ZodString>;
        streaming_stability: z.ZodDefault<z.ZodString>;
        top_ai_ux_gaps: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        updated_at: z.ZodDefault<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        updated_at: string;
        summary_verdict: string;
        ai_surface_detected: boolean;
        maturity_level: "broken" | "exemplary" | "usable" | "black_box";
        glass_box_transparency: string;
        guardrails_and_undo: string;
        context_integration: string;
        streaming_stability: string;
        top_ai_ux_gaps: string[];
    }, {
        summary_verdict: string;
        maturity_level: "broken" | "exemplary" | "usable" | "black_box";
        updated_at?: string | undefined;
        ai_surface_detected?: boolean | undefined;
        glass_box_transparency?: string | undefined;
        guardrails_and_undo?: string | undefined;
        context_integration?: string | undefined;
        streaming_stability?: string | undefined;
        top_ai_ux_gaps?: string[] | undefined;
    }>>>;
    regression_guard: z.ZodDefault<z.ZodNullable<z.ZodObject<{
        previous_session_id: z.ZodString;
        previous_updated_at: z.ZodString;
        round_number: z.ZodDefault<z.ZodNumber>;
        status: z.ZodEnum<["regressed", "improved", "converged", "mixed"]>;
        convergence_verdict: z.ZodEnum<["stop_recommended", "fix_regressions_first", "continue_targeted_fixes"]>;
        convergence_note: z.ZodString;
        regressions_detected: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        fixed_since_previous: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        persisting_red_flags: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        metric_deltas: z.ZodDefault<z.ZodArray<z.ZodObject<{
            metric: z.ZodString;
            viewport: z.ZodDefault<z.ZodString>;
            previous: z.ZodNumber;
            current: z.ZodNumber;
            direction: z.ZodEnum<["improved", "regressed", "unchanged"]>;
        }, "strip", z.ZodTypeAny, {
            viewport: string;
            metric: string;
            previous: number;
            current: number;
            direction: "improved" | "regressed" | "unchanged";
        }, {
            metric: string;
            previous: number;
            current: number;
            direction: "improved" | "regressed" | "unchanged";
            viewport?: string | undefined;
        }>, "many">>;
        visual_deltas: z.ZodDefault<z.ZodArray<z.ZodObject<{
            viewport: z.ZodString;
            previous_image: z.ZodString;
            current_image: z.ZodString;
            diff_image: z.ZodDefault<z.ZodNullable<z.ZodString>>;
            changed_pct: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            diff_image: string | null;
            viewport: string;
            previous_image: string;
            current_image: string;
            changed_pct: number;
        }, {
            viewport: string;
            previous_image: string;
            current_image: string;
            changed_pct: number;
            diff_image?: string | null | undefined;
        }>, "many">>;
        previous_decisions_locked: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    }, "strip", z.ZodTypeAny, {
        status: "improved" | "regressed" | "converged" | "mixed";
        previous_session_id: string;
        previous_updated_at: string;
        round_number: number;
        convergence_verdict: "stop_recommended" | "fix_regressions_first" | "continue_targeted_fixes";
        convergence_note: string;
        regressions_detected: string[];
        fixed_since_previous: string[];
        persisting_red_flags: string[];
        metric_deltas: {
            viewport: string;
            metric: string;
            previous: number;
            current: number;
            direction: "improved" | "regressed" | "unchanged";
        }[];
        visual_deltas: {
            diff_image: string | null;
            viewport: string;
            previous_image: string;
            current_image: string;
            changed_pct: number;
        }[];
        previous_decisions_locked: string[];
    }, {
        status: "improved" | "regressed" | "converged" | "mixed";
        previous_session_id: string;
        previous_updated_at: string;
        convergence_verdict: "stop_recommended" | "fix_regressions_first" | "continue_targeted_fixes";
        convergence_note: string;
        round_number?: number | undefined;
        regressions_detected?: string[] | undefined;
        fixed_since_previous?: string[] | undefined;
        persisting_red_flags?: string[] | undefined;
        metric_deltas?: {
            metric: string;
            previous: number;
            current: number;
            direction: "improved" | "regressed" | "unchanged";
            viewport?: string | undefined;
        }[] | undefined;
        visual_deltas?: {
            viewport: string;
            previous_image: string;
            current_image: string;
            changed_pct: number;
            diff_image?: string | null | undefined;
        }[] | undefined;
        previous_decisions_locked?: string[] | undefined;
    }>>>;
}, "strip", z.ZodTypeAny, {
    created_at: string;
    updated_at: string;
    session_id: string;
    context: {
        summary: string;
        target: string;
        platform: "desktop" | "mobile" | "web" | "ai_native";
        surface_mode: "auto" | "persuade" | "operate" | "read" | "experience";
        target_user: string;
        calibration_mode: "explicit" | "inferred" | "uncalibrated";
        axes: {
            user_expertise: number;
            usage_frequency: number;
            action_risk: number;
            primary_intent: number;
            mobility_context: number;
        };
        reference_benchmarks: string[];
        assumptions: string[];
    };
    contract: {
        axes: Record<string, number>;
        reference_benchmarks: string[];
        source_path: string | null;
        tone_notes: string[];
        pet_peeves: string[];
        intentional_tradeoffs: {
            reason: string;
            id: string;
            rule: string;
            keywords: string[];
        }[];
        summary?: string | null | undefined;
        platform?: "desktop" | "mobile" | "web" | "ai_native" | null | undefined;
        surface_mode?: "auto" | "persuade" | "operate" | "read" | "experience" | null | undefined;
        target_user?: string | null | undefined;
    };
    steps: {
        diff_image: string | null;
        viewport: string | null;
        expected: string;
        step_id: string;
        timestamp: string;
        driver: "playwright" | "computer_use" | "manual";
        action: string;
        actual: string;
        expectation_gap: boolean;
        elapsed_ms: number | null;
        before_image: string | null;
        after_image: string | null;
        visual_diff_metrics: Record<string, unknown>;
        notes: string | null;
    }[];
    findings: {
        viewport: string;
        id: string;
        why: {
            user_impact: string;
            product_impact: string;
        };
        severity: "P0_BLOCKER" | "P1_FRICTION" | "P2_CRAFT" | "NITPICK";
        category: "ai_slop" | "aesthetic" | "copy_redundancy" | "flow_coherence" | "interaction_feedback" | "clarity" | "visual_craft" | "ai_native_ux" | "microcopy" | "cognitive_load" | "edge_case" | "responsive" | "accessibility";
        taste_principle: string;
        context_link: string;
        evidence: {
            screenshots: string[];
            repro_steps: string[];
            step_ids: string[];
            target_selector: string | null;
            probe_metrics: Record<string, unknown>;
            observed_quote: string | null;
        };
        what: string;
        recommendation: {
            quick_win: string;
            ideal_fix: string;
        };
        verification_hint: string;
        tradeoff_override_reason: string | null;
        created_at: string;
    }[];
    web_probes: Record<string, unknown>[];
    code_probes: Record<string, unknown>[];
    aesthetic_assessment: {
        surface_mode: "auto" | "persuade" | "operate" | "read" | "experience";
        signature_keep_list: string[];
        overall_verdict: string;
        typography_and_hierarchy: string;
        color_and_restraint: string;
        spacing_and_rhythm: string;
        strengths: string[];
        top_gaps: string[];
        recommended_moves: string[];
        updated_at: string;
    } | null;
    ai_slop_assessment: {
        updated_at: string;
        slop_level: "none" | "mild" | "moderate" | "heavy";
        swap_test_passed: boolean;
        swap_test_note: string;
        tells_detected: string[];
        direction_anchor: string;
        recommended_passes: string[];
        summary_advice: string;
    } | null;
    copy_assessment: {
        updated_at: string;
        bloat_level: "mild" | "lean" | "bloated" | "severe";
        summary_verdict: string;
        cut_candidates: {
            action: "trim" | "delete" | "merge";
            location: string;
            original: string;
            suggested: string;
            why_unnecessary: string;
        }[];
        preserved_critical_copy: string[];
    } | null;
    flow_assessment: {
        updated_at: string;
        summary_verdict: string;
        coherence_level: "coherent" | "broken" | "minor_gaps" | "fragmented";
        journeys_tested: {
            status: "coherent" | "friction" | "broken";
            journey: string;
            step_entry: string;
            expected_outcome: string;
            actual_outcome: string;
            break_type: "none" | "fake_control" | "state_drift" | "terminology_drift" | "dead_end" | "precondition_bug";
        }[];
        terminology_conflicts: string[];
        broken_controls_or_dead_ends: string[];
        persistence_and_navigation_note: string;
    } | null;
    ai_native_assessment: {
        updated_at: string;
        summary_verdict: string;
        ai_surface_detected: boolean;
        maturity_level: "broken" | "exemplary" | "usable" | "black_box";
        glass_box_transparency: string;
        guardrails_and_undo: string;
        context_integration: string;
        streaming_stability: string;
        top_ai_ux_gaps: string[];
    } | null;
    regression_guard: {
        status: "improved" | "regressed" | "converged" | "mixed";
        previous_session_id: string;
        previous_updated_at: string;
        round_number: number;
        convergence_verdict: "stop_recommended" | "fix_regressions_first" | "continue_targeted_fixes";
        convergence_note: string;
        regressions_detected: string[];
        fixed_since_previous: string[];
        persisting_red_flags: string[];
        metric_deltas: {
            viewport: string;
            metric: string;
            previous: number;
            current: number;
            direction: "improved" | "regressed" | "unchanged";
        }[];
        visual_deltas: {
            diff_image: string | null;
            viewport: string;
            previous_image: string;
            current_image: string;
            changed_pct: number;
        }[];
        previous_decisions_locked: string[];
    } | null;
}, {
    session_id: string;
    context: {
        target: string;
        summary?: string | undefined;
        platform?: "desktop" | "mobile" | "web" | "ai_native" | undefined;
        surface_mode?: "auto" | "persuade" | "operate" | "read" | "experience" | undefined;
        target_user?: string | undefined;
        calibration_mode?: "explicit" | "inferred" | "uncalibrated" | undefined;
        axes?: {
            user_expertise?: number | undefined;
            usage_frequency?: number | undefined;
            action_risk?: number | undefined;
            primary_intent?: number | undefined;
            mobility_context?: number | undefined;
        } | undefined;
        reference_benchmarks?: string[] | undefined;
        assumptions?: string[] | undefined;
    };
    created_at?: string | undefined;
    updated_at?: string | undefined;
    contract?: {
        summary?: string | null | undefined;
        platform?: "desktop" | "mobile" | "web" | "ai_native" | null | undefined;
        surface_mode?: "auto" | "persuade" | "operate" | "read" | "experience" | null | undefined;
        target_user?: string | null | undefined;
        axes?: Record<string, number> | undefined;
        reference_benchmarks?: string[] | undefined;
        source_path?: string | null | undefined;
        tone_notes?: string[] | undefined;
        pet_peeves?: string[] | undefined;
        intentional_tradeoffs?: {
            reason: string;
            id: string;
            rule: string;
            keywords?: string[] | undefined;
        }[] | undefined;
    } | undefined;
    steps?: {
        expected: string;
        step_id: string;
        action: string;
        actual: string;
        diff_image?: string | null | undefined;
        viewport?: string | null | undefined;
        timestamp?: string | undefined;
        driver?: "playwright" | "computer_use" | "manual" | undefined;
        expectation_gap?: boolean | undefined;
        elapsed_ms?: number | null | undefined;
        before_image?: string | null | undefined;
        after_image?: string | null | undefined;
        visual_diff_metrics?: Record<string, unknown> | undefined;
        notes?: string | null | undefined;
    }[] | undefined;
    findings?: {
        id: string;
        why: {
            user_impact: string;
            product_impact: string;
        };
        severity: "P0_BLOCKER" | "P1_FRICTION" | "P2_CRAFT" | "NITPICK";
        category: "ai_slop" | "aesthetic" | "copy_redundancy" | "flow_coherence" | "interaction_feedback" | "clarity" | "visual_craft" | "ai_native_ux" | "microcopy" | "cognitive_load" | "edge_case" | "responsive" | "accessibility";
        taste_principle: string;
        evidence: {
            screenshots?: string[] | undefined;
            repro_steps?: string[] | undefined;
            step_ids?: string[] | undefined;
            target_selector?: string | null | undefined;
            probe_metrics?: Record<string, unknown> | undefined;
            observed_quote?: string | null | undefined;
        };
        what: string;
        recommendation: {
            quick_win: string;
            ideal_fix: string;
        };
        verification_hint: string;
        viewport?: string | undefined;
        context_link?: string | undefined;
        tradeoff_override_reason?: string | null | undefined;
        created_at?: string | undefined;
    }[] | undefined;
    web_probes?: Record<string, unknown>[] | undefined;
    code_probes?: Record<string, unknown>[] | undefined;
    aesthetic_assessment?: {
        overall_verdict: string;
        top_gaps: string[];
        surface_mode?: "auto" | "persuade" | "operate" | "read" | "experience" | undefined;
        signature_keep_list?: string[] | undefined;
        typography_and_hierarchy?: string | undefined;
        color_and_restraint?: string | undefined;
        spacing_and_rhythm?: string | undefined;
        strengths?: string[] | undefined;
        recommended_moves?: string[] | undefined;
        updated_at?: string | undefined;
    } | null | undefined;
    ai_slop_assessment?: {
        slop_level: "none" | "mild" | "moderate" | "heavy";
        swap_test_passed: boolean;
        swap_test_note: string;
        summary_advice: string;
        updated_at?: string | undefined;
        tells_detected?: string[] | undefined;
        direction_anchor?: string | undefined;
        recommended_passes?: string[] | undefined;
    } | null | undefined;
    copy_assessment?: {
        bloat_level: "mild" | "lean" | "bloated" | "severe";
        summary_verdict: string;
        updated_at?: string | undefined;
        cut_candidates?: {
            action: "trim" | "delete" | "merge";
            location: string;
            original: string;
            why_unnecessary: string;
            suggested?: string | undefined;
        }[] | undefined;
        preserved_critical_copy?: string[] | undefined;
    } | null | undefined;
    flow_assessment?: {
        summary_verdict: string;
        coherence_level: "coherent" | "broken" | "minor_gaps" | "fragmented";
        updated_at?: string | undefined;
        journeys_tested?: {
            status: "coherent" | "friction" | "broken";
            journey: string;
            step_entry: string;
            expected_outcome: string;
            actual_outcome: string;
            break_type?: "none" | "fake_control" | "state_drift" | "terminology_drift" | "dead_end" | "precondition_bug" | undefined;
        }[] | undefined;
        terminology_conflicts?: string[] | undefined;
        broken_controls_or_dead_ends?: string[] | undefined;
        persistence_and_navigation_note?: string | undefined;
    } | null | undefined;
    ai_native_assessment?: {
        summary_verdict: string;
        maturity_level: "broken" | "exemplary" | "usable" | "black_box";
        updated_at?: string | undefined;
        ai_surface_detected?: boolean | undefined;
        glass_box_transparency?: string | undefined;
        guardrails_and_undo?: string | undefined;
        context_integration?: string | undefined;
        streaming_stability?: string | undefined;
        top_ai_ux_gaps?: string[] | undefined;
    } | null | undefined;
    regression_guard?: {
        status: "improved" | "regressed" | "converged" | "mixed";
        previous_session_id: string;
        previous_updated_at: string;
        convergence_verdict: "stop_recommended" | "fix_regressions_first" | "continue_targeted_fixes";
        convergence_note: string;
        round_number?: number | undefined;
        regressions_detected?: string[] | undefined;
        fixed_since_previous?: string[] | undefined;
        persisting_red_flags?: string[] | undefined;
        metric_deltas?: {
            metric: string;
            previous: number;
            current: number;
            direction: "improved" | "regressed" | "unchanged";
            viewport?: string | undefined;
        }[] | undefined;
        visual_deltas?: {
            viewport: string;
            previous_image: string;
            current_image: string;
            changed_pct: number;
            diff_image?: string | null | undefined;
        }[] | undefined;
        previous_decisions_locked?: string[] | undefined;
    } | null | undefined;
}>;
export type AuditSession = z.infer<typeof AuditSessionSchema>;
