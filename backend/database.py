"""
Database configuration, session management, and initial seed loader for LandPulse AI.
"""

from __future__ import annotations

import logging
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Generator

from dotenv import load_dotenv
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent

# Load Neon-provisioned and local env vars without overriding explicit process env vars.
load_dotenv(PROJECT_ROOT / ".env.local", override=False)
load_dotenv(PROJECT_ROOT / ".env", override=False)


def _normalize_database_url(raw_url: str) -> str:
    """Normalize Postgres schemes to SQLAlchemy's psycopg v3 dialect."""
    cleaned = raw_url.strip()
    if cleaned.startswith("postgres://"):
        return "postgresql+psycopg://" + cleaned[len("postgres://") :]
    if cleaned.startswith("postgresql://"):
        return "postgresql+psycopg://" + cleaned[len("postgresql://") :]
    return cleaned


DB_PATH = Path(os.getenv("LANDPULSE_DB_PATH", str(BASE_DIR / "landpulse.db")))
_env_db_url = _normalize_database_url(os.getenv("DATABASE_URL", ""))
_env_unpooled_url = _normalize_database_url(os.getenv("DATABASE_URL_UNPOOLED", ""))

DATABASE_URL = _env_db_url or f"sqlite:///{DB_PATH}"
MIGRATION_DATABASE_URL = _env_unpooled_url or DATABASE_URL
_is_sqlite = DATABASE_URL.startswith("sqlite")

_engine_kwargs: dict = {
    "echo": False,
    "future": True,
}
if _is_sqlite:
    _engine_kwargs["connect_args"] = {"check_same_thread": False}
else:
    # Pooled Neon Lakebase Postgres connections with scale-to-zero pre-ping resilience.
    _engine_kwargs.update(
        {
            "pool_pre_ping": True,
            "pool_recycle": 300,
            "pool_size": 5,
            "max_overflow": 10,
        }
    )

engine = create_engine(DATABASE_URL, **_engine_kwargs)


def get_database_engine_label() -> str:
    """Return a non-secret human-readable label describing the active SQL backend."""
    if _is_sqlite:
        return "SQLite (landpulse.db)"
    branch = os.getenv("NEON_BRANCH", "").strip()
    if branch:
        return f"Neon Lakebase PostgreSQL ({branch})"
    if "neon.tech" in DATABASE_URL:
        return "Neon Lakebase PostgreSQL"
    return "PostgreSQL (Cloud DB)"


@event.listens_for(engine, "connect")
def _set_sqlite_pragma(dbapi_connection, _connection_record) -> None:
    """Enable SQLite foreign key enforcement, WAL mode, and busy timeout."""
    if not _is_sqlite:
        return
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.execute("PRAGMA synchronous=NORMAL")
    cursor.execute("PRAGMA busy_timeout=5000")
    cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Declarative base class for all LandPulse ORM models."""


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped SQLAlchemy database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create database tables if they do not already exist, preferring direct unpooled DDL."""
    import models  # noqa: F401 - register ORM models before metadata.create_all

    if MIGRATION_DATABASE_URL != DATABASE_URL:
        migration_engine = create_engine(
            MIGRATION_DATABASE_URL,
            pool_pre_ping=True,
            echo=False,
            future=True,
        )
        try:
            Base.metadata.create_all(bind=migration_engine)
        finally:
            migration_engine.dispose()
    else:
        Base.metadata.create_all(bind=engine)


