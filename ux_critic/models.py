"""Core data models for ux-critic."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, Field


class PlatformType(str, Enum):
    WEB = "web"
    DESKTOP = "desktop"
    MOBILE = "mobile"
    AI_NATIVE = "ai_native"


class Severity(str, Enum):
    P0_BLOCKER = "P0_BLOCKER"
    P1_FRICTION = "P1_FRICTION"
    P2_CRAFT = "P2_CRAFT"
    NITPICK = "NITPICK"


class Category(str, Enum):
    CLARITY = "clarity"
    VISUAL_CRAFT = "visual_craft"
    INTERACTION_FEEDBACK = "interaction_feedback"
    MICROCOPY = "microcopy"
    COGNITIVE_LOAD = "cognitive_load"
    EDGE_CASE = "edge_case"
    RESPONSIVE = "responsive"
    ACCESSIBILITY = "accessibility"


class ContextAxes(BaseModel):
    """5 orthogonal product context axes (1..5) that calibrate taste dynamically."""

    user_expertise: int = Field(
        default=2,
        ge=1,
        le=5,
        description="1=first-time novice visitor, 5=daily domain expert / power user",
    )
    usage_frequency: int = Field(
        default=3,
        ge=1,
        le=5,
        description="1=rare/one-off workflow (tax, booking), 5=daily high-frequency tool",
    )
    action_risk: int = Field(
        default=2,
        ge=1,
        le=5,
        description="1=low-stakes reversible action, 5=irreversible high-stakes (money, prod data)",
    )
    primary_intent: int = Field(
        default=2,
        ge=1,
        le=5,
        description="1=pure utility/efficiency/clarity, 5=brand emotion/storytelling/conversion",
    )
    mobility_context: int = Field(
        default=3,
        ge=1,
        le=5,
        description="1=focused desktop workstation, 5=mobile on-the-go / one-handed / spotty network",
    )


class ProductContext(BaseModel):
    """Stage 0 product context contract used to calibrate critique standards."""

    target: str
    platform: PlatformType = PlatformType.WEB
    summary: str = ""
    target_user: str = ""
    calibration_mode: Literal["explicit", "inferred", "uncalibrated"] = "uncalibrated"
    axes: ContextAxes = Field(default_factory=ContextAxes)
    reference_benchmarks: list[str] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)


class IntentionalTradeoff(BaseModel):
    """A deliberate product decision that the critic should respect, not blindly flag."""

    id: str
    rule: str
    reason: str
    keywords: list[str] = Field(default_factory=list)


class ProjectTasteContract(BaseModel):
    """Layer 3 optional project-specific taste overrides (.ux-critic.toml/.json)."""

    source_path: str | None = None
    summary: str | None = None
    target_user: str | None = None
    platform: PlatformType | None = None
    axes: dict[str, int] = Field(default_factory=dict)
    reference_benchmarks: list[str] = Field(default_factory=list)
    tone_notes: list[str] = Field(default_factory=list)
    pet_peeves: list[str] = Field(default_factory=list)
    intentional_tradeoffs: list[IntentionalTradeoff] = Field(default_factory=list)


class StepRecord(BaseModel):
    """One observed interaction step from Playwright or Computer Use."""

    step_id: str
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    driver: Literal["playwright", "computer_use", "manual"] = "computer_use"
    action: str
    expected: str
    actual: str
    expectation_gap: bool = False
    viewport: str | None = None
    elapsed_ms: int | None = None
    before_image: str | None = None
    after_image: str | None = None
    diff_image: str | None = None
    visual_diff_metrics: dict[str, Any] = Field(default_factory=dict)
    notes: str | None = None


class Evidence(BaseModel):
    """Concrete, verifiable proof backing a finding."""

    repro_steps: list[str] = Field(default_factory=list)
    screenshots: list[str] = Field(default_factory=list)
    step_ids: list[str] = Field(default_factory=list)
    target_selector: str | None = None
    probe_metrics: dict[str, Any] = Field(default_factory=dict)
    observed_quote: str | None = None


class DualWhy(BaseModel):
    """Two-layer explanation of WHY the issue hurts experience."""

    user_impact: str = Field(
        description="Psychological/behavioral impact: what the user expects, feels, or misinterprets."
    )
    product_impact: str = Field(
        description="Product/business consequence: drop-off, errors, distrust, cheapness, fatigue."
    )


class Recommendation(BaseModel):
    """Actionable fix split into immediate low-cost fix and ideal high-craft solution."""

    quick_win: str
    ideal_fix: str


class Finding(BaseModel):
    """A single high-taste, evidence-backed UX critique item."""

    id: str
    severity: Severity
    category: Category
    taste_principle: str
    viewport: str = "all"
    context_link: str = Field(
        default="",
        description="How this issue specifically clashes with the product's 5-axis context or universal hygiene.",
    )
    evidence: Evidence
    what: str
    why: DualWhy
    recommendation: Recommendation
    verification_hint: str
    tradeoff_override_reason: str | None = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class AuditSession(BaseModel):
    """Persistent evidence ledger and audit state for one inspection run."""

    session_id: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    context: ProductContext
    contract: ProjectTasteContract = Field(default_factory=ProjectTasteContract)
    steps: list[StepRecord] = Field(default_factory=list)
    findings: list[Finding] = Field(default_factory=list)
    web_probes: list[dict[str, Any]] = Field(default_factory=list)
