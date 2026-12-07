"""
LandPulse AI - FastAPI Governance Backend Server.
Provides REST APIs for predictive RFCTLARR delay analytics, SHAP XAI, Eco-Health
sustainability assessments, anti-corruption SHA-256 audit chains, and citizen transparency.
"""

from __future__ import annotations

import logging
import os
import re
import traceback
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Optional

from fastapi import Depends, FastAPI, File, HTTPException, Query, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from anti_corruption import (
    build_public_ledger,
    create_audit_log,
    evaluate_valuation_anomaly,
    verify_audit_chain,
)
from auth import (
    get_current_user,
    hash_password,
    require_roles,
    router as auth_router,
    verify_password,
)
from database import (
    DATABASE_URL,
    SessionLocal,
    get_database_engine_label,
    get_db,
    init_db,
    seed_database,
)
from storage import (
    StorageError,
    build_object_key,
    check_storage_health,
    create_presigned_download_url,
    get_bucket_name,
    is_storage_configured,
    upload_bytes,
)
from eco_health import compute_eco_health
from ml_engine import (
    explain_project_shap,
    load_or_train_models,
    predict_project_risk,
    retrain_from_csv_bytes,
)
from models import (
    AdminPasswordResetRequest,
    AdminUserCreateRequest,
    AuditLog,
    AuditLogCreate,
    AuditLogOut,
    AuditVerifyResponse,
    EcoHealthResponse,
    Grievance,
    GrievanceCreate,
    GrievanceOut,
    GrievanceUpdate,
    MLExplainResponse,
    MLPredictRequest,
    MLPredictResponse,
    ModelMetadata,
    ModelMetadataOut,
    ProfileOut,
    ProfileUpdateRequest,
    Project,
    ProjectCreate,
    ProjectOut,
    ProjectUpdate,
    PublicLedgerResponse,
    User,
    UserOut,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("landpulse")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize database schema, train/load XGBoost models, and seed initial data."""
    init_db()
    load_or_train_models()
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    logger.info(
        "LandPulse AI initialized | database=%s | object_storage=%s",
        get_database_engine_label(),
        "configured" if is_storage_configured() else "disabled",
    )
    yield


app = FastAPI(
    title="LandPulse AI — Predictive Land Governance API",
    description=(
        "FastAPI backend for RFCTLARR Act predictive delay modeling (XGBoost + SHAP), "
        "Eco-Health sustainability advisory, and SHA-256 tamper-evident anti-corruption governance."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

_extra_origins = [
    o.strip()
    for o in os.getenv("LANDPULSE_CORS_ORIGINS", "").split(",")
    if o.strip()
]

ALLOWED_ORIGINS = [
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    "http://localhost:8081",
    "http://127.0.0.1:8081",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "https://landpulse-ai.adityavishwasrao606.workers.dev",
    *_extra_origins,
]

ALLOWED_ORIGIN_REGEX = (
    r"^https://([a-zA-Z0-9-]+\.)*"
    r"(onrender\.com|workers\.dev|lovable\.app|lovableproject\.com|vercel\.app|netlify\.app)$"
)
_ORIGIN_RE = re.compile(ALLOWED_ORIGIN_REGEX)


def _is_allowed_origin(origin: Optional[str]) -> bool:
    if not origin:
        return False
    return origin in ALLOWED_ORIGINS or bool(_ORIGIN_RE.match(origin))


app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=ALLOWED_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Log full traceback and return structured JSON error with CORS headers intact."""
    logger.exception("Unhandled exception on %s %s", request.method, request.url.path)
    traceback.print_exc()

    headers: dict[str, str] = {}
    origin = request.headers.get("origin")
    if _is_allowed_origin(origin):
        headers["Access-Control-Allow-Origin"] = origin  # type: ignore[assignment]
        headers["Access-Control-Allow-Credentials"] = "true"
        headers["Access-Control-Allow-Methods"] = "*"
        headers["Access-Control-Allow-Headers"] = "*"

    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": f"Internal Server Error: {type(exc).__name__}: {exc}"},
        headers=headers,
    )


app.include_router(auth_router)


# =============================================================================
# Internal Helpers
# =============================================================================


