/** Core Zod schemas and TypeScript types for ux-critic. */
import { z } from "zod";
export declare const PlatformTypeSchema: z.ZodEnum<["web", "desktop", "mobile", "ai_native"]>;
export type PlatformType = z.infer<typeof PlatformTypeSchema>;
export declare const SeveritySchema: z.ZodEnum<["P0_BLOCKER", "P1_FRICTION", "P2_CRAFT", "NITPICK"]>;
export type Severity = z.infer<typeof SeveritySchema>;
export declare const CategorySchema: z.ZodEnum<["clarity", "visual_craft", "interaction_feedback", "microcopy", "cognitive_load", "edge_case", "responsive", "accessibility"]>;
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
    target: string;
    platform: "web" | "desktop" | "mobile" | "ai_native";
    summary: string;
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
    platform?: "web" | "desktop" | "mobile" | "ai_native" | undefined;
    summary?: string | undefined;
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
    id: string;
    rule: string;
    reason: string;
    keywords: string[];
}, {
    id: string;
    rule: string;
    reason: string;
    keywords?: string[] | undefined;
}>;
export type IntentionalTradeoff = z.infer<typeof IntentionalTradeoffSchema>;
export declare const ProjectTasteContractSchema: z.ZodObject<{
    source_path: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    summary: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    target_user: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    platform: z.ZodOptional<z.ZodNullable<z.ZodEnum<["web", "desktop", "mobile", "ai_native"]>>>;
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
        id: string;
        rule: string;
        reason: string;
        keywords: string[];
    }, {
        id: string;
        rule: string;
        reason: string;
        keywords?: string[] | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    axes: Record<string, number>;
    reference_benchmarks: string[];
    source_path: string | null;
    tone_notes: string[];
    pet_peeves: string[];
    intentional_tradeoffs: {
        id: string;
        rule: string;
        reason: string;
        keywords: string[];
    }[];
    platform?: "web" | "desktop" | "mobile" | "ai_native" | null | undefined;
    summary?: string | null | undefined;
    target_user?: string | null | undefined;
}, {
    platform?: "web" | "desktop" | "mobile" | "ai_native" | null | undefined;
    summary?: string | null | undefined;
    target_user?: string | null | undefined;
    axes?: Record<string, number> | undefined;
    reference_benchmarks?: string[] | undefined;
    source_path?: string | null | undefined;
    tone_notes?: string[] | undefined;
    pet_peeves?: string[] | undefined;
    intentional_tradeoffs?: {
        id: string;
        rule: string;
        reason: string;
        keywords?: string[] | undefined;
    }[] | undefined;
}>;
export type ProjectTasteContract = z.infer<typeof ProjectTasteContractSchema>;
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
    expected: string;
    step_id: string;
    timestamp: string;
    driver: "playwright" | "computer_use" | "manual";
    action: string;
    actual: string;
    expectation_gap: boolean;
    viewport: string | null;
    elapsed_ms: number | null;
    before_image: string | null;
    after_image: string | null;
    diff_image: string | null;
    visual_diff_metrics: Record<string, unknown>;
    notes: string | null;
}, {
    expected: string;
    step_id: string;
    action: string;
    actual: string;
    timestamp?: string | undefined;
    driver?: "playwright" | "computer_use" | "manual" | undefined;
    expectation_gap?: boolean | undefined;
    viewport?: string | null | undefined;
    elapsed_ms?: number | null | undefined;
    before_image?: string | null | undefined;
    after_image?: string | null | undefined;
    diff_image?: string | null | undefined;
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
    repro_steps: string[];
    screenshots: string[];
    step_ids: string[];
    target_selector: string | null;
    probe_metrics: Record<string, unknown>;
    observed_quote: string | null;
}, {
    repro_steps?: string[] | undefined;
    screenshots?: string[] | undefined;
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
    category: z.ZodEnum<["clarity", "visual_craft", "interaction_feedback", "microcopy", "cognitive_load", "edge_case", "responsive", "accessibility"]>;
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
        repro_steps: string[];
        screenshots: string[];
        step_ids: string[];
        target_selector: string | null;
        probe_metrics: Record<string, unknown>;
        observed_quote: string | null;
    }, {
        repro_steps?: string[] | undefined;
        screenshots?: string[] | undefined;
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
    id: string;
    viewport: string;
    severity: "P0_BLOCKER" | "P1_FRICTION" | "P2_CRAFT" | "NITPICK";
    category: "clarity" | "visual_craft" | "interaction_feedback" | "microcopy" | "cognitive_load" | "edge_case" | "responsive" | "accessibility";
    taste_principle: string;
    context_link: string;
    evidence: {
        repro_steps: string[];
        screenshots: string[];
        step_ids: string[];
        target_selector: string | null;
        probe_metrics: Record<string, unknown>;
        observed_quote: string | null;
    };
    what: string;
    why: {
        user_impact: string;
        product_impact: string;
    };
    recommendation: {
        quick_win: string;
        ideal_fix: string;
    };
    verification_hint: string;
    tradeoff_override_reason: string | null;
    created_at: string;
}, {
    id: string;
    severity: "P0_BLOCKER" | "P1_FRICTION" | "P2_CRAFT" | "NITPICK";
    category: "clarity" | "visual_craft" | "interaction_feedback" | "microcopy" | "cognitive_load" | "edge_case" | "responsive" | "accessibility";
    taste_principle: string;
    evidence: {
        repro_steps?: string[] | undefined;
        screenshots?: string[] | undefined;
        step_ids?: string[] | undefined;
        target_selector?: string | null | undefined;
        probe_metrics?: Record<string, unknown> | undefined;
        observed_quote?: string | null | undefined;
    };
    what: string;
    why: {
        user_impact: string;
        product_impact: string;
    };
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
export declare const AuditSessionSchema: z.ZodObject<{
    session_id: z.ZodString;
    created_at: z.ZodDefault<z.ZodString>;
    updated_at: z.ZodDefault<z.ZodString>;
    context: z.ZodObject<{
        target: z.ZodString;
        platform: z.ZodDefault<z.ZodEnum<["web", "desktop", "mobile", "ai_native"]>>;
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
        target: string;
        platform: "web" | "desktop" | "mobile" | "ai_native";
        summary: string;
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
        platform?: "web" | "desktop" | "mobile" | "ai_native" | undefined;
        summary?: string | undefined;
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
            id: string;
            rule: string;
            reason: string;
            keywords: string[];
        }, {
            id: string;
            rule: string;
            reason: string;
            keywords?: string[] | undefined;
        }>, "many">>;
    }, "strip", z.ZodTypeAny, {
        axes: Record<string, number>;
        reference_benchmarks: string[];
        source_path: string | null;
        tone_notes: string[];
        pet_peeves: string[];
        intentional_tradeoffs: {
            id: string;
            rule: string;
            reason: string;
            keywords: string[];
        }[];
        platform?: "web" | "desktop" | "mobile" | "ai_native" | null | undefined;
        summary?: string | null | undefined;
        target_user?: string | null | undefined;
    }, {
        platform?: "web" | "desktop" | "mobile" | "ai_native" | null | undefined;
        summary?: string | null | undefined;
        target_user?: string | null | undefined;
        axes?: Record<string, number> | undefined;
        reference_benchmarks?: string[] | undefined;
        source_path?: string | null | undefined;
        tone_notes?: string[] | undefined;
        pet_peeves?: string[] | undefined;
        intentional_tradeoffs?: {
            id: string;
            rule: string;
            reason: string;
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
        expected: string;
        step_id: string;
        timestamp: string;
        driver: "playwright" | "computer_use" | "manual";
        action: string;
        actual: string;
        expectation_gap: boolean;
        viewport: string | null;
        elapsed_ms: number | null;
        before_image: string | null;
        after_image: string | null;
        diff_image: string | null;
        visual_diff_metrics: Record<string, unknown>;
        notes: string | null;
    }, {
        expected: string;
        step_id: string;
        action: string;
        actual: string;
        timestamp?: string | undefined;
        driver?: "playwright" | "computer_use" | "manual" | undefined;
        expectation_gap?: boolean | undefined;
        viewport?: string | null | undefined;
        elapsed_ms?: number | null | undefined;
        before_image?: string | null | undefined;
        after_image?: string | null | undefined;
        diff_image?: string | null | undefined;
        visual_diff_metrics?: Record<string, unknown> | undefined;
        notes?: string | null | undefined;
    }>, "many">>;
    findings: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        severity: z.ZodEnum<["P0_BLOCKER", "P1_FRICTION", "P2_CRAFT", "NITPICK"]>;
        category: z.ZodEnum<["clarity", "visual_craft", "interaction_feedback", "microcopy", "cognitive_load", "edge_case", "responsive", "accessibility"]>;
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
            repro_steps: string[];
            screenshots: string[];
            step_ids: string[];
            target_selector: string | null;
            probe_metrics: Record<string, unknown>;
            observed_quote: string | null;
        }, {
            repro_steps?: string[] | undefined;
            screenshots?: string[] | undefined;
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
        id: string;
        viewport: string;
        severity: "P0_BLOCKER" | "P1_FRICTION" | "P2_CRAFT" | "NITPICK";
        category: "clarity" | "visual_craft" | "interaction_feedback" | "microcopy" | "cognitive_load" | "edge_case" | "responsive" | "accessibility";
        taste_principle: string;
        context_link: string;
        evidence: {
            repro_steps: string[];
            screenshots: string[];
            step_ids: string[];
            target_selector: string | null;
            probe_metrics: Record<string, unknown>;
            observed_quote: string | null;
        };
        what: string;
        why: {
            user_impact: string;
            product_impact: string;
        };
        recommendation: {
            quick_win: string;
            ideal_fix: string;
        };
        verification_hint: string;
        tradeoff_override_reason: string | null;
        created_at: string;
    }, {
        id: string;
        severity: "P0_BLOCKER" | "P1_FRICTION" | "P2_CRAFT" | "NITPICK";
        category: "clarity" | "visual_craft" | "interaction_feedback" | "microcopy" | "cognitive_load" | "edge_case" | "responsive" | "accessibility";
        taste_principle: string;
        evidence: {
            repro_steps?: string[] | undefined;
            screenshots?: string[] | undefined;
            step_ids?: string[] | undefined;
            target_selector?: string | null | undefined;
            probe_metrics?: Record<string, unknown> | undefined;
            observed_quote?: string | null | undefined;
        };
        what: string;
        why: {
            user_impact: string;
            product_impact: string;
        };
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
}, "strip", z.ZodTypeAny, {
    created_at: string;
    session_id: string;
    updated_at: string;
    context: {
        target: string;
        platform: "web" | "desktop" | "mobile" | "ai_native";
        summary: string;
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
            id: string;
            rule: string;
            reason: string;
            keywords: string[];
        }[];
        platform?: "web" | "desktop" | "mobile" | "ai_native" | null | undefined;
        summary?: string | null | undefined;
        target_user?: string | null | undefined;
    };
    steps: {
        expected: string;
        step_id: string;
        timestamp: string;
        driver: "playwright" | "computer_use" | "manual";
        action: string;
        actual: string;
        expectation_gap: boolean;
        viewport: string | null;
        elapsed_ms: number | null;
        before_image: string | null;
        after_image: string | null;
        diff_image: string | null;
        visual_diff_metrics: Record<string, unknown>;
        notes: string | null;
    }[];
    findings: {
        id: string;
        viewport: string;
        severity: "P0_BLOCKER" | "P1_FRICTION" | "P2_CRAFT" | "NITPICK";
        category: "clarity" | "visual_craft" | "interaction_feedback" | "microcopy" | "cognitive_load" | "edge_case" | "responsive" | "accessibility";
        taste_principle: string;
        context_link: string;
        evidence: {
            repro_steps: string[];
            screenshots: string[];
            step_ids: string[];
            target_selector: string | null;
            probe_metrics: Record<string, unknown>;
            observed_quote: string | null;
        };
        what: string;
        why: {
            user_impact: string;
            product_impact: string;
        };
        recommendation: {
            quick_win: string;
            ideal_fix: string;
        };
        verification_hint: string;
        tradeoff_override_reason: string | null;
        created_at: string;
    }[];
    web_probes: Record<string, unknown>[];
}, {
    session_id: string;
    context: {
        target: string;
        platform?: "web" | "desktop" | "mobile" | "ai_native" | undefined;
        summary?: string | undefined;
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
        platform?: "web" | "desktop" | "mobile" | "ai_native" | null | undefined;
        summary?: string | null | undefined;
        target_user?: string | null | undefined;
        axes?: Record<string, number> | undefined;
        reference_benchmarks?: string[] | undefined;
        source_path?: string | null | undefined;
        tone_notes?: string[] | undefined;
        pet_peeves?: string[] | undefined;
        intentional_tradeoffs?: {
            id: string;
            rule: string;
            reason: string;
            keywords?: string[] | undefined;
        }[] | undefined;
    } | undefined;
    steps?: {
        expected: string;
        step_id: string;
        action: string;
        actual: string;
        timestamp?: string | undefined;
        driver?: "playwright" | "computer_use" | "manual" | undefined;
        expectation_gap?: boolean | undefined;
        viewport?: string | null | undefined;
        elapsed_ms?: number | null | undefined;
        before_image?: string | null | undefined;
        after_image?: string | null | undefined;
        diff_image?: string | null | undefined;
        visual_diff_metrics?: Record<string, unknown> | undefined;
        notes?: string | null | undefined;
    }[] | undefined;
    findings?: {
        id: string;
        severity: "P0_BLOCKER" | "P1_FRICTION" | "P2_CRAFT" | "NITPICK";
        category: "clarity" | "visual_craft" | "interaction_feedback" | "microcopy" | "cognitive_load" | "edge_case" | "responsive" | "accessibility";
        taste_principle: string;
        evidence: {
            repro_steps?: string[] | undefined;
            screenshots?: string[] | undefined;
            step_ids?: string[] | undefined;
            target_selector?: string | null | undefined;
            probe_metrics?: Record<string, unknown> | undefined;
            observed_quote?: string | null | undefined;
        };
        what: string;
        why: {
            user_impact: string;
            product_impact: string;
        };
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
}>;
export type AuditSession = z.infer<typeof AuditSessionSchema>;
