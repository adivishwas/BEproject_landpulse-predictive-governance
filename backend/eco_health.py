"""
Eco-Health & Sustainability Advisor engine for LandPulse AI.
Evaluates wildlife corridors, agricultural footprint, water body proximity, and pollution risk.
"""

from __future__ import annotations

from typing import Any


def _get_field(source: Any, name: str, default: Any = None) -> Any:
    if isinstance(source, dict):
        return source.get(name, default)
    return getattr(source, name, default)


def compute_eco_health(project: Any) -> dict[str, Any]:
    """
    Compute Eco-Sustainability Score (0-100), Nature Sustainability Verdict,
    structured wildlife/human/agricultural impact assessments, and officer advisories.
    """
    wildlife_km = float(_get_field(project, "wildlife_corridor_km", 10.0) or 0.0)
    agri_pct = float(_get_field(project, "agricultural_land_pct", 0.0) or 0.0)
    near_water = bool(_get_field(project, "near_water_body", False))
    pollution = str(_get_field(project, "pollution_risk_level", "Low") or "Low").strip().capitalize()
    if pollution not in {"Low", "Medium", "High"}:
        pollution = "Medium"

    score = 100.0
    advisories: list[str] = []

    # 1. Animal / Wildlife Impact
    wildlife_interventions: list[str] = []
    if wildlife_km < 1.0:
        score -= 36.0
        wildlife_severity = "Critical"
        wildlife_summary = (
            f"Alignment lies within {wildlife_km:.1f} km of an active wildlife corridor, posing severe "
            "habitat fragmentation, roadkill, and human-wildlife conflict risks."
        )
        wildlife_interventions.extend(
            [
                "Mandate elevated wildlife overpasses / box underpasses every 1.5 km per WII guidelines.",
                "Install 4m acoustic & light-shield noise barriers along corridor boundaries.",
                "Enforce zero night-time heavy machinery operation (6 PM - 6 AM) and NBWL Standing Committee clearance.",
            ]
        )
    elif wildlife_km < 3.0:
        score -= 24.0
        wildlife_severity = "High"
        wildlife_summary = (
            f"Project boundary is {wildlife_km:.1f} km from a sensitive wildlife movement corridor (<3 km threshold), "
            "requiring mandatory structural mitigation."
        )
        wildlife_interventions.extend(
            [
                "Mandate dedicated wildlife underpasses/culverts and acoustic noise barriers along sensitive stretches.",
                "Deploy chain-link funnel fencing and speed-calming eco-bridges.",
                "Conduct quarterly camera-trap wildlife movement monitoring with State Forest Department.",
            ]
        )
    elif wildlife_km < 7.0:
        score -= 10.0
        wildlife_severity = "Moderate"
        wildlife_summary = (
            f"Wildlife corridor is {wildlife_km:.1f} km away (eco-sensitive buffer periphery); moderate acoustic "
            "disturbance expected during construction."
        )
        wildlife_interventions.extend(
            [
                "Maintain vegetative green-belt buffer along corridor-facing edge.",
                "Monitor construction noise levels below 55 dB(A) during breeding seasons.",
            ]
        )
    else:
        wildlife_severity = "Low"
        wildlife_summary = (
            f"Corridor lies {wildlife_km:.1f} km from notified wildlife habitats; minimal direct fragmentation risk."
        )
        wildlife_interventions.append("Maintain standard avenue plantation and native species compensatory planting.")

    # 2. Human Health & Water Impact
    human_interventions: list[str] = []
    if pollution == "High":
        score -= 22.0
    elif pollution == "Medium":
        score -= 11.0

    if near_water:
        score -= 18.0

    if pollution == "High" and near_water:
        human_severity = "Critical"
        human_summary = (
            "High dust/emission risk combined with proximity to surface water bodies creates acute respiratory (PM2.5/PM10) "
            "and drinking-water contamination hazards for nearby settlements."
        )
    elif pollution == "High" or (pollution == "Medium" and near_water):
        human_severity = "High"
        human_summary = (
            "Elevated air/noise pollution or riparian buffer proximity poses direct respiratory, acoustic, and "
            "surface-runoff health risks to adjacent rural/urban habitations."
        )
    elif pollution == "Medium" or near_water:
        human_severity = "Moderate"
        human_summary = (
            "Moderate construction particulate emissions or nearby water-body exposure requires structured runoff and "
            "dust suppression controls."
        )
    else:
        human_severity = "Low"
        human_summary = (
            "Low air/noise hazard profile and no immediate surface water overlap; standard CPCB dust norms apply."
        )

    if pollution in {"High", "Medium"}:
        human_interventions.extend(
            [
                "Mandate continuous real-time AQI (PM2.5/PM10) monitoring stations with automated water-sprinkler misting.",
                "Enforce minimum 50m-100m residential dust & acoustic buffer zones near schools and clinics.",
                "Require tarpaulin-covered haulage trucks, wheel-washing bays, and low-noise piling equipment.",
            ]
        )
    if near_water:
        human_interventions.extend(
            [
                "Mandate silt traps, oil-water separators, and storm-water runoff retention bunds along water body margins.",
                "Prohibit spoil dumping or batching plants within 100m of high-flood-level (HFL) riparian zones.",
                "Conduct monthly TDS, turbidity, and heavy-metal water quality testing for downstream village wells.",
            ]
        )
    if not human_interventions:
        human_interventions.append("Maintain baseline CPCB ambient air quality logs and construction worker PPE protocols.")

    # 3. Agricultural & Soil Sustainability Impact
    agri_interventions: list[str] = []
    if agri_pct > 75.0:
        score -= 24.0
        agri_severity = "Critical"
        agri_summary = (
            f"{agri_pct:.1f}% of required land is active/multi-crop farmland, threatening local food security "
            "and triggering RFCTLARR Section 10 multi-crop acquisition restrictions."
        )
        agri_interventions.extend(
            [
                "Invoke RFCTLARR Section 10 audit: justify exceptional necessity or shift alignment toward barren parcels.",
                "Preserve excavated fertile topsoil (top 30cm) for redistribution to local farming cooperatives.",
                "Construct uninterrupted cross-drainage and micro-irrigation siphons so remaining farmlands stay irrigated.",
            ]
        )
    elif agri_pct >= 50.0:
        score -= 15.0
        agri_severity = "High"
        agri_summary = (
            f"{agri_pct:.1f}% agricultural land share indicates substantial agrarian livelihood impact and "
            "soil-sealing loss."
        )
        agri_interventions.extend(
            [
                "Restore severed field channels and farm-access service roads on both sides of the corridor.",
                "Pair monetary compensation with agricultural livelihood skill & non-farm R&R grants.",
            ]
        )
    elif agri_pct >= 25.0:
        score -= 7.0
        agri_severity = "Moderate"
        agri_summary = f"Moderate {agri_pct:.1f}% agricultural land conversion; manageable with drainage safeguards."
        agri_interventions.append("Maintain natural watershed drainage culverts across agricultural holdings.")
    else:
        agri_severity = "Low"
        agri_summary = f"Only {agri_pct:.1f}% agricultural land affected; alignment predominantly utilizes non-crop parcels."
        agri_interventions.append("Proceed with standard topsoil erosion bunds during earthworks.")

    eco_score = round(max(0.0, min(100.0, score)), 1)

    # Determine Nature Sustainability Verdict
    if eco_score < 40.0 or (wildlife_km < 1.5 and pollution == "High" and near_water):
        verdict = "Unsustainable - Realignment Recommended"
    elif eco_score < 70.0 or wildlife_km < 3.0 or near_water or pollution == "High" or agri_pct > 70.0:
        verdict = "Needs Mitigation"
    else:
        verdict = "Sustainable"

    # Build prioritized officer advisories
    if verdict == "Unsustainable - Realignment Recommended":
        advisories.append(
            "MANDATORY REALIGNMENT REVIEW: Score indicates severe ecological conflict; convene MoEFCC/NBWL & "
            "District Collector joint committee to evaluate alternative corridor geometry before Section 19 declaration."
        )
    if wildlife_km < 3.0:
        advisories.append(
            f"Wildlife Buffer (<3 km at {wildlife_km:.1f} km): Mandate wildlife underpasses, noise barriers, and NBWL approval."
        )
    if near_water:
        advisories.append(
            "Water Body Proximity: Mandate zero-discharge runoff interceptors, silt traps, and State Wetland Authority NOC."
        )
    if pollution in {"High", "Medium"}:
        advisories.append(
            f"Pollution Risk ({pollution}): Mandate CAAQMS AQI telemetry, anti-smog guns, and 100m settlement buffer controls."
        )
    if agri_pct > 50.0:
        advisories.append(
            f"Agrarian Footprint ({agri_pct:.1f}%): Verify RFCTLARR Sec 10 multi-crop exemption limits and preserve topsoil."
        )
    if not advisories:
        advisories.append(
            "Corridor satisfies ecological sustainability thresholds; enforce quarterly SPCB compliance self-audits."
        )

    return {
        "project_id": _get_field(project, "id", 0),
        "project_name": _get_field(project, "name", "Proposed Project"),
        "project_code": _get_field(project, "project_code", "N/A"),
        "eco_sustainability_score": eco_score,
        "sustainability_verdict": verdict,
        "ecological_parameters": {
            "wildlife_corridor_km": wildlife_km,
            "agricultural_land_pct": agri_pct,
            "near_water_body": near_water,
            "pollution_risk_level": pollution,
        },
        "animal_wildlife_impact": {
            "severity": wildlife_severity,
            "summary": wildlife_summary,
            "mandated_interventions": wildlife_interventions,
        },
        "human_health_impact": {
            "severity": human_severity,
            "summary": human_summary,
            "mandated_interventions": human_interventions,
        },
        "agricultural_soil_impact": {
            "severity": agri_severity,
            "summary": agri_summary,
            "mandated_interventions": agri_interventions,
        },
        "officer_advisories": advisories,
    }