def _apply_project_intelligence(project: Project) -> None:
    """Recompute valuation totals, anti-corruption flags, eco-health score, and ML predictions."""
    project.total_compensation_crores = round(
        (project.area_hectares * project.compensation_per_hectare) / 1e7, 2
    )
    project.disbursed_crores = round(
        (project.acquired_hectares * project.disbursed_compensation_per_hectare) / 1e7, 2
    )

    anomaly = evaluate_valuation_anomaly(
        circle_rate_per_hectare=project.circle_rate_per_hectare,
        compensation_per_hectare=project.compensation_per_hectare,
        sia_skipped=project.sia_skipped,
        sia_completed=project.sia_completed,
    )
    project.deviation_pct = anomaly["deviation_pct"]
    project.corruption_flag = anomaly["corruption_flag"]
    project.anomaly_reason = anomaly["anomaly_reason"]

    eco = compute_eco_health(project)
    project.eco_sustainability_score = eco["eco_sustainability_score"]
    project.eco_verdict = eco["sustainability_verdict"]

    ml_pred = predict_project_risk(project)
    project.risk_score = ml_pred["risk_score"]
    project.delay_probability = ml_pred["delay_probability"]
    project.predicted_delay_months = ml_pred["predicted_delay_months"]


def _get_project_or_404(db: Session, project_id: int) -> Project:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Project with id={project_id} not found.",
        )
    return project


def _generate_project_code(db: Session, state: str) -> str:
    prefix = "".join(ch for ch in state.upper() if ch.isalpha())[:2] or "IN"
    seq = (db.query(Project).count() or 0) + 1
    candidate = f"{prefix}-LP-{seq:03d}"
    while db.query(Project).filter(Project.project_code == candidate).first():
        seq += 1
        candidate = f"{prefix}-LP-{seq:03d}"
    return candidate


def _generate_tracking_code(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    seq = (db.query(Grievance).count() or 0) + 1
    candidate = f"GRV-{year}-{seq:03d}"
    while db.query(Grievance).filter(Grievance.tracking_code == candidate).first():
        seq += 1
        candidate = f"GRV-{year}-{seq:03d}"
    return candidate


# =============================================================================
# Health & System Status
# =============================================================================


@app.get("/", tags=["Health"])
@app.get("/api/health", tags=["Health"])
def health_check(db: Session = Depends(get_db)) -> dict:
    """Return service status, database/storage telemetry, row counts, and active ML metadata."""
    active_model = db.query(ModelMetadata).filter(ModelMetadata.is_active.is_(True)).first()
    return {
        "status": "ok",
        "service": "LandPulse AI Backend",
        "database_engine": get_database_engine_label(),
        "neon_branch": os.getenv("NEON_BRANCH") or None,
        "object_storage": check_storage_health(),
        "projects_count": db.query(Project).count(),
        "grievances_count": db.query(Grievance).count(),
        "audit_logs_count": db.query(AuditLog).count(),
        "active_model": {
            "version": active_model.version if active_model else "v1.0.0",
            "accuracy": active_model.accuracy if active_model else None,
            "roc_auc": active_model.roc_auc if active_model else None,
        },
    }


# =============================================================================
# Profile CRUD (/api/profile)
# =============================================================================


def _build_profile_out(db: Session, user: User) -> ProfileOut:
    grievances_count = db.query(Grievance).filter(Grievance.user_id == user.id).count()
    projects_count = db.query(Project).filter(Project.created_by == user.id).count()
    audit_count = db.query(AuditLog).filter(AuditLog.user_id == user.id).count()
    base = ProfileOut.model_validate(user)
    base.grievances_submitted = grievances_count
    base.projects_created = projects_count
    base.audit_actions_count = audit_count
    return base


@app.get("/api/profile", response_model=ProfileOut, tags=["Profile"])
def get_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProfileOut:
    """Fetch the authenticated user's profile and governance activity metrics."""
    return _build_profile_out(db, current_user)


@app.put("/api/profile", response_model=ProfileOut, tags=["Profile"])
@app.patch("/api/profile", response_model=ProfileOut, tags=["Profile"])
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProfileOut:
    """Update the authenticated user's own profile fields and optionally password."""
    updated_fields: list[str] = []

    if payload.name is not None:
        current_user.name = payload.name.strip()
        updated_fields.append("name")
    if payload.department is not None:
        current_user.department = payload.department.strip()
        updated_fields.append("department")
    if payload.designation is not None:
        current_user.designation = payload.designation.strip()
        updated_fields.append("designation")
    if payload.phone is not None:
        current_user.phone = payload.phone.strip()
        updated_fields.append("phone")
    if payload.district is not None:
        current_user.district = payload.district.strip()
        updated_fields.append("district")

    if payload.new_password is not None:
        if not payload.current_password or not verify_password(
            payload.current_password, current_user.hashed_password
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is required and must be valid to set a new password.",
            )
        current_user.hashed_password = hash_password(payload.new_password)
        updated_fields.append("password")

    db.commit()
    db.refresh(current_user)

    create_audit_log(
        db=db,
        user_role=current_user.role,
        action="PROFILE_UPDATED",
        details=f"Updated profile fields ({', '.join(updated_fields) or 'none'}) for {current_user.email}",
        project_id=None,
        user_id=current_user.id,
        user_email=current_user.email,
    )
    return _build_profile_out(db, current_user)


@app.delete("/api/profile", tags=["Profile"])
def deactivate_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Deactivate the current user's account while preserving immutable audit records."""
    if current_user.role == "admin":
        active_admins = (
            db.query(User).filter(User.role == "admin", User.is_active.is_(True)).count()
        )
        if active_admins <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot deactivate the sole active system administrator account.",
            )

    current_user.is_active = False
    db.commit()

    create_audit_log(
        db=db,
        user_role=current_user.role,
        action="PROFILE_DEACTIVATED",
        details=f"Deactivated user account {current_user.email}",
        project_id=None,
        user_id=current_user.id,
        user_email=current_user.email,
    )
    return {"message": "Account deactivated successfully.", "user_id": current_user.id}