def _seeded_projects_data() -> list[dict]:
    """Return 12 realistic Indian infrastructure land acquisition seed records."""
    return [
        {
            "project_code": "MH-SAM-002",
            "name": "Samruddhi Expressway Phase 2 (Jalna-Nanded Connector)",
            "description": (
                "6-lane access-controlled greenfield expressway extension connecting "
                "Hindu Hrudaysamrat Balasaheb Thackeray Maharashtra Samruddhi Mahamarg "
                "to Nanded and Marathwada industrial nodes."
            ),
            "state": "Maharashtra",
            "district": "Jalna",
            "project_type": "Expressway",
            "implementing_agency": "MSRDC (Maharashtra State Road Development Corp.)",
            "status": "Disbursement",
            "area_hectares": 1420.0,
            "acquired_hectares": 1190.0,
            "affected_families": 2140,
            "sia_completed": True,
            "sia_skipped": False,
            "section_11_issued": True,
            "consent_percentage": 82.5,
            "litigation_cases": 9,
            "pending_mutation_pct": 11.0,
            "environmental_clearance_status": "Approved",
            "forest_land_pct": 4.2,
            "rr_package_status": "Disbursed",
            "estimated_duration_months": 24,
            "elapsed_months": 19,
            "circle_rate_per_hectare": 2_400_000.0,
            "compensation_per_hectare": 2_880_000.0,
            "disbursed_compensation_per_hectare": 2_760_000.0,
            "wildlife_corridor_km": 9.4,
            "agricultural_land_pct": 62.0,
            "near_water_body": False,
            "pollution_risk_level": "Medium",
        },
        {
            "project_code": "MH-PORR-01",
            "name": "Pune Outer Ring Road (Western & Southern Package)",
            "description": (
                "170-km multi-modal ring corridor bypassing Pune metropolitan congestion, "
                "spanning Mulshi, Haveli, Bhor, and Purandar talukas with irrigated farmlands."
            ),
            "state": "Maharashtra",
            "district": "Pune",
            "project_type": "Ring Road",
            "implementing_agency": "MSRDC / PMRDA",
            "status": "Award Declared",
            "area_hectares": 1890.0,
            "acquired_hectares": 1080.0,
            "affected_families": 3850,
            "sia_completed": True,
            "sia_skipped": False,
            "section_11_issued": True,
            "consent_percentage": 64.0,
            "litigation_cases": 34,
            "pending_mutation_pct": 22.5,
            "environmental_clearance_status": "Approved",
            "forest_land_pct": 8.5,
            "rr_package_status": "Approved",
            "estimated_duration_months": 30,
            "elapsed_months": 22,
            "circle_rate_per_hectare": 14_500_000.0,
            "compensation_per_hectare": 17_400_000.0,
            "disbursed_compensation_per_hectare": 13_200_000.0,
            "wildlife_corridor_km": 4.8,
            "agricultural_land_pct": 74.0,
            "near_water_body": True,
            "pollution_risk_level": "Medium",
        },
        {
            "project_code": "NHSRCL-MAH-03",
            "name": "Mumbai-Ahmedabad High-Speed Rail (Palghar-Thane Section)",
            "description": (
                "Elevated and tunnelled bullet train alignment traversing ecologically sensitive "
                "creeks, mangroves, and Tungareshwar wildlife buffer in Palghar and Thane."
            ),
            "state": "Maharashtra",
            "district": "Palghar",
            "project_type": "High-Speed Rail",
            "implementing_agency": "NHSRCL (National High Speed Rail Corp.)",
            "status": "Under Litigation",
            "area_hectares": 640.0,
            "acquired_hectares": 495.0,
            "affected_families": 2760,
            "sia_completed": True,
            "sia_skipped": False,
            "section_11_issued": True,
            "consent_percentage": 58.0,
            "litigation_cases": 47,
            "pending_mutation_pct": 18.0,
            "environmental_clearance_status": "Stage-1 Forest Clearance",
            "forest_land_pct": 29.0,
            "rr_package_status": "Delayed",
            "estimated_duration_months": 36,
            "elapsed_months": 31,
            "circle_rate_per_hectare": 9_800_000.0,
            "compensation_per_hectare": 11_760_000.0,
            "disbursed_compensation_per_hectare": 9_950_000.0,
            "wildlife_corridor_km": 1.6,
            "agricultural_land_pct": 44.0,
            "near_water_body": True,
            "pollution_risk_level": "High",
        },
        {
            "project_code": "MH-SHAKTI-04",
            "name": "Nagpur-Goa Shaktipeeth Expressway (Kolhapur-Sangli Stretch)",
            "description": (
                "802-km greenfield religious and freight expressway passing through highly "
                "fertile sugarcane and multi-crop agricultural belts of Western Maharashtra."
            ),
            "state": "Maharashtra",
            "district": "Kolhapur",
            "project_type": "Expressway",
            "implementing_agency": "MSRDC",
            "status": "SIA Stage",
            "area_hectares": 2650.0,
            "acquired_hectares": 310.0,
            "affected_families": 6420,
            "sia_completed": False,
            "sia_skipped": True,
            "section_11_issued": False,
            "consent_percentage": 31.0,
            "litigation_cases": 68,
            "pending_mutation_pct": 38.0,
            "environmental_clearance_status": "Pending",
            "forest_land_pct": 14.0,
            "rr_package_status": "Draft",
            "estimated_duration_months": 36,
            "elapsed_months": 14,
            "circle_rate_per_hectare": 6_200_000.0,
            "compensation_per_hectare": 5_800_000.0,
            "disbursed_compensation_per_hectare": 1_200_000.0,
            "wildlife_corridor_km": 2.4,
            "agricultural_land_pct": 89.0,
            "near_water_body": True,
            "pollution_risk_level": "High",
        },
        {
            "project_code": "GJ-DMIC-05",
            "name": "Delhi-Mumbai Industrial Corridor (Dholera-Bharuch Node)",
            "description": (
                "Planned trunk infrastructure and logistics park along the Western DFC "
                "utilizing largely saline wasteland and consolidated non-agricultural parcels."
            ),
            "state": "Gujarat",
            "district": "Bharuch",
            "project_type": "Industrial Corridor",
            "implementing_agency": "NICDC / GIDC",
            "status": "Completed",
            "area_hectares": 1150.0,
            "acquired_hectares": 1120.0,
            "affected_families": 490,
            "sia_completed": True,
            "sia_skipped": False,
            "section_11_issued": True,
            "consent_percentage": 91.0,
            "litigation_cases": 2,
            "pending_mutation_pct": 4.5,
            "environmental_clearance_status": "Approved",
            "forest_land_pct": 1.0,
            "rr_package_status": "Disbursed",
            "estimated_duration_months": 20,
            "elapsed_months": 19,
            "circle_rate_per_hectare": 3_600_000.0,
            "compensation_per_hectare": 4_140_000.0,
            "disbursed_compensation_per_hectare": 4_140_000.0,
            "wildlife_corridor_km": 14.2,
            "agricultural_land_pct": 18.0,
            "near_water_body": False,
            "pollution_risk_level": "Low",
        },
        {
            "project_code": "KA-BSRP-06",
            "name": "Bengaluru Suburban Rail (Corridor-2 Mallige Line)",
            "description": (
                "25-km urban rail transit corridor linking Baiyappanahalli to Chikkabanavara; "
                "high-value urban commercial parcels under valuation audit review."
            ),
            "state": "Karnataka",
            "district": "Bengaluru Urban",
            "project_type": "Metro Rail",
            "implementing_agency": "K-RIDE (Rail Infrastructure Development Co.)",
            "status": "Award Declared",
            "area_hectares": 185.0,
            "acquired_hectares": 132.0,
            "affected_families": 1180,
            "sia_completed": True,
            "sia_skipped": False,
            "section_11_issued": True,
            "consent_percentage": 76.0,
            "litigation_cases": 18,
            "pending_mutation_pct": 14.0,
            "environmental_clearance_status": "Not Required",
            "forest_land_pct": 0.0,
            "rr_package_status": "Approved",
            "estimated_duration_months": 24,
            "elapsed_months": 17,
            "circle_rate_per_hectare": 48_000_000.0,
            "compensation_per_hectare": 69_600_000.0,
            "disbursed_compensation_per_hectare": 51_000_000.0,
            "wildlife_corridor_km": 12.5,
            "agricultural_land_pct": 6.0,
            "near_water_body": False,
            "pollution_risk_level": "Low",
        },
        {
            "project_code": "TN-CBE-07",
            "name": "Chennai-Bengaluru Expressway (Sriperumbudur-Walajah Stretch)",
            "description": (
                "8-lane greenfield expressway traversing industrial manufacturing belts and "
                "historic tank-irrigation cascades in Kanchipuram and Ranipet districts."
            ),
            "state": "Tamil Nadu",
            "district": "Kanchipuram",
            "project_type": "Expressway",
            "implementing_agency": "NHAI",
            "status": "Disbursement",
            "area_hectares": 920.0,
            "acquired_hectares": 790.0,
            "affected_families": 1640,
            "sia_completed": True,
            "sia_skipped": False,
            "section_11_issued": True,
            "consent_percentage": 80.5,
            "litigation_cases": 11,
            "pending_mutation_pct": 9.0,
            "environmental_clearance_status": "Approved",
            "forest_land_pct": 3.5,
            "rr_package_status": "Disbursed",
            "estimated_duration_months": 22,
            "elapsed_months": 18,
            "circle_rate_per_hectare": 7_500_000.0,
            "compensation_per_hectare": 8_625_000.0,
            "disbursed_compensation_per_hectare": 8_400_000.0,
            "wildlife_corridor_km": 8.0,
            "agricultural_land_pct": 48.0,
            "near_water_body": True,
            "pollution_risk_level": "Medium",
        },
        {
            "project_code": "UP-NIA-08",
            "name": "Noida International Airport Jewar (Phase 2 Aviation Hub)",
            "description": (
                "Expansion of greenfield international aviation and MRO hub requiring "
                "acquisition of multi-village agrarian land in Gautam Buddha Nagar."
            ),
            "state": "Uttar Pradesh",
            "district": "Gautam Buddha Nagar",
            "project_type": "Airport",
            "implementing_agency": "YEIDA / NIAL",
            "status": "Disbursement",
            "area_hectares": 1365.0,
            "acquired_hectares": 1110.0,
            "affected_families": 3120,
            "sia_completed": True,
            "sia_skipped": False,
            "section_11_issued": True,
            "consent_percentage": 78.0,
            "litigation_cases": 16,
            "pending_mutation_pct": 12.0,
            "environmental_clearance_status": "Approved",
            "forest_land_pct": 0.5,
            "rr_package_status": "Approved",
            "estimated_duration_months": 24,
            "elapsed_months": 16,
            "circle_rate_per_hectare": 12_000_000.0,
            "compensation_per_hectare": 16_800_000.0,
            "disbursed_compensation_per_hectare": 15_900_000.0,
            "wildlife_corridor_km": 11.5,
            "agricultural_land_pct": 81.0,
            "near_water_body": False,
            "pollution_risk_level": "High",
        },
        {
            "project_code": "UP-GANGA-09",
            "name": "Ganga Expressway (Unnao-Rae Bareli Package IV)",
            "description": (
                "594-km expressway segment bordering alluvial plains and seasonal tributaries "
                "of the Ganga basin with extensive agricultural holdings."
            ),
            "state": "Uttar Pradesh",
            "district": "Unnao",
            "project_type": "Expressway",
            "implementing_agency": "UPEIDA",
            "status": "Award Declared",
            "area_hectares": 1540.0,
            "acquired_hectares": 1340.0,
            "affected_families": 2890,
            "sia_completed": True,
            "sia_skipped": False,
            "section_11_issued": True,
            "consent_percentage": 84.0,
            "litigation_cases": 14,
            "pending_mutation_pct": 16.5,
            "environmental_clearance_status": "Approved",
            "forest_land_pct": 2.0,
            "rr_package_status": "Disbursed",
            "estimated_duration_months": 24,
            "elapsed_months": 21,
            "circle_rate_per_hectare": 2_800_000.0,
            "compensation_per_hectare": 3_220_000.0,
            "disbursed_compensation_per_hectare": 3_050_000.0,
            "wildlife_corridor_km": 5.6,
            "agricultural_land_pct": 76.0,
            "near_water_body": True,
            "pollution_risk_level": "Medium",
        },
        {
            "project_code": "MH-VADH-10",
            "name": "Vadhavan Deep-Water Port Rail & Road Connectivity",
            "description": (
                "Dedicated freight rail spur and 8-lane port access highway crossing coastal "
                "CRZ zones, fishing settlements, and Dahanu eco-sensitive buffer."
            ),
            "state": "Maharashtra",
            "district": "Palghar",
            "project_type": "Port Connectivity",
            "implementing_agency": "JNPA / NHAI",
            "status": "Section 11",
            "area_hectares": 780.0,
            "acquired_hectares": 195.0,
            "affected_families": 2430,
            "sia_completed": False,
            "sia_skipped": False,
            "section_11_issued": True,
            "consent_percentage": 46.0,
            "litigation_cases": 41,
            "pending_mutation_pct": 27.0,
            "environmental_clearance_status": "Pending",
            "forest_land_pct": 21.0,
            "rr_package_status": "Draft",
            "estimated_duration_months": 32,
            "elapsed_months": 12,
            "circle_rate_per_hectare": 5_400_000.0,
            "compensation_per_hectare": 6_210_000.0,
            "disbursed_compensation_per_hectare": 2_400_000.0,
            "wildlife_corridor_km": 1.2,
            "agricultural_land_pct": 38.0,
            "near_water_body": True,
            "pollution_risk_level": "High",
        },
        {
            "project_code": "KL-KMRL-11",
            "name": "Kochi Metro Phase II (Kakkanad Infopark Pink Line)",
            "description": (
                "11.2-km urban transit extension with structured negotiated purchase and high "
                "citizen stakeholder participation across Ernakulam IT corridors."
            ),
            "state": "Kerala",
            "district": "Ernakulam",
            "project_type": "Metro Rail",
            "implementing_agency": "KMRL (Kochi Metro Rail Ltd.)",
            "status": "Disbursement",
            "area_hectares": 48.0,
            "acquired_hectares": 44.0,
            "affected_families": 310,
            "sia_completed": True,
            "sia_skipped": False,
            "section_11_issued": True,
            "consent_percentage": 92.0,
            "litigation_cases": 3,
            "pending_mutation_pct": 3.0,
            "environmental_clearance_status": "Approved",
            "forest_land_pct": 0.0,
            "rr_package_status": "Disbursed",
            "estimated_duration_months": 18,
            "elapsed_months": 15,
            "circle_rate_per_hectare": 32_000_000.0,
            "compensation_per_hectare": 36_800_000.0,
            "disbursed_compensation_per_hectare": 35_900_000.0,
            "wildlife_corridor_km": 16.0,
            "agricultural_land_pct": 12.0,
            "near_water_body": False,
            "pollution_risk_level": "Low",
        },
        {
            "project_code": "MP-BPL-12",
            "name": "Bhopal-Indore Greenfield Logistics & Expressway Corridor",
            "description": (
                "146-km high-speed logistics corridor connecting Bhopal and Indore industrial "
                "clusters; flagged for missing SIA audit and below-circle-rate compensation awards."
            ),
            "state": "Madhya Pradesh",
            "district": "Sehore",
            "project_type": "Expressway",
            "implementing_agency": "MPRDC / NHAI",
            "status": "Under Litigation",
            "area_hectares": 1280.0,
            "acquired_hectares": 410.0,
            "affected_families": 2680,
            "sia_completed": False,
            "sia_skipped": True,
            "section_11_issued": True,
            "consent_percentage": 42.0,
            "litigation_cases": 52,
            "pending_mutation_pct": 31.0,
            "environmental_clearance_status": "Pending",
            "forest_land_pct": 16.5,
            "rr_package_status": "Delayed",
            "estimated_duration_months": 28,
            "elapsed_months": 20,
            "circle_rate_per_hectare": 3_200_000.0,
            "compensation_per_hectare": 1_950_000.0,
            "disbursed_compensation_per_hectare": 980_000.0,
            "wildlife_corridor_km": 2.7,
            "agricultural_land_pct": 71.0,
            "near_water_body": False,
            "pollution_risk_level": "Medium",
        },
    ]


