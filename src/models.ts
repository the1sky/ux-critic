/** Core Zod schemas and TypeScript types for ux-critic. */

import { z } from "zod";

export const PlatformTypeSchema = z.enum(["web", "desktop", "mobile", "ai_native"]);
export type PlatformType = z.infer<typeof PlatformTypeSchema>;

export const SurfaceModeSchema = z.enum(["auto", "persuade", "operate", "read", "experience"]);
export type SurfaceMode = z.infer<typeof SurfaceModeSchema>;

export const SeveritySchema = z.enum(["P0_BLOCKER", "P1_FRICTION", "P2_CRAFT", "NITPICK"]);
export type Severity = z.infer<typeof SeveritySchema>;

export const CategorySchema = z.enum([
  "clarity",
  "visual_craft",
  "aesthetic",
  "ai_slop",
  "copy_redundancy",
  "flow_coherence",
  "ai_native_ux",
  "interaction_feedback",
  "microcopy",
  "cognitive_load",
  "edge_case",
  "responsive",
  "accessibility",
]);
export type Category = z.infer<typeof CategorySchema>;

export const ContextAxesSchema = z.object({
  user_expertise: z.number().int().min(1).max(5).default(2),
  usage_frequency: z.number().int().min(1).max(5).default(3),
  action_risk: z.number().int().min(1).max(5).default(2),
  primary_intent: z.number().int().min(1).max(5).default(2),
  mobility_context: z.number().int().min(1).max(5).default(3),
});
export type ContextAxes = z.infer<typeof ContextAxesSchema>;

export const ProductContextSchema = z.object({
  target: z.string().min(1),
  platform: PlatformTypeSchema.default("web"),
  surface_mode: SurfaceModeSchema.default("auto"),
  summary: z.string().default(""),
  target_user: z.string().default(""),
  calibration_mode: z.enum(["explicit", "inferred", "uncalibrated"]).default("uncalibrated"),
  axes: ContextAxesSchema.default({}),
  reference_benchmarks: z.array(z.string()).default([]),
  assumptions: z.array(z.string()).default([]),
});
export type ProductContext = z.infer<typeof ProductContextSchema>;

export const IntentionalTradeoffSchema = z.object({
  id: z.string().min(1),
  rule: z.string().min(1),
  reason: z.string().min(1),
  keywords: z.array(z.string()).default([]),
});
export type IntentionalTradeoff = z.infer<typeof IntentionalTradeoffSchema>;

export const ProjectTasteContractSchema = z.object({
  source_path: z.string().nullable().default(null),
  summary: z.string().nullable().optional(),
  target_user: z.string().nullable().optional(),
  platform: PlatformTypeSchema.nullable().optional(),
  surface_mode: SurfaceModeSchema.nullable().optional(),
  axes: z.record(z.string(), z.number().int().min(1).max(5)).default({}),
  reference_benchmarks: z.array(z.string()).default([]),
  tone_notes: z.array(z.string()).default([]),
  pet_peeves: z.array(z.string()).default([]),
  intentional_tradeoffs: z.array(IntentionalTradeoffSchema).default([]),
});
export type ProjectTasteContract = z.infer<typeof ProjectTasteContractSchema>;

export const TasteExemplarSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(2),
  rejected: z.string().min(2),
  preferred: z.string().min(2),
  why: z.string().min(4),
  tags: z.array(z.string()).default([]),
  recorded_at: z.string().default(() => new Date().toISOString()),
});
export type TasteExemplar = z.infer<typeof TasteExemplarSchema>;

export const PersonalTasteProfileSchema = z.object({
  source_path: z.string().nullable().default(null),
  favorite_benchmarks: z.array(z.string()).default([]),
  aesthetic_stances: z
    .object({
      depth_preference: z.string().default(""),
      density_preference: z.string().default(""),
      motion_preference: z.string().default(""),
      theme_preference: z.string().default(""),
      creative_preference: z.string().default(""),
    })
    .default({}),
  pet_peeves: z.array(z.string()).default([]),
  exemplars: z.array(TasteExemplarSchema).default([]),
});
export type PersonalTasteProfile = z.infer<typeof PersonalTasteProfileSchema>;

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
export type StepRecord = z.infer<typeof StepRecordSchema>;