# =============================================================================
# Projects CRUD (/api/projects) & Eco-Health
# =============================================================================


@app.get("/api/projects", response_model=list[ProjectOut], tags=["Projects"])
def list_projects(
    state: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
    project_status: Optional[str] = Query(default=None, alias="status"),
    project_type: Optional[str] = Query(default=None),
    corruption_flag: Optional[bool] = Query(default=None),
    search: Optional[str] = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
) -> list[ProjectOut]:
    """List infrastructure land acquisition projects with optional filters."""
    query = db.query(Project)

    if state:
        query = query.filter(Project.state.ilike(f"%{state.strip()}%"))
    if district:
        query = query.filter(Project.district.ilike(f"%{district.strip()}%"))
    if project_status:
        query = query.filter(Project.status.ilike(project_status.strip()))
    if project_type:
        query = query.filter(Project.project_type.ilike(f"%{project_type.strip()}%"))
    if corruption_flag is not None:
        query = query.filter(Project.corruption_flag.is_(corruption_flag))
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            Project.name.ilike(term)
            | Project.project_code.ilike(term)
            | Project.district.ilike(term)
            | Project.state.ilike(term)
        )

    projects = query.order_by(Project.id.asc()).offset(skip).limit(limit).all()
    return [ProjectOut.model_validate(p) for p in projects]


@app.get("/api/projects/{project_id}", response_model=ProjectOut, tags=["Projects"])
def get_project(project_id: int, db: Session = Depends(get_db)) -> ProjectOut:
    """Get complete details, risk prediction, eco-score, and anomaly flags for one project."""
    project = _get_project_or_404(db, project_id)
    return ProjectOut.model_validate(project)


@app.post("/api/projects", response_model=ProjectOut, status_code=status.HTTP_201_CREATED, tags=["Projects"])
def create_project(
    payload: ProjectCreate,
    current_user: User = Depends(require_roles("admin", "officer")),
    db: Session = Depends(get_db),
) -> ProjectOut:
    """Create a new project, compute ML risk + Eco-Health + Valuation Anomaly, and append audit hash."""
    if payload.acquired_hectares > payload.area_hectares:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="acquired_hectares cannot exceed total area_hectares.",
        )

    code = (payload.project_code or "").strip().upper() or _generate_project_code(db, payload.state)
    if db.query(Project).filter(Project.project_code == code).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Project with project_code '{code}' already exists.",
        )

    project_data = payload.model_dump(exclude={"project_code"})
    project = Project(
        project_code=code,
        created_by=current_user.id,
        **project_data,
    )
    _apply_project_intelligence(project)

    db.add(project)
    db.commit()
    db.refresh(project)

    create_audit_log(
        db=db,
        user_role=current_user.role,
        action="PROJECT_CREATED",
        details=(
            f"Created project {project.project_code} ({project.name}) in {project.district}, {project.state}; "
            f"risk_score={project.risk_score}, eco_score={project.eco_sustainability_score}, "
            f"corruption_flag={project.corruption_flag}"
        ),
        project_id=project.id,
        user_id=current_user.id,
        user_email=current_user.email,
    )

    if project.corruption_flag and project.anomaly_reason:
        create_audit_log(
            db=db,
            user_role=current_user.role,
            action="CORRUPTION_ANOMALY_FLAGGED",
            details=f"{project.project_code}: {project.anomaly_reason}",
            project_id=project.id,
            user_id=current_user.id,
            user_email=current_user.email,
        )

    return ProjectOut.model_validate(project)


