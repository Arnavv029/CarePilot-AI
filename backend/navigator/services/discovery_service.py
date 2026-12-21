"""Location-aware hospital/doctor discovery & weighted comparison engine."""

from __future__ import annotations

import math
from typing import Any

CITY_DEFAULT_COORDS = {
    "Bhopal": (23.2599, 77.4126),
    "Indore": (22.7196, 75.8577),
    "Bengaluru": (12.9716, 77.5946),
    "Delhi NCR": (28.6139, 77.2090),
    "Mumbai": (19.0760, 72.8777),
}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance in kilometers between two GPS points."""
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lam = math.radians(lon2 - lon1)
    a = (
        math.sin(d_phi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lam / 2) ** 2
    )
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 1)


def resolve_user_coords(
    city: str | None, user_lat: float | None, user_lng: float | None
) -> tuple[float, float]:
    if user_lat is not None and user_lng is not None:
        return (float(user_lat), float(user_lng))
    return CITY_DEFAULT_COORDS.get(city or "Bhopal", (23.2599, 77.4126))


def compare_and_rank_facilities(
    facilities: list[Any],
    treatment: Any | None,
    preference: str = "balanced",
    user_lat: float = 12.9716,
    user_lng: float = 77.5946,
) -> list[dict]:
    """
    Compare multiple facilities for a selected treatment and explain why the top
    recommendation fits the user's preference ('lowest_cost', 'closest', 'highest_rated', 'balanced').
    """
    base_cost = (
        float(treatment.base_procedure_cost)
        + float(treatment.base_diagnostics_cost)
        + float(treatment.base_consultation_fee)
        if treatment
        else 15000.0
    )

    rows = []
    for fac in facilities:
        dist_km = haversine_km(user_lat, user_lng, fac.latitude, fac.longitude)
        est_cost = round(base_cost * float(fac.base_cost_multiplier), 0)
        rows.append(
            {
                "id": fac.id,
                "name": fac.name,
                "facility_type": fac.facility_type,
                "category": fac.category,
                "city": fac.city,
                "area": fac.area,
                "address": fac.address,
                "accreditation": fac.accreditation,
                "rating": fac.rating,
                "review_count": fac.review_count,
                "distance_km": dist_km,
                "avg_wait_mins": fac.avg_wait_mins,
                "has_24x7_emergency": fac.has_24x7_emergency,
                "has_icu": fac.has_icu,
                "accepts_cashless_insurance": fac.accepts_cashless_insurance,
                "home_sample_collection": fac.home_sample_collection,
                "specialties": fac.specialties,
                "services": fac.services,
                "estimated_treatment_cost": est_cost,
                "estimated_cost_range": {
                    "min": round(est_cost * 0.88, 0),
                    "max": round(est_cost * 1.18, 0),
                },
            }
        )

    if not rows:
        return []

    max_cost = max(r["estimated_treatment_cost"] for r in rows) or 1
    min_cost = min(r["estimated_treatment_cost"] for r in rows)
    cost_span = max(max_cost - min_cost, 1)

    max_dist = max(r["distance_km"] for r in rows) or 1
    min_dist = min(r["distance_km"] for r in rows)
    dist_span = max(max_dist - min_dist, 0.1)

    weights = {
        "lowest_cost": (0.60, 0.25, 0.15),
        "closest": (0.20, 0.25, 0.55),
        "highest_rated": (0.15, 0.65, 0.20),
        "balanced": (0.38, 0.37, 0.25),
    }.get(preference, (0.38, 0.37, 0.25))

    w_cost, w_rating, w_dist = weights

    for r in rows:
        cost_score = 1.0 - ((r["estimated_treatment_cost"] - min_cost) / cost_span)
        rating_score = min(max((r["rating"] - 3.5) / 1.5, 0.0), 1.0)
        dist_score = 1.0 - ((r["distance_km"] - min_dist) / dist_span)
        total_score = round((cost_score * w_cost + rating_score * w_rating + dist_score * w_dist) * 100, 1)
        r["match_score"] = total_score

    rows.sort(key=lambda x: x["match_score"], reverse=True)

    lowest_cost_id = min(rows, key=lambda x: x["estimated_treatment_cost"])["id"]
    closest_id = min(rows, key=lambda x: x["distance_km"])["id"]
    top_rated_id = max(rows, key=lambda x: x["rating"])["id"]

    for idx, r in enumerate(rows):
        reasons = []
        if idx == 0:
            reasons.append(f"Top overall match ({r['match_score']}%) for '{preference.replace('_', ' ')}' priority")
        if r["id"] == lowest_cost_id:
            reasons.append("Lowest estimated treatment expense among compared options")
        if r["id"] == closest_id:
            reasons.append(f"Closest facility ({r['distance_km']} km away)")
        if r["id"] == top_rated_id:
            reasons.append(f"Highest patient rating ({r['rating']}/5)")
        if r["accepts_cashless_insurance"]:
            reasons.append("Supports cashless insurance desk")
        if r["has_icu"] and r["has_24x7_emergency"]:
            reasons.append("Equipped with 24x7 Emergency & ICU backup")
        r["is_recommended"] = idx == 0
        r["why_recommended"] = reasons

    return rows