export const EvidenceSchema = z.object({
  repro_steps: z.array(z.string()).default([]),
  screenshots: z.array(z.string()).default([]),
  step_ids: z.array(z.string()).default([]),
  target_selector: z.string().nullable().default(null),
  probe_metrics: z.record(z.string(), z.unknown()).default({}),
  observed_quote: z.string().nullable().default(null),
});
export type Evidence = z.infer<typeof EvidenceSchema>;

export const DualWhySchema = z.object({
  user_impact: z.string(),
  product_impact: z.string(),
});
export type DualWhy = z.infer<typeof DualWhySchema>;

export const RecommendationSchema = z.object({
  quick_win: z.string(),
  ideal_fix: z.string(),
});
export type Recommendation = z.infer<typeof RecommendationSchema>;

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
export type Finding = z.infer<typeof FindingSchema>;

export const AestheticAssessmentSchema = z.object({
  surface_mode: SurfaceModeSchema.default("auto"),
  signature_keep_list: z
    .array(z.string())
    .default([])
    .describe("Distinctive creative/signature design choices that MUST be preserved and never flattened into generic templates."),
  overall_verdict: z.string().min(10),
  typography_and_hierarchy: z.string().default(""),
  color_and_restraint: z.string().default(""),
  spacing_and_rhythm: z.string().default(""),
  strengths: z.array(z.string()).default([]),
  top_gaps: z.array(z.string()).min(1),
  recommended_moves: z
    .array(z.string())
    .default([])
    .describe("Impeccable-style concrete design moves, e.g. distill, quieter, bolder, polish, clarify, delight."),
  updated_at: z.string().default(() => new Date().toISOString()),
});
export type AestheticAssessment = z.infer<typeof AestheticAssessmentSchema>;

export const AiSlopAssessmentSchema = z.object({
  slop_level: z.enum(["none", "mild", "moderate", "heavy"]),
  swap_test_passed: z.boolean(),
  swap_test_note: z.string().min(10),
  tells_detected: z.array(z.string()).default([]),
  direction_anchor: z
    .string()
    .default("")
    .describe("Concise product character direction replacing generic template defaults."),
  recommended_passes: z
    .array(z.string())
    .default(["spacing", "color", "icons", "copy", "type", "layout"]),
  summary_advice: z.string().min(10),
  updated_at: z.string().default(() => new Date().toISOString()),
});
export type AiSlopAssessment = z.infer<typeof AiSlopAssessmentSchema>;

export const CopyCutCandidateSchema = z.object({
  location: z.string().min(2),
  original: z.string().min(2),
  action: z.enum(["delete", "trim", "merge"]),
  suggested: z.string().default(""),
  why_unnecessary: z.string().min(6),
});
export type CopyCutCandidate = z.infer<typeof CopyCutCandidateSchema>;

export const CopyAuditAssessmentSchema = z.object({
  bloat_level: z.enum(["lean", "mild", "bloated", "severe"]),
  summary_verdict: z.string().min(10),
  cut_candidates: z.array(CopyCutCandidateSchema).default([]),
  preserved_critical_copy: z
    .array(z.string())
    .default([])
    .describe("Critical labels, risk warnings, or format constraints intentionally kept intact."),
  updated_at: z.string().default(() => new Date().toISOString()),
});
export type CopyAuditAssessment = z.infer<typeof CopyAuditAssessmentSchema>;

export const FlowJourneyCheckSchema = z.object({
  journey: z.string().min(2),
  step_entry: z.string().min(2),
  expected_outcome: z.string().min(2),
  actual_outcome: z.string().min(2),
  status: z.enum(["coherent", "friction", "broken"]),
  break_type: z
    .enum([
      "none",
      "fake_control",
      "state_drift",
      "terminology_drift",
      "dead_end",
      "precondition_bug",
    ])
    .default("none"),
});
export type FlowJourneyCheck = z.infer<typeof FlowJourneyCheckSchema>;