@app.put("/api/projects/{project_id}", response_model=ProjectOut, tags=["Projects"])
@app.patch("/api/projects/{project_id}", response_model=ProjectOut, tags=["Projects"])
def update_project(
    project_id: int,
    payload: ProjectUpdate,
    current_user: User = Depends(require_roles("admin", "officer")),
    db: Session = Depends(get_db),
) -> ProjectOut:
    """Update a project and recalculate ML delay risk, eco-health score, and anomaly status."""
    project = _get_project_or_404(db, project_id)
    updates = payload.model_dump(exclude_unset=True)

    new_area = updates.get("area_hectares", project.area_hectares)
    new_acquired = updates.get("acquired_hectares", project.acquired_hectares)
    if new_acquired > new_area:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="acquired_hectares cannot exceed total area_hectares.",
        )

    was_flagged = project.corruption_flag
    for key, value in updates.items():
        setattr(project, key, value)

    _apply_project_intelligence(project)
    db.commit()
    db.refresh(project)

    create_audit_log(
        db=db,
        user_role=current_user.role,
        action="PROJECT_UPDATED",
        details=(
            f"Updated {project.project_code} fields=[{', '.join(updates.keys())}]; "
            f"risk_score={project.risk_score}, corruption_flag={project.corruption_flag}"
        ),
        project_id=project.id,
        user_id=current_user.id,
        user_email=current_user.email,
    )

    if project.corruption_flag and not was_flagged and project.anomaly_reason:
        create_audit_log(
            db=db,
            user_role=current_user.role,
            action="CORRUPTION_ANOMALY_FLAGGED",
            details=f"{project.project_code}: {project.anomaly_reason}",
            project_id=project.id,
            user_id=current_user.id,
            user_email=current_user.email,
        )

    return ProjectOut.model_validate(project)


@app.delete("/api/projects/{project_id}", tags=["Projects"])
def delete_project(
    project_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict:
    """Delete a project (Admin only) while preserving historical SHA-256 audit entries."""
    project = _get_project_or_404(db, project_id)
    code = project.project_code
    name = project.name

    db.delete(project)
    db.commit()

    create_audit_log(
        db=db,
        user_role=current_user.role,
        action="PROJECT_DELETED",
        details=f"Deleted project {code} ({name})",
        project_id=project_id,
        user_id=current_user.id,
        user_email=current_user.email,
    )
    return {"message": f"Project '{code}' deleted.", "project_id": project_id}


@app.get("/api/projects/{project_id}/eco-health", response_model=EcoHealthResponse, tags=["Eco-Health Advisor"])
def get_project_eco_health(project_id: int, db: Session = Depends(get_db)) -> EcoHealthResponse:
    """Compute Eco-Sustainability Score (0-100), impact assessments, and officer advisories."""
    project = _get_project_or_404(db, project_id)
    eco_report = compute_eco_health(project)
    return EcoHealthResponse(**eco_report)


# =============================================================================
# AI/ML & Explainable AI (/api/ml)
# =============================================================================


@app.post("/api/ml/predict", response_model=MLPredictResponse, tags=["AI & Explainable ML"])
def ml_predict(payload: MLPredictRequest) -> MLPredictResponse:
    """Live XGBoost prediction for New Project creation or What-If Simulator scenarios."""
    result = predict_project_risk(payload)
    return MLPredictResponse(**result)


@app.get("/api/ml/explain/{project_id}", response_model=MLExplainResponse, tags=["AI & Explainable ML"])
def ml_explain_project(project_id: int, db: Session = Depends(get_db)) -> MLExplainResponse:
    """Compute real SHAP TreeExplainer feature breakdown and tailored policy mitigations."""
    project = _get_project_or_404(db, project_id)
    explanation = explain_project_shap(project)
    return MLExplainResponse(**explanation)


@app.post("/api/ml/retrain", tags=["AI & Explainable ML"])
async def ml_retrain(
    file: UploadFile = File(...),
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict:
    """Admin-only CSV upload to append data, retrain XGBoost models, and update model_metadata."""
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please upload a valid .csv file.",
        )

    csv_bytes = await file.read()
    if not csv_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded CSV file is empty.",
        )

    result = retrain_from_csv_bytes(
        csv_bytes=csv_bytes,
        filename=file.filename,
        db=db,
        trained_by=current_user.email,
    )
    meta: ModelMetadata = result["metadata"]

    archived_key: Optional[str] = None
    if is_storage_configured():
        try:
            key = build_object_key("retrain-datasets", file.filename, user_id=current_user.id)
            upload_bytes(
                object_key=key,
                data=csv_bytes,
                content_type=file.content_type or "text/csv",
            )
            archived_key = key
        except StorageError as exc:
            logger.warning("Retrain CSV archival to Neon Object Storage skipped: %s", exc)

    create_audit_log(
        db=db,
        user_role=current_user.role,
        action="ML_MODEL_RETRAINED",
        details=(
            f"Retrained {meta.model_name} {meta.version} with +{result['added_rows']} rows from '{file.filename}' "
            f"(total={meta.training_samples}); accuracy={meta.accuracy}, f1={meta.f1_score}, roc_auc={meta.roc_auc}"
            + (f"; archived={archived_key}" if archived_key else "")
        ),
        project_id=None,
        user_id=current_user.id,
        user_email=current_user.email,
    )

    return {
        "message": "XGBoost models retrained and project risk scores refreshed.",
        "added_rows": result["added_rows"],
        "total_training_samples": result["total_training_samples"],
        "projects_rescored": result["projects_rescored"],
        "archived_object_key": archived_key,
        "model_metadata": ModelMetadataOut.model_validate(meta),
    }


