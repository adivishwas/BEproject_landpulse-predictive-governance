"""
SQLAlchemy ORM models and Pydantic v2 request/response schemas for LandPulse AI.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from database import Base


def utcnow() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


# =============================================================================
# SQLAlchemy ORM Models
# =============================================================================


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False, default="public", index=True)
    department: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    designation: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    phone: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    district: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_code: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    state: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    district: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    project_type: Mapped[str] = mapped_column(String(100), nullable=False)
    implementing_agency: Mapped[str] = mapped_column(String(200), nullable=False, default="NHAI / State PWD")
    status: Mapped[str] = mapped_column(String(64), nullable=False, default="SIA Stage", index=True)

    # RFCTLARR Land & Legal Parameters
    area_hectares: Mapped[float] = mapped_column(Float, nullable=False)
    acquired_hectares: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    affected_families: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    sia_completed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    sia_skipped: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    section_11_issued: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    consent_percentage: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    litigation_cases: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    pending_mutation_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    environmental_clearance_status: Mapped[str] = mapped_column(String(64), nullable=False, default="Pending")
    forest_land_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    rr_package_status: Mapped[str] = mapped_column(String(64), nullable=False, default="Draft")
    estimated_duration_months: Mapped[int] = mapped_column(Integer, nullable=False, default=24)
    elapsed_months: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    # Valuation & Anti-Corruption Fields
    circle_rate_per_hectare: Mapped[float] = mapped_column(Float, nullable=False)
    compensation_per_hectare: Mapped[float] = mapped_column(Float, nullable=False)
    disbursed_compensation_per_hectare: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    total_compensation_crores: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    disbursed_crores: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    deviation_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    corruption_flag: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    anomaly_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # 4 Ecological Fields
    wildlife_corridor_km: Mapped[float] = mapped_column(Float, nullable=False, default=10.0)
    agricultural_land_pct: Mapped[float] = mapped_column(Float, nullable=False, default=25.0)
    near_water_body: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    pollution_risk_level: Mapped[str] = mapped_column(String(32), nullable=False, default="Low")

    # Computed ML & Eco Outputs
    risk_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    delay_probability: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    predicted_delay_months: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    eco_sustainability_score: Mapped[float] = mapped_column(Float, nullable=False, default=100.0)
    eco_verdict: Mapped[str] = mapped_column(String(64), nullable=False, default="Sustainable")

    created_by: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )


class Grievance(Base):
    __tablename__ = "grievances"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tracking_code: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    project_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="SET NULL"), nullable=True, index=True
    )
    user_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    complainant_name: Mapped[str] = mapped_column(String(150), nullable=False)
    complainant_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    complainant_phone: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    priority: Mapped[str] = mapped_column(String(32), nullable=False, default="Medium")
    status: Mapped[str] = mapped_column(String(64), nullable=False, default="Submitted", index=True)
    assigned_officer_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    resolution_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class AuditLog(Base):
    """Append-only tamper-evident audit chain table using SHA-256 hash links."""

    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    timestamp: Mapped[str] = mapped_column(String(64), nullable=False)
    user_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    user_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    user_role: Mapped[str] = mapped_column(String(32), nullable=False)
    action: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    project_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    details: Mapped[str] = mapped_column(Text, nullable=False)
    prev_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    record_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)


class ModelMetadata(Base):
    __tablename__ = "model_metadata"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    model_name: Mapped[str] = mapped_column(String(120), nullable=False)
    version: Mapped[str] = mapped_column(String(32), nullable=False)
    algorithm: Mapped[str] = mapped_column(String(200), nullable=False)
    training_samples: Mapped[int] = mapped_column(Integer, nullable=False)
    features_count: Mapped[int] = mapped_column(Integer, nullable=False)
    feature_names_json: Mapped[str] = mapped_column(Text, nullable=False)
    accuracy: Mapped[float] = mapped_column(Float, nullable=False)
    f1_score: Mapped[float] = mapped_column(Float, nullable=False)
    roc_auc: Mapped[float] = mapped_column(Float, nullable=False)
    mae_months: Mapped[float] = mapped_column(Float, nullable=False)
    rmse_months: Mapped[float] = mapped_column(Float, nullable=False)
    r2_score: Mapped[float] = mapped_column(Float, nullable=False)
    dataset_source: Mapped[str] = mapped_column(String(255), nullable=False)
    trained_by: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


# =============================================================================
# Pydantic Schemas
# =============================================================================

RoleType = Literal["admin", "officer", "public"]
PollutionRiskType = Literal["Low", "Medium", "High"]


class LoginRequest(BaseModel):
    email: Optional[str] = None
    username: Optional[str] = None
    password: str = Field(..., min_length=1)


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    role: RoleType = "public"
    department: Optional[str] = None
    designation: Optional[str] = None
    phone: Optional[str] = None
    district: Optional[str] = None


class AdminUserCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    role: RoleType = "officer"
    department: Optional[str] = Field(default=None, max_length=160)
    designation: Optional[str] = Field(default=None, max_length=160)
    phone: Optional[str] = Field(default=None, max_length=32)
    district: Optional[str] = Field(default=None, max_length=80)


class AdminPasswordResetRequest(BaseModel):
    new_password: str = Field(..., min_length=6, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    role: str
    department: Optional[str] = None
    designation: Optional[str] = None
    phone: Optional[str] = None
    district: Optional[str] = None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: UserOut


class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    department: Optional[str] = None
    designation: Optional[str] = None
    phone: Optional[str] = None
    district: Optional[str] = None
    current_password: Optional[str] = None
    new_password: Optional[str] = Field(default=None, min_length=6, max_length=128)


class ProfileOut(UserOut):
    grievances_submitted: int = 0
    projects_created: int = 0
    audit_actions_count: int = 0


class ProjectCreate(BaseModel):
    project_code: Optional[str] = Field(default=None, max_length=64)
    name: str = Field(..., min_length=3, max_length=255)
    description: Optional[str] = None
    state: str = Field(..., min_length=2, max_length=100)
    district: str = Field(..., min_length=2, max_length=100)
    project_type: str = Field(default="Expressway", max_length=100)
    implementing_agency: str = Field(default="NHAI / State PWD", max_length=200)
    status: str = Field(default="SIA Stage", max_length=64)

    area_hectares: float = Field(..., gt=0)
    acquired_hectares: float = Field(default=0.0, ge=0)
    affected_families: int = Field(default=0, ge=0)
    sia_completed: bool = False
    sia_skipped: bool = False
    section_11_issued: bool = False
    consent_percentage: float = Field(default=50.0, ge=0, le=100)
    litigation_cases: int = Field(default=0, ge=0)
    pending_mutation_pct: float = Field(default=10.0, ge=0, le=100)
    environmental_clearance_status: str = Field(default="Pending", max_length=64)
    forest_land_pct: float = Field(default=0.0, ge=0, le=100)
    rr_package_status: str = Field(default="Draft", max_length=64)
    estimated_duration_months: int = Field(default=24, ge=1, le=240)
    elapsed_months: int = Field(default=0, ge=0, le=240)

    circle_rate_per_hectare: float = Field(..., gt=0)
    compensation_per_hectare: float = Field(..., gt=0)
    disbursed_compensation_per_hectare: float = Field(default=0.0, ge=0)

    wildlife_corridor_km: float = Field(default=10.0, ge=0)
    agricultural_land_pct: float = Field(default=25.0, ge=0, le=100)
    near_water_body: bool = False
    pollution_risk_level: str = Field(default="Low")

    @field_validator("pollution_risk_level")
    @classmethod
    def normalize_pollution_level(cls, v: str) -> str:
        normalized = v.strip().capitalize()
        if normalized not in {"Low", "Medium", "High"}:
            raise ValueError("pollution_risk_level must be one of: Low, Medium, High")
        return normalized


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=3, max_length=255)
    description: Optional[str] = None
    state: Optional[str] = Field(default=None, min_length=2, max_length=100)
    district: Optional[str] = Field(default=None, min_length=2, max_length=100)
    project_type: Optional[str] = Field(default=None, max_length=100)
    implementing_agency: Optional[str] = Field(default=None, max_length=200)
    status: Optional[str] = Field(default=None, max_length=64)

    area_hectares: Optional[float] = Field(default=None, gt=0)
    acquired_hectares: Optional[float] = Field(default=None, ge=0)
    affected_families: Optional[int] = Field(default=None, ge=0)
    sia_completed: Optional[bool] = None
    sia_skipped: Optional[bool] = None
    section_11_issued: Optional[bool] = None
    consent_percentage: Optional[float] = Field(default=None, ge=0, le=100)
    litigation_cases: Optional[int] = Field(default=None, ge=0)
    pending_mutation_pct: Optional[float] = Field(default=None, ge=0, le=100)
    environmental_clearance_status: Optional[str] = Field(default=None, max_length=64)
    forest_land_pct: Optional[float] = Field(default=None, ge=0, le=100)
    rr_package_status: Optional[str] = Field(default=None, max_length=64)
    estimated_duration_months: Optional[int] = Field(default=None, ge=1, le=240)
    elapsed_months: Optional[int] = Field(default=None, ge=0, le=240)

    circle_rate_per_hectare: Optional[float] = Field(default=None, gt=0)
    compensation_per_hectare: Optional[float] = Field(default=None, gt=0)
    disbursed_compensation_per_hectare: Optional[float] = Field(default=None, ge=0)

    wildlife_corridor_km: Optional[float] = Field(default=None, ge=0)
    agricultural_land_pct: Optional[float] = Field(default=None, ge=0, le=100)
    near_water_body: Optional[bool] = None
    pollution_risk_level: Optional[str] = None

    @field_validator("pollution_risk_level")
    @classmethod
    def normalize_pollution_level(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        normalized = v.strip().capitalize()
        if normalized not in {"Low", "Medium", "High"}:
            raise ValueError("pollution_risk_level must be one of: Low, Medium, High")
        return normalized


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_code: str
    name: str
    description: Optional[str] = None
    state: str
    district: str
    project_type: str
    implementing_agency: str
    status: str

    area_hectares: float
    acquired_hectares: float
    affected_families: int
    sia_completed: bool
    sia_skipped: bool
    section_11_issued: bool
    consent_percentage: float
    litigation_cases: int
    pending_mutation_pct: float
    environmental_clearance_status: str
    forest_land_pct: float
    rr_package_status: str
    estimated_duration_months: int
    elapsed_months: int

    circle_rate_per_hectare: float
    compensation_per_hectare: float
    disbursed_compensation_per_hectare: float
    total_compensation_crores: float
    disbursed_crores: float
    deviation_pct: float
    corruption_flag: bool
    anomaly_reason: Optional[str] = None

    wildlife_corridor_km: float
    agricultural_land_pct: float
    near_water_body: bool
    pollution_risk_level: str

    risk_score: float
    delay_probability: float
    predicted_delay_months: float
    eco_sustainability_score: float
    eco_verdict: str

    created_by: Optional[int] = None
    created_at: datetime
    updated_at: datetime


class GrievanceCreate(BaseModel):
    project_id: Optional[int] = None
    complainant_name: Optional[str] = Field(default=None, max_length=150)
    complainant_email: Optional[str] = Field(default=None, max_length=255)
    complainant_phone: Optional[str] = Field(default=None, max_length=32)
    category: str = Field(..., min_length=2, max_length=100)
    title: str = Field(..., min_length=4, max_length=255)
    description: str = Field(..., min_length=10)
    evidence_url: Optional[str] = Field(default=None, max_length=500)
    priority: Literal["Low", "Medium", "High", "Critical"] = "Medium"


class GrievanceUpdate(BaseModel):
    category: Optional[str] = Field(default=None, max_length=100)
    title: Optional[str] = Field(default=None, min_length=4, max_length=255)
    description: Optional[str] = Field(default=None, min_length=10)
    evidence_url: Optional[str] = Field(default=None, max_length=500)
    priority: Optional[Literal["Low", "Medium", "High", "Critical"]] = None
    status: Optional[Literal["Submitted", "Under Review", "Investigating", "Escalated", "Resolved", "Rejected"]] = None
    assigned_officer_id: Optional[int] = None
    resolution_notes: Optional[str] = None


class GrievanceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tracking_code: str
    project_id: Optional[int] = None
    user_id: Optional[int] = None
    complainant_name: str
    complainant_email: Optional[str] = None
    complainant_phone: Optional[str] = None
    category: str
    title: str
    description: str
    evidence_url: Optional[str] = None
    priority: str
    status: str
    assigned_officer_id: Optional[int] = None
    resolution_notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    resolved_at: Optional[datetime] = None


class AuditLogCreate(BaseModel):
    action: str = Field(..., min_length=2, max_length=100)
    project_id: Optional[int] = None
    details: str = Field(..., min_length=3)


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    timestamp: str
    user_id: Optional[int] = None
    user_email: Optional[str] = None
    user_role: str
    action: str
    project_id: Optional[int] = None
    details: str
    prev_hash: str
    record_hash: str


class AuditVerifyResponse(BaseModel):
    valid: bool
    checked_records: int
    broken_at_id: Optional[int] = None
    latest_hash: Optional[str] = None
    message: str


class MLPredictRequest(BaseModel):
    area_hectares: float = Field(default=500.0, gt=0)
    acquired_hectares: float = Field(default=150.0, ge=0)
    affected_families: int = Field(default=800, ge=0)
    sia_completed: bool = True
    sia_skipped: bool = False
    section_11_issued: bool = True
    consent_percentage: float = Field(default=72.0, ge=0, le=100)
    litigation_cases: int = Field(default=8, ge=0)
    pending_mutation_pct: float = Field(default=12.0, ge=0, le=100)
    environmental_clearance_status: str = "Approved"
    forest_land_pct: float = Field(default=5.0, ge=0, le=100)
    wildlife_corridor_km: float = Field(default=8.0, ge=0)
    agricultural_land_pct: float = Field(default=40.0, ge=0, le=100)
    circle_rate_per_hectare: Optional[float] = Field(default=None, gt=0)
    compensation_per_hectare: Optional[float] = Field(default=None, gt=0)
    compensation_deviation_pct: Optional[float] = Field(default=None, ge=-95, le=500)


class MLPredictResponse(BaseModel):
    risk_score: float
    delay_probability: float
    delay_probability_pct: float
    predicted_delay_months: float
    risk_level: str
    mitigation_recommendations: list[str]
    model_version: str


class SHAPDriverOut(BaseModel):
    feature_key: str
    feature_name: str
    feature_value: float
    shap_value: float
    impact_pct: float
    direction: Literal["positive", "negative"]
    effect: str


class MLExplainResponse(BaseModel):
    project_id: int
    project_name: str
    project_code: str
    risk_score: float
    delay_probability: float
    predicted_delay_months: float
    base_risk_probability: float
    shap_drivers: list[SHAPDriverOut]
    tailored_mitigations: list[str]
    model_version: str


class ModelMetadataOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    model_name: str
    version: str
    algorithm: str
    training_samples: int
    features_count: int
    feature_names_json: str
    accuracy: float
    f1_score: float
    roc_auc: float
    mae_months: float
    rmse_months: float
    r2_score: float
    dataset_source: str
    trained_by: str
    is_active: bool
    created_at: datetime


class EcoImpactDetail(BaseModel):
    severity: Literal["Low", "Moderate", "High", "Critical"]
    summary: str
    mandated_interventions: list[str]


class EcoHealthResponse(BaseModel):
    project_id: int
    project_name: str
    project_code: str
    eco_sustainability_score: float
    sustainability_verdict: Literal[
        "Sustainable",
        "Needs Mitigation",
        "Unsustainable - Realignment Recommended",
    ]
    ecological_parameters: dict
    animal_wildlife_impact: EcoImpactDetail
    human_health_impact: EcoImpactDetail
    agricultural_soil_impact: EcoImpactDetail
    officer_advisories: list[str]


class PublicLedgerItem(BaseModel):
    project_id: int
    project_code: str
    project_name: str
    state: str
    district: str
    project_type: str
    status: str
    area_hectares: float
    acquired_hectares: float
    circle_rate_per_hectare: float
    approved_compensation_per_hectare: float
    disbursed_compensation_per_hectare: float
    deviation_pct: float
    disbursement_ratio_pct: float
    sia_completed: bool
    sia_skipped: bool
    corruption_flag: bool
    anomaly_reason: Optional[str] = None
    updated_at: datetime


class PublicLedgerResponse(BaseModel):
    total_projects: int
    flagged_projects: int
    avg_deviation_pct: float
    total_approved_crores: float
    total_disbursed_crores: float
    records: list[PublicLedgerItem]
