/** Core Zod schemas and TypeScript types for ux-critic. */
import { z } from "zod";
export const PlatformTypeSchema = z.enum(["web", "desktop", "mobile", "ai_native"]);
export const SeveritySchema = z.enum(["P0_BLOCKER", "P1_FRICTION", "P2_CRAFT", "NITPICK"]);
export const CategorySchema = z.enum([
    "clarity",
    "visual_craft",
    "interaction_feedback",
    "microcopy",
    "cognitive_load",
    "edge_case",
    "responsive",
    "accessibility",
]);
export const ContextAxesSchema = z.object({
    user_expertise: z.number().int().min(1).max(5).default(2),
    usage_frequency: z.number().int().min(1).max(5).default(3),
    action_risk: z.number().int().min(1).max(5).default(2),
    primary_intent: z.number().int().min(1).max(5).default(2),
    mobility_context: z.number().int().min(1).max(5).default(3),
});
export const ProductContextSchema = z.object({
    target: z.string().min(1),
    platform: PlatformTypeSchema.default("web"),
    summary: z.string().default(""),
    target_user: z.string().default(""),
    calibration_mode: z.enum(["explicit", "inferred", "uncalibrated"]).default("uncalibrated"),
    axes: ContextAxesSchema.default({}),
    reference_benchmarks: z.array(z.string()).default([]),
    assumptions: z.array(z.string()).default([]),
});
export const IntentionalTradeoffSchema = z.object({
    id: z.string().min(1),
    rule: z.string().min(1),
    reason: z.string().min(1),
    keywords: z.array(z.string()).default([]),
});
export const ProjectTasteContractSchema = z.object({
    source_path: z.string().nullable().default(null),
    summary: z.string().nullable().optional(),
    target_user: z.string().nullable().optional(),
    platform: PlatformTypeSchema.nullable().optional(),
    axes: z.record(z.string(), z.number().int().min(1).max(5)).default({}),
    reference_benchmarks: z.array(z.string()).default([]),
    tone_notes: z.array(z.string()).default([]),
    pet_peeves: z.array(z.string()).default([]),
    intentional_tradeoffs: z.array(IntentionalTradeoffSchema).default([]),
});
export const StepRecordSchema = z.object({
    step_id: z.string(),
    timestamp: z.string().default(() => new Date().toISOString()),
    driver: z.enum(["playwright", "computer_use", "manual"]).default("computer_use"),
    action: z.string(),
    expected: z.string(),
    actual: z.string(),
    expectation_gap: z.boolean().default(false),
    viewport: z.string().nullable().default(null),
    elapsed_ms: z.number().int().nullable().default(null),
    before_image: z.string().nullable().default(null),
    after_image: z.string().nullable().default(null),
    diff_image: z.string().nullable().default(null),
    visual_diff_metrics: z.record(z.string(), z.unknown()).default({}),
    notes: z.string().nullable().default(null),
});
export const EvidenceSchema = z.object({
    repro_steps: z.array(z.string()).default([]),
    screenshots: z.array(z.string()).default([]),
    step_ids: z.array(z.string()).default([]),
    target_selector: z.string().nullable().default(null),
    probe_metrics: z.record(z.string(), z.unknown()).default({}),
    observed_quote: z.string().nullable().default(null),
});
export const DualWhySchema = z.object({
    user_impact: z.string(),
    product_impact: z.string(),
});
export const RecommendationSchema = z.object({
    quick_win: z.string(),
    ideal_fix: z.string(),
});
export const FindingSchema = z.object({
    id: z.string(),
    severity: SeveritySchema,
    category: CategorySchema,
    taste_principle: z.string(),
    viewport: z.string().default("all"),
    context_link: z.string().default(""),
    evidence: EvidenceSchema,
    what: z.string(),
    why: DualWhySchema,
    recommendation: RecommendationSchema,
    verification_hint: z.string(),
    tradeoff_override_reason: z.string().nullable().default(null),
    created_at: z.string().default(() => new Date().toISOString()),
});
export const AuditSessionSchema = z.object({
    session_id: z.string(),
    created_at: z.string().default(() => new Date().toISOString()),
    updated_at: z.string().default(() => new Date().toISOString()),
    context: ProductContextSchema,
    contract: ProjectTasteContractSchema.default({}),
    steps: z.array(StepRecordSchema).default([]),
    findings: z.array(FindingSchema).default([]),
    web_probes: z.array(z.record(z.string(), z.unknown())).default([]),
});