@app.get("/api/ml/metadata", response_model=list[ModelMetadataOut], tags=["AI & Explainable ML"])
def get_ml_metadata(db: Session = Depends(get_db)) -> list[ModelMetadataOut]:
    """Return active and historical ML model performance metrics."""
    rows = db.query(ModelMetadata).order_by(ModelMetadata.id.desc()).all()
    return [ModelMetadataOut.model_validate(r) for r in rows]


# =============================================================================
# Grievances CRUD (/api/grievances)
# =============================================================================


@app.get("/api/grievances", response_model=list[GrievanceOut], tags=["Grievances"])
def list_grievances(
    project_id: Optional[int] = Query(default=None),
    grievance_status: Optional[str] = Query(default=None, alias="status"),
    priority: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[GrievanceOut]:
    """List grievances (admin/officer see all; public users see their own submissions)."""
    query = db.query(Grievance)
    if current_user.role == "public":
        query = query.filter(Grievance.user_id == current_user.id)

    if project_id is not None:
        query = query.filter(Grievance.project_id == project_id)
    if grievance_status:
        query = query.filter(Grievance.status.ilike(grievance_status.strip()))
    if priority:
        query = query.filter(Grievance.priority.ilike(priority.strip()))
    if category:
        query = query.filter(Grievance.category.ilike(f"%{category.strip()}%"))

    rows = query.order_by(Grievance.id.desc()).offset(skip).limit(limit).all()
    return [GrievanceOut.model_validate(g) for g in rows]


@app.get("/api/grievances/{grievance_id}", response_model=GrievanceOut, tags=["Grievances"])
def get_grievance(
    grievance_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GrievanceOut:
    """Get a single grievance record (restricted to officers/admins or owning citizen)."""
    grievance = db.query(Grievance).filter(Grievance.id == grievance_id).first()
    if not grievance:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Grievance not found.")

    if current_user.role == "public" and grievance.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to view this grievance.")

    return GrievanceOut.model_validate(grievance)


@app.post("/api/grievances", response_model=GrievanceOut, status_code=status.HTTP_201_CREATED, tags=["Grievances"])
def create_grievance(
    payload: GrievanceCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GrievanceOut:
    """Submit a new citizen or officer grievance linked optionally to a project."""
    if payload.project_id is not None:
        _get_project_or_404(db, payload.project_id)

    tracking_code = _generate_tracking_code(db)
    if not tracking_code:
        tracking_code = f"GRV-{uuid.uuid4().hex[:8].upper()}"

    grievance = Grievance(
        tracking_code=tracking_code,
        project_id=payload.project_id,
        user_id=current_user.id,
        complainant_name=(payload.complainant_name or current_user.name).strip(),
        complainant_email=(payload.complainant_email or current_user.email).strip(),
        complainant_phone=payload.complainant_phone or current_user.phone,
        category=payload.category.strip(),
        title=payload.title.strip(),
        description=payload.description.strip(),
        evidence_url=payload.evidence_url,
        priority=payload.priority,
        status="Submitted",
    )
    db.add(grievance)
    db.commit()
    db.refresh(grievance)

    create_audit_log(
        db=db,
        user_role=current_user.role,
        action="GRIEVANCE_CREATED",
        details=f"Submitted {grievance.tracking_code} ({grievance.category}, priority={grievance.priority})",
        project_id=grievance.project_id,
        user_id=current_user.id,
        user_email=current_user.email,
    )
    return GrievanceOut.model_validate(grievance)


@app.put("/api/grievances/{grievance_id}", response_model=GrievanceOut, tags=["Grievances"])
@app.patch("/api/grievances/{grievance_id}", response_model=GrievanceOut, tags=["Grievances"])
def update_grievance(
    grievance_id: int,
    payload: GrievanceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GrievanceOut:
    """Update a grievance status/resolution (officer/admin) or edit pending submission (owner)."""
    grievance = db.query(Grievance).filter(Grievance.id == grievance_id).first()
    if not grievance:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Grievance not found.")

    updates = payload.model_dump(exclude_unset=True)

    if current_user.role == "public":
        if grievance.user_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot edit another user's grievance.")
        if grievance.status != "Submitted":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot edit a grievance once officer review has started.",
            )
        disallowed = set(updates.keys()) - {"category", "title", "description", "evidence_url"}
        if disallowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Public users cannot modify fields: {', '.join(sorted(disallowed))}.",
            )

    for key, value in updates.items():
        setattr(grievance, key, value)

    if updates.get("status") == "Resolved" and grievance.resolved_at is None:
        grievance.resolved_at = datetime.now(timezone.utc)
    elif "status" in updates and updates["status"] != "Resolved":
        grievance.resolved_at = None

    db.commit()
    db.refresh(grievance)

    create_audit_log(
        db=db,
        user_role=current_user.role,
        action="GRIEVANCE_UPDATED",
        details=(
            f"Updated {grievance.tracking_code} fields=[{', '.join(updates.keys())}], "
            f"status={grievance.status}"
        ),
        project_id=grievance.project_id,
        user_id=current_user.id,
        user_email=current_user.email,
    )
    return GrievanceOut.model_validate(grievance)


@app.delete("/api/grievances/{grievance_id}", tags=["Grievances"])
def delete_grievance(
    grievance_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Delete a grievance (admin only, or owning citizen while still Submitted)."""
    grievance = db.query(Grievance).filter(Grievance.id == grievance_id).first()
    if not grievance:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Grievance not found.")

    if current_user.role == "officer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins or submitting citizens (while Submitted) may delete grievances.")
    if current_user.role == "public":
        if grievance.user_id != current_user.id or grievance.status != "Submitted":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cannot delete grievance after review has begun.",
            )

    code = grievance.tracking_code
    proj_id = grievance.project_id
    db.delete(grievance)
    db.commit()

    create_audit_log(
        db=db,
        user_role=current_user.role,
        action="GRIEVANCE_DELETED",
        details=f"Deleted grievance {code}",
        project_id=proj_id,
        user_id=current_user.id,
        user_email=current_user.email,
    )
    return {"message": f"Grievance '{code}' deleted.", "grievance_id": grievance_id}


# =============================================================================
# Audit Logs, Anti-Corruption & Public Ledger
# =============================================================================


@app.get("/api/audit-logs", response_model=list[AuditLogOut], tags=["Audit & Anti-Corruption"])
def list_audit_logs(
    action: Optional[str] = Query(default=None),
    user_role: Optional[str] = Query(default=None),
    project_id: Optional[int] = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    _current_user: User = Depends(require_roles("admin", "officer")),
    db: Session = Depends(get_db),
) -> list[AuditLogOut]:
    """List SHA-256 tamper-evident audit logs (Admin / Officer)."""
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action.ilike(f"%{action.strip()}%"))
    if user_role:
        query = query.filter(AuditLog.user_role == user_role.strip().lower())
    if project_id is not None:
        query = query.filter(AuditLog.project_id == project_id)

    rows = query.order_by(AuditLog.id.desc()).offset(skip).limit(limit).all()
    return [AuditLogOut.model_validate(r) for r in rows]


@app.get("/api/audit-logs/{log_id}", response_model=AuditLogOut, tags=["Audit & Anti-Corruption"])
def get_audit_log(
    log_id: int,
    _current_user: User = Depends(require_roles("admin", "officer")),
    db: Session = Depends(get_db),
) -> AuditLogOut:
    """Fetch a single audit log entry by ID (Admin / Officer)."""
    row = db.query(AuditLog).filter(AuditLog.id == log_id).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Audit log entry not found.")
    return AuditLogOut.model_validate(row)


@app.post("/api/audit-logs", response_model=AuditLogOut, status_code=status.HTTP_201_CREATED, tags=["Audit & Anti-Corruption"])
def append_audit_log(
    payload: AuditLogCreate,
    current_user: User = Depends(require_roles("admin", "officer")),
    db: Session = Depends(get_db),
) -> AuditLogOut:
    """Append an explicit officer/admin governance event into the SHA-256 chain."""
    if payload.project_id is not None:
        _get_project_or_404(db, payload.project_id)

    entry = create_audit_log(
        db=db,
        user_role=current_user.role,
        action=payload.action.strip().upper(),
        details=payload.details.strip(),
        project_id=payload.project_id,
        user_id=current_user.id,
        user_email=current_user.email,
    )
    return AuditLogOut.model_validate(entry)


@app.put("/api/audit-logs/{log_id}", tags=["Audit & Anti-Corruption"])
@app.patch("/api/audit-logs/{log_id}", tags=["Audit & Anti-Corruption"])
@app.delete("/api/audit-logs/{log_id}", tags=["Audit & Anti-Corruption"])
def immutable_audit_guard(
    log_id: int,
    _current_user: User = Depends(require_roles("admin", "officer")),
) -> None:
    """Reject mutations/deletions on historical audit logs to protect hash chain integrity."""
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=(
            f"Audit log id={log_id} cannot be modified or deleted. "
            "Audit logs are append-only to preserve SHA-256 tamper-evident chain integrity."
        ),
    )


@app.get("/api/audit/verify", response_model=AuditVerifyResponse, tags=["Audit & Anti-Corruption"])
def verify_audit_ledger(
    _current_user: User = Depends(require_roles("admin", "officer")),
    db: Session = Depends(get_db),
) -> AuditVerifyResponse:
    """Recompute the full SHA-256 chain across audit_logs and verify zero database tampering."""
    result = verify_audit_chain(db)
    return AuditVerifyResponse(**result)


@app.get("/api/anti-corruption/anomalies", response_model=list[ProjectOut], tags=["Audit & Anti-Corruption"])
def list_valuation_anomalies(
    _current_user: User = Depends(require_roles("admin", "officer")),
    db: Session = Depends(get_db),
) -> list[ProjectOut]:
    """Return all projects flagged by the Valuation Anomaly & Skipped-SIA Detector."""
    flagged = (
        db.query(Project)
        .filter(Project.corruption_flag.is_(True))
        .order_by(Project.id.asc())
        .all()
    )
    return [ProjectOut.model_validate(p) for p in flagged]


@app.get("/api/public/ledger", response_model=PublicLedgerResponse, tags=["Public Transparency"])
def get_public_ledger(
    state: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
) -> PublicLedgerResponse:
    """Public-safe transparency ledger comparing district Circle Rates vs Approved & Disbursed payouts."""
    query = db.query(Project)
    if state:
        query = query.filter(Project.state.ilike(f"%{state.strip()}%"))
    if district:
        query = query.filter(Project.district.ilike(f"%{district.strip()}%"))

    projects = query.order_by(Project.id.asc()).all()
    ledger = build_public_ledger(projects)
    return PublicLedgerResponse(**ledger)


# =============================================================================
# Object Storage (Neon S3-Compatible Private Bucket: 'uploads')
# =============================================================================

_ALLOWED_UPLOAD_PREFIXES = {"grievances", "projects", "documents"}
_ALLOWED_UPLOAD_EXTENSIONS = {
    ".pdf",
    ".png",
    ".jpg",
    ".jpeg",
    ".webp",
    ".txt",
    ".csv",
    ".doc",
    ".docx",
}
_MAX_UPLOAD_BYTES = 15 * 1024 * 1024  # 15 MB


@app.post("/api/storage/upload", status_code=status.HTTP_201_CREATED, tags=["Object Storage"])
async def upload_evidence_object(
    file: UploadFile = File(...),
    prefix: str = Query(default="grievances"),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Upload a citizen grievance attachment or governance document to Neon Object Storage."""
    if not is_storage_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Object storage is not configured on this backend.",
        )

    normalized_prefix = prefix.strip().lower()
    if normalized_prefix not in _ALLOWED_UPLOAD_PREFIXES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported upload prefix '{prefix}'. Allowed: {', '.join(sorted(_ALLOWED_UPLOAD_PREFIXES))}.",
        )

    filename = file.filename or "evidence-document"
    ext = os.path.splitext(filename)[1].lower()
    if ext not in _ALLOWED_UPLOAD_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Unsupported file type '{ext or 'unknown'}'. "
                f"Allowed: {', '.join(sorted(_ALLOWED_UPLOAD_EXTENSIONS))}."
            ),
        )

    payload = await file.read()
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(payload) > _MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds the 15 MB maximum upload size.",
        )

    object_key = build_object_key(normalized_prefix, filename, user_id=current_user.id)
    try:
        uploaded = upload_bytes(
            object_key=object_key,
            data=payload,
            content_type=file.content_type or "application/octet-stream",
        )
        presigned_url = create_presigned_download_url(object_key, expires_in=3600)
    except StorageError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc

    return {
        **uploaded,
        "filename": os.path.basename(filename),
        "presigned_url": presigned_url,
        "expires_in_seconds": 3600,
    }