def seed_database(db: Session) -> None:
    """Seed initial demo users, 12 Indian projects, grievances, model metadata, and audit chain."""
    from anti_corruption import create_audit_log, evaluate_valuation_anomaly
    from auth import hash_password
    from eco_health import compute_eco_health
    from ml_engine import get_model_metrics, predict_project_risk
    from models import AuditLog, Grievance, ModelMetadata, Project, User

    if db.query(User).count() == 0:
        demo_users = [
            User(
                name="Dr. Rajesh Kulkarni (IAS)",
                email="admin@landpulse.gov.in",
                hashed_password=hash_password("Admin@123"),
                role="admin",
                department="Ministry of Road Transport & Revenue Governance",
                designation="Principal Secretary & System Administrator",
                phone="+91-9820112233",
                district="Mumbai",
                is_active=True,
            ),
            User(
                name="Priya Deshmukh",
                email="officer@landpulse.gov.in",
                hashed_password=hash_password("Officer@123"),
                role="officer",
                department="State Land Acquisition & R&R Authority",
                designation="Competent Authority (Land Acquisition)",
                phone="+91-9823445566",
                district="Pune",
                is_active=True,
            ),
            User(
                name="Anand Patil",
                email="public@landpulse.gov.in",
                hashed_password=hash_password("Public@123"),
                role="public",
                department="Citizen Portal",
                designation="Affected Landowner & Citizen Observer",
                phone="+91-9765001122",
                district="Kolhapur",
                is_active=True,
            ),
        ]
        db.add_all(demo_users)
        db.commit()

    admin_user = db.query(User).filter(User.role == "admin").first()
    officer_user = db.query(User).filter(User.role == "officer").first()
    public_user = db.query(User).filter(User.role == "public").first()

    if db.query(ModelMetadata).count() == 0:
        metrics = get_model_metrics()
        meta = ModelMetadata(
            model_name=metrics["model_name"],
            version=metrics["version"],
            algorithm=metrics["algorithm"],
            training_samples=metrics["training_samples"],
            features_count=metrics["features_count"],
            feature_names_json=metrics["feature_names_json"],
            accuracy=metrics["accuracy"],
            f1_score=metrics["f1_score"],
            roc_auc=metrics["roc_auc"],
            mae_months=metrics["mae_months"],
            rmse_months=metrics["rmse_months"],
            r2_score=metrics["r2_score"],
            dataset_source=metrics["dataset_source"],
            trained_by="system@landpulse.gov.in",
            is_active=True,
        )
        db.add(meta)
        db.commit()

    if db.query(AuditLog).count() == 0:
        create_audit_log(
            db=db,
            user_role="system",
            action="AUDIT_CHAIN_INITIALIZED",
            details="Initialized LandPulse AI SHA-256 tamper-evident governance ledger.",
            project_id=None,
            user_id=admin_user.id if admin_user else None,
            user_email=admin_user.email if admin_user else "system@landpulse.gov.in",
        )

    if db.query(Project).count() == 0:
        for item in _seeded_projects_data():
            anomaly = evaluate_valuation_anomaly(
                circle_rate_per_hectare=item["circle_rate_per_hectare"],
                compensation_per_hectare=item["compensation_per_hectare"],
                sia_skipped=item["sia_skipped"],
                sia_completed=item["sia_completed"],
            )
            eco = compute_eco_health(item)
            ml_pred = predict_project_risk(item)

            total_comp_crores = round(
                (item["area_hectares"] * item["compensation_per_hectare"]) / 1e7, 2
            )
            disbursed_crores = round(
                (item["acquired_hectares"] * item["disbursed_compensation_per_hectare"]) / 1e7, 2
            )

            project = Project(
                **item,
                total_compensation_crores=total_comp_crores,
                disbursed_crores=disbursed_crores,
                deviation_pct=anomaly["deviation_pct"],
                corruption_flag=anomaly["corruption_flag"],
                anomaly_reason=anomaly["anomaly_reason"],
                risk_score=ml_pred["risk_score"],
                delay_probability=ml_pred["delay_probability"],
                predicted_delay_months=ml_pred["predicted_delay_months"],
                eco_sustainability_score=eco["eco_sustainability_score"],
                eco_verdict=eco["sustainability_verdict"],
                created_by=officer_user.id if officer_user else None,
            )
            db.add(project)
            db.commit()
            db.refresh(project)

            create_audit_log(
                db=db,
                user_role="officer",
                action="PROJECT_SEEDED",
                details=(
                    f"Seeded {project.project_code} ({project.name}); "
                    f"risk_score={project.risk_score}, corruption_flag={project.corruption_flag}"
                ),
                project_id=project.id,
                user_id=officer_user.id if officer_user else None,
                user_email=officer_user.email if officer_user else None,
            )

    if db.query(Grievance).count() == 0:
        projects_by_code = {p.project_code: p for p in db.query(Project).all()}
        now = datetime.now(timezone.utc)
        seed_grievances = [
            {
                "tracking_code": "GRV-2026-001",
                "project_id": projects_by_code.get("MH-SHAKTI-04").id if projects_by_code.get("MH-SHAKTI-04") else None,
                "user_id": public_user.id if public_user else None,
                "complainant_name": "Anand Patil",
                "complainant_email": "public@landpulse.gov.in",
                "complainant_phone": "+91-9765001122",
                "category": "Skipped SIA / Consent",
                "title": "Mandatory Social Impact Assessment bypassed in Shirol taluka",
                "description": (
                    "Gram Sabha consultation under RFCTLARR Section 4 was not conducted before "
                    "survey pegs were placed on irrigated sugarcane plots."
                ),
                "priority": "Critical",
                "status": "Investigating",
                "assigned_officer_id": officer_user.id if officer_user else None,
                "resolution_notes": "Joint District Collector and SIA unit inspection scheduled.",
            },
            {
                "tracking_code": "GRV-2026-002",
                "project_id": projects_by_code.get("MP-BPL-12").id if projects_by_code.get("MP-BPL-12") else None,
                "user_id": public_user.id if public_user else None,
                "complainant_name": "Rameshwar Verma",
                "complainant_email": "rameshwar.verma@example.in",
                "complainant_phone": "+91-9425008811",
                "category": "Compensation Dispute",
                "title": "Award declared 39% below Sehore Circle Rate",
                "description": (
                    "Declared compensation of INR 19.5 Lakh/ha fails to apply Section 26 "
                    "market value multiplier and contradicts the district Circle Rate of 32 Lakh/ha."
                ),
                "priority": "Critical",
                "status": "Escalated",
                "assigned_officer_id": officer_user.id if officer_user else None,
                "resolution_notes": "Referred to LARR Authority for Section 26 valuation recalculation.",
            },
            {
                "tracking_code": "GRV-2026-003",
                "project_id": projects_by_code.get("NHSRCL-MAH-03").id if projects_by_code.get("NHSRCL-MAH-03") else None,
                "user_id": None,
                "complainant_name": "Meenakshi Warli",
                "complainant_email": "m.warli@example.in",
                "complainant_phone": "+91-9892114455",
                "category": "Environmental / Water Impact",
                "title": "Mangrove creek obstruction and noise near Tungareshwar buffer",
                "description": (
                    "Piling activities within 1.6 km of the wildlife buffer require acoustic barriers "
                    "and silt curtains to prevent tidal creek choking."
                ),
                "priority": "High",
                "status": "Under Review",
                "assigned_officer_id": officer_user.id if officer_user else None,
                "resolution_notes": "Awaiting MoEFCC regional compliance verification report.",
            },
            {
                "tracking_code": "GRV-2026-004",
                "project_id": projects_by_code.get("KA-BSRP-06").id if projects_by_code.get("KA-BSRP-06") else None,
                "user_id": None,
                "complainant_name": "Suresh Gowda",
                "complainant_email": "sgowda@example.in",
                "complainant_phone": "+91-9845099887",
                "category": "Corruption / Bribery Allegation",
                "title": "Unexplained +45% compensation markup on specific commercial survey numbers",
                "description": (
                    "Requesting anti-corruption audit of valuation disparity between adjacent "
                    "commercial plots along Mallige corridor."
                ),
                "priority": "High",
                "status": "Investigating",
                "assigned_officer_id": admin_user.id if admin_user else None,
                "resolution_notes": "Flagged automatically by LandPulse Valuation Anomaly Detector.",
            },
            {
                "tracking_code": "GRV-2026-005",
                "project_id": projects_by_code.get("MH-PORR-01").id if projects_by_code.get("MH-PORR-01") else None,
                "user_id": public_user.id if public_user else None,
                "complainant_name": "Anand Patil",
                "complainant_email": "public@landpulse.gov.in",
                "complainant_phone": "+91-9765001122",
                "category": "Land Record / 7-12 Mismatch",
                "title": "Pending 7/12 heirship mutation stalling compensation disbursement",
                "description": (
                    "Family partition mutation has been pending at Talathi office for 5 months, "
                    "blocking approved R&R payout."
                ),
                "priority": "Medium",
                "status": "Submitted",
                "assigned_officer_id": officer_user.id if officer_user else None,
                "resolution_notes": None,
            },
            {
                "tracking_code": "GRV-2026-006",
                "project_id": projects_by_code.get("GJ-DMIC-05").id if projects_by_code.get("GJ-DMIC-05") else None,
                "user_id": None,
                "complainant_name": "Harshadbhai Patel",
                "complainant_email": "h.patel@example.in",
                "complainant_phone": "+91-9825012345",
                "category": "R&R Entitlement",
                "title": "Skill training allowance release confirmation",
                "description": "Confirming R&R employment grant credit after full parcel handover.",
                "priority": "Low",
                "status": "Resolved",
                "assigned_officer_id": officer_user.id if officer_user else None,
                "resolution_notes": "Verified DBT transfer completed on PFMS.",
                "resolved_at": now,
            },
        ]
        for grv_data in seed_grievances:
            grv = Grievance(**grv_data)
            db.add(grv)
            db.commit()
            db.refresh(grv)
            create_audit_log(
                db=db,
                user_role="public" if grv.user_id else "officer",
                action="GRIEVANCE_SEEDED",
                details=f"Seeded grievance {grv.tracking_code} ({grv.category}) - {grv.status}",
                project_id=grv.project_id,
                user_id=grv.user_id,
                user_email=grv.complainant_email,
            )

    logger.info("LandPulse AI database initialization and seed completed.")
