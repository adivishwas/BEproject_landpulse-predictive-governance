"""
Anti-Corruption & Transparency Engine for LandPulse AI:
1. SHA-256 Tamper-Evident Audit Chain
2. Valuation Anomaly Detector (>30% Circle Rate deviation or skipped SIA)
3. Public Transparency Ledger builder
"""

from __future__ import annotations

import hashlib
from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy.orm import Session

GENESIS_HASH = "0" * 64


def compute_audit_hash(
    prev_hash: str,
    timestamp: str,
    user_role: str,
    action: str,
    project_id: Optional[int],
    details: str,
) -> str:
    """
    Compute deterministic SHA-256 digest over:
    (previous_hash + timestamp + user_role + action + project_id + details).
    """
    pid_str = str(project_id) if project_id is not None else "NONE"
    payload = f"{prev_hash}|{timestamp}|{user_role}|{action}|{pid_str}|{details}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def create_audit_log(
    db: Session,
    user_role: str,
    action: str,
    details: str,
    project_id: Optional[int] = None,
    user_id: Optional[int] = None,
    user_email: Optional[str] = None,
) -> Any:
    """Append a tamper-evident audit entry linked to the previous record's SHA-256 hash."""
    from models import AuditLog

    latest = db.query(AuditLog).order_by(AuditLog.id.desc()).first()
    prev_hash = latest.record_hash if latest else GENESIS_HASH
    timestamp = datetime.now(timezone.utc).isoformat()

    record_hash = compute_audit_hash(
        prev_hash=prev_hash,
        timestamp=timestamp,
        user_role=user_role,
        action=action,
        project_id=project_id,
        details=details,
    )

    entry = AuditLog(
        timestamp=timestamp,
        user_id=user_id,
        user_email=user_email,
        user_role=user_role,
        action=action,
        project_id=project_id,
        details=details,
        prev_hash=prev_hash,
        record_hash=record_hash,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def verify_audit_chain(db: Session) -> dict[str, Any]:
    """Recompute the entire SHA-256 chain across audit_logs to detect any tampering or gaps."""
    from models import AuditLog

    logs = db.query(AuditLog).order_by(AuditLog.id.asc()).all()
    if not logs:
        return {
            "valid": True,
            "checked_records": 0,
            "broken_at_id": None,
            "latest_hash": GENESIS_HASH,
            "message": "Audit ledger is empty; genesis integrity verified.",
        }

    expected_prev_hash = GENESIS_HASH
    checked = 0

    for row in logs:
        checked += 1
        if row.prev_hash != expected_prev_hash:
            return {
                "valid": False,
                "checked_records": checked,
                "broken_at_id": row.id,
                "latest_hash": expected_prev_hash,
                "message": (
                    f"Chain linkage broken at audit_log id={row.id}: "
                    f"stored prev_hash does not match preceding record_hash."
                ),
            }

        recomputed = compute_audit_hash(
            prev_hash=row.prev_hash,
            timestamp=row.timestamp,
            user_role=row.user_role,
            action=row.action,
            project_id=row.project_id,
            details=row.details,
        )
        if row.record_hash != recomputed:
            return {
                "valid": False,
                "checked_records": checked,
                "broken_at_id": row.id,
                "latest_hash": row.prev_hash,
                "message": (
                    f"Hash mismatch detected at audit_log id={row.id}: "
                    f"record content appears modified after creation."
                ),
            }

        expected_prev_hash = row.record_hash

    return {
        "valid": True,
        "checked_records": checked,
        "broken_at_id": None,
        "latest_hash": expected_prev_hash,
        "message": f"All {checked} audit log entries passed SHA-256 tamper-evidence verification.",
    }


def evaluate_valuation_anomaly(
    circle_rate_per_hectare: float,
    compensation_per_hectare: float,
    sia_skipped: bool,
    sia_completed: bool = True,
) -> dict[str, Any]:
    """
    Compare compensation_per_hectare against district circle_rate_per_hectare and
    check SIA procedural compliance. Flags >30% upward/downward deviation or skipped SIA.
    """
    reasons: list[str] = []

    if circle_rate_per_hectare <= 0:
        deviation_pct = 0.0
        reasons.append("Invalid or missing district Circle Rate (<= 0 INR/ha).")
    else:
        deviation_pct = round(
            ((compensation_per_hectare - circle_rate_per_hectare) / circle_rate_per_hectare) * 100.0,
            2,
        )

    if deviation_pct > 30.0:
        reasons.append(
            f"Upward valuation anomaly (+{deviation_pct:.1f}% above district Circle Rate, exceeding +30% threshold) — "
            "requires vigilance & CAG rate-parity audit for potential award inflation."
        )
    elif deviation_pct < -30.0:
        reasons.append(
            f"Downward valuation anomaly ({deviation_pct:.1f}% below district Circle Rate, exceeding -30% threshold) — "
            "indicates potential coercive under-compensation violating RFCTLARR Section 26."
        )

    if sia_skipped:
        reasons.append(
            "Procedural governance violation: Mandatory Social Impact Assessment (RFCTLARR Sec 4 SIA) stage marked skipped."
        )
    elif not sia_completed and deviation_pct < -20.0:
        reasons.append(
            "Incomplete SIA paired with depressed valuation requires District Collector review."
        )

    corruption_flag = bool(abs(deviation_pct) > 30.0 or sia_skipped)
    anomaly_reason = "; ".join(reasons) if reasons else None

    return {
        "deviation_pct": deviation_pct,
        "corruption_flag": corruption_flag,
        "anomaly_reason": anomaly_reason if corruption_flag else None,
    }


def build_public_ledger(projects: list[Any]) -> dict[str, Any]:
    """Build citizen-safe district Circle Rate vs Approved & Disbursed compensation ledger."""
    records: list[dict[str, Any]] = []
    flagged_count = 0
    total_approved_cr = 0.0
    total_disbursed_cr = 0.0
    deviations: list[float] = []

    for proj in projects:
        if proj.corruption_flag:
            flagged_count += 1
        deviations.append(float(proj.deviation_pct))
        total_approved_cr += float(proj.total_compensation_crores)
        total_disbursed_cr += float(proj.disbursed_crores)

        if proj.compensation_per_hectare > 0:
            disbursed_ratio = round(
                min(100.0, (proj.disbursed_compensation_per_hectare / proj.compensation_per_hectare) * 100.0),
                1,
            )
        else:
            disbursed_ratio = 0.0

        records.append(
            {
                "project_id": proj.id,
                "project_code": proj.project_code,
                "project_name": proj.name,
                "state": proj.state,
                "district": proj.district,
                "project_type": proj.project_type,
                "status": proj.status,
                "area_hectares": proj.area_hectares,
                "acquired_hectares": proj.acquired_hectares,
                "circle_rate_per_hectare": proj.circle_rate_per_hectare,
                "approved_compensation_per_hectare": proj.compensation_per_hectare,
                "disbursed_compensation_per_hectare": proj.disbursed_compensation_per_hectare,
                "deviation_pct": proj.deviation_pct,
                "disbursement_ratio_pct": disbursed_ratio,
                "sia_completed": proj.sia_completed,
                "sia_skipped": proj.sia_skipped,
                "corruption_flag": proj.corruption_flag,
                "anomaly_reason": proj.anomaly_reason,
                "updated_at": proj.updated_at,
            }
        )

    avg_dev = round(sum(deviations) / len(deviations), 2) if deviations else 0.0
    return {
        "total_projects": len(records),
        "flagged_projects": flagged_count,
        "avg_deviation_pct": avg_dev,
        "total_approved_crores": round(total_approved_cr, 2),
        "total_disbursed_crores": round(total_disbursed_cr, 2),
        "records": records,
    }