@app.get("/api/storage/presign", tags=["Object Storage"])
def presign_evidence_object(
    key: str = Query(..., min_length=3, max_length=500),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Return a short-lived SigV4 presigned GET URL for a stored private object key."""
    if not is_storage_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Object storage is not configured on this backend.",
        )

    clean_key = key.strip()
    if clean_key.startswith("/") or ".." in clean_key.split("/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid object key.",
        )

    if clean_key.startswith("retrain-datasets/") and current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators can download model retraining datasets.",
        )

    if current_user.role == "public":
        owns_prefix = clean_key.startswith(f"grievances/user-{current_user.id}/")
        owns_grievance = (
            db.query(Grievance)
            .filter(Grievance.user_id == current_user.id, Grievance.evidence_url == clean_key)
            .first()
            is not None
        )
        if not owns_prefix and not owns_grievance:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to access this stored object.",
            )

    try:
        presigned_url = create_presigned_download_url(clean_key, expires_in=3600)
    except StorageError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc

    return {
        "bucket": get_bucket_name(),
        "object_key": clean_key,
        "presigned_url": presigned_url,
        "expires_in_seconds": 3600,
    }


# =============================================================================
# Admin Database & Users Inspector
# =============================================================================


@app.get("/api/users", response_model=list[UserOut], tags=["Admin"])
def list_registered_users(
    _current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[UserOut]:
    """List all registered user accounts (Admin only, password hashes excluded)."""
    users = db.query(User).order_by(User.id.desc()).all()
    return [UserOut.model_validate(u) for u in users]


@app.post("/api/users", response_model=UserOut, status_code=status.HTTP_201_CREATED, tags=["Admin"])
def provision_governance_user(
    payload: AdminUserCreateRequest,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> UserOut:
    """Admin-only endpoint to provision a Government Officer, Admin, or Citizen account."""
    normalized_email = payload.email.strip().lower()
    if "@" not in normalized_email or "." not in normalized_email.split("@")[-1]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please provide a valid email address.",
        )

    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    default_departments = {
        "officer": "State Land Acquisition & R&R Authority",
        "admin": "Ministry of Road Transport & Revenue Governance",
        "public": "Citizen Portal",
    }
    default_designations = {
        "officer": "Competent Authority (Land Acquisition)",
        "admin": "System & Governance Administrator",
        "public": "Registered Citizen",
    }

    new_user = User(
        name=payload.name.strip(),
        email=normalized_email,
        hashed_password=hash_password(payload.password),
        role=payload.role,
        department=(payload.department or "").strip() or default_departments[payload.role],
        designation=(payload.designation or "").strip() or default_designations[payload.role],
        phone=(payload.phone or "").strip() or None,
        district=(payload.district or "").strip() or None,
        is_active=True,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    create_audit_log(
        db=db,
        user_role=current_user.role,
        action="OFFICIAL_USER_PROVISIONED",
        details=(
            f"Admin {current_user.email} provisioned {new_user.role} account "
            f"{new_user.email} (id={new_user.id}, district={new_user.district or 'Statewide'})"
        ),
        project_id=None,
        user_id=current_user.id,
        user_email=current_user.email,
    )
    return UserOut.model_validate(new_user)


@app.patch("/api/users/{user_id}/password", response_model=UserOut, tags=["Admin"])
def admin_reset_user_password(
    user_id: int,
    payload: AdminPasswordResetRequest,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> UserOut:
    """Admin-only endpoint to reset any user's password safely."""
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    target_user.hashed_password = hash_password(payload.new_password)
    db.commit()
    db.refresh(target_user)

    create_audit_log(
        db=db,
        user_role=current_user.role,
        action="ADMIN_PASSWORD_RESET",
        details=(
            f"Admin {current_user.email} reset password for {target_user.role} account "
            f"{target_user.email} (id={target_user.id})"
        ),
        project_id=None,
        user_id=current_user.id,
        user_email=current_user.email,
    )
    return UserOut.model_validate(target_user)


@app.get("/api/admin/database", tags=["Admin"])
def get_admin_database_overview(
    _current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict:
    """Return live SQL engine type, storage telemetry, row counts, and registered users."""
    users = db.query(User).order_by(User.id.desc()).all()
    return {
        "database_engine": get_database_engine_label(),
        "neon_branch": os.getenv("NEON_BRANCH") or None,
        "object_storage": check_storage_health(),
        "tables": {
            "users": len(users),
            "projects": db.query(Project).count(),
            "grievances": db.query(Grievance).count(),
            "audit_logs": db.query(AuditLog).count(),
            "model_metadata": db.query(ModelMetadata).count(),
        },
        "users": [UserOut.model_validate(u) for u in users],
    }