export const FlowCoherenceAssessmentSchema = z.object({
  coherence_level: z.enum(["coherent", "minor_gaps", "fragmented", "broken"]),
  summary_verdict: z.string().min(10),
  journeys_tested: z.array(FlowJourneyCheckSchema).default([]),
  terminology_conflicts: z.array(z.string()).default([]),
  broken_controls_or_dead_ends: z.array(z.string()).default([]),
  persistence_and_navigation_note: z.string().default(""),
  updated_at: z.string().default(() => new Date().toISOString()),
});
export type FlowCoherenceAssessment = z.infer<typeof FlowCoherenceAssessmentSchema>;

export const AiNativeUxAssessmentSchema = z.object({
  ai_surface_detected: z.boolean().default(true),
  maturity_level: z.enum(["exemplary", "usable", "black_box", "broken"]),
  summary_verdict: z.string().min(10),
  glass_box_transparency: z.string().default(""),
  guardrails_and_undo: z.string().default(""),
  context_integration: z.string().default(""),
  streaming_stability: z.string().default(""),
  top_ai_ux_gaps: z.array(z.string()).default([]),
  updated_at: z.string().default(() => new Date().toISOString()),
});
export type AiNativeUxAssessment = z.infer<typeof AiNativeUxAssessmentSchema>;

export const RegressionVisualDeltaSchema = z.object({
  viewport: z.string(),
  previous_image: z.string(),
  current_image: z.string(),
  diff_image: z.string().nullable().default(null),
  changed_pct: z.number(),
});
export type RegressionVisualDelta = z.infer<typeof RegressionVisualDeltaSchema>;

export const RegressionMetricDeltaSchema = z.object({
  metric: z.string(),
  viewport: z.string().default("all"),
  previous: z.number(),
  current: z.number(),
  direction: z.enum(["improved", "regressed", "unchanged"]),
});
export type RegressionMetricDelta = z.infer<typeof RegressionMetricDeltaSchema>;

export const RegressionGuardSummarySchema = z.object({
  previous_session_id: z.string(),
  previous_updated_at: z.string(),
  round_number: z.number().int().min(2).default(2),
  status: z.enum(["regressed", "improved", "converged", "mixed"]),
  convergence_verdict: z.enum(["stop_recommended", "fix_regressions_first", "continue_targeted_fixes"]),
  convergence_note: z.string(),
  regressions_detected: z.array(z.string()).default([]),
  fixed_since_previous: z.array(z.string()).default([]),
  persisting_red_flags: z.array(z.string()).default([]),
  metric_deltas: z.array(RegressionMetricDeltaSchema).default([]),
  visual_deltas: z.array(RegressionVisualDeltaSchema).default([]),
  previous_decisions_locked: z
    .array(z.string())
    .default([])
    .describe("Summary of signature keep-lists, tradeoffs, and prior findings to prevent ping-pong oscillation."),
});
export type RegressionGuardSummary = z.infer<typeof RegressionGuardSummarySchema>;

export const AuditSessionSchema = z.object({
  session_id: z.string(),
  created_at: z.string().default(() => new Date().toISOString()),
  updated_at: z.string().default(() => new Date().toISOString()),
  context: ProductContextSchema,
  contract: ProjectTasteContractSchema.default({}),
  steps: z.array(StepRecordSchema).default([]),
  findings: z.array(FindingSchema).default([]),
  web_probes: z.array(z.record(z.string(), z.unknown())).default([]),
  code_probes: z.array(z.record(z.string(), z.unknown())).default([]),
  aesthetic_assessment: AestheticAssessmentSchema.nullable().default(null),
  ai_slop_assessment: AiSlopAssessmentSchema.nullable().default(null),
  copy_assessment: CopyAuditAssessmentSchema.nullable().default(null),
  flow_assessment: FlowCoherenceAssessmentSchema.nullable().default(null),
  ai_native_assessment: AiNativeUxAssessmentSchema.nullable().default(null),
  regression_guard: RegressionGuardSummarySchema.nullable().default(null),
});
export type AuditSession = z.infer<typeof AuditSessionSchema>;
