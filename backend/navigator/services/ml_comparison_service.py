"""Hospital Comparison & Smart Recommendation Engine (Disease & Budget Driven)."""

from __future__ import annotations

import json
import logging
from functools import lru_cache
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
from django.conf import settings

from .discovery_service import haversine_km

logger = logging.getLogger(__name__)

ML_ARTIFACTS_DIR = Path(settings.BASE_DIR) / "navigator" / "ml_artifacts"
BUNDLED_ML_MODEL_PATH = ML_ARTIFACTS_DIR / "multiple_linear_regression.joblib"
FALLBACK_ML_MODEL_PATH = (
    Path(settings.BASE_DIR).parent
    / "Ml_Models"
    / "output"
    / "multiple_linear_regression.joblib"
)

DISEASE_TREATMENT_CATALOG = [
    {
        "id": "heart_blockage",
        "label": "Heart Blockage / Chest Pain (Angiography & Cardiac Care)",
        "disease": "Heart Blockage / Coronary Artery Disease",
        "ml_treatment": "Cardiology",
        "baseline_cost_inr": 95000.0,
    },
    {
        "id": "hypertension_echo",
        "label": "High BP / Heart Checkup (ECG, 2D Echo & Cardiology)",
        "disease": "Hypertension / Cardiac Risk",
        "ml_treatment": "Cardiology",
        "baseline_cost_inr": 14000.0,
    },
    {
        "id": "knee_arthritis",
        "label": "Knee Pain / Ligament Tear & Arthroscopy",
        "disease": "Knee Arthritis / Meniscus & ACL Tear",
        "ml_treatment": "Orthopaedics",
        "baseline_cost_inr": 65000.0,
    },
    {
        "id": "fracture_spine",
        "label": "Bone Fracture / Joint & Spine Treatment",
        "disease": "Fracture / Spine & Joint Disorder",
        "ml_treatment": "Orthopaedics",
        "baseline_cost_inr": 48000.0,
    },
    {
        "id": "cataract",
        "label": "Cataract / Blurry Vision (Phaco Eye Surgery)",
        "disease": "Cataract (Motiyabind)",
        "ml_treatment": "Ophthalmology",
        "baseline_cost_inr": 25000.0,
    },
    {
        "id": "gallstones",
        "label": "Gallbladder Stones (Laparoscopic Surgery)",
        "disease": "Gallstones (Cholelithiasis)",
        "ml_treatment": "General Surgery",
        "baseline_cost_inr": 52000.0,
    },
    {
        "id": "hernia_appendix",
        "label": "Appendicitis / Hernia Surgery",
        "disease": "Appendicitis / Abdominal Hernia",
        "ml_treatment": "General Surgery",
        "baseline_cost_inr": 45000.0,
    },
    {
        "id": "migraine_stroke",
        "label": "Stroke / Severe Migraine & Nerve Care",
        "disease": "Stroke / Chronic Migraine",
        "ml_treatment": "Neurology",
        "baseline_cost_inr": 75000.0,
    },
    {
        "id": "asthma_lungs",
        "label": "Asthma / Pneumonia & Lung Infection",
        "disease": "Asthma / Pneumonia / COPD",
        "ml_treatment": "Pulmonology",
        "baseline_cost_inr": 38000.0,
    },
    {
        "id": "ulcer_liver",
        "label": "Stomach Ulcer / Liver & Endoscopy Care",
        "disease": "Gastric Ulcer / Liver Disease",
        "ml_treatment": "Gastroenterology",
        "baseline_cost_inr": 35000.0,
    },
    {
        "id": "kidney_stone",
        "label": "Kidney Stone / Urinary Infection Treatment",
        "disease": "Kidney Stones / UTI",
        "ml_treatment": "Urology",
        "baseline_cost_inr": 46000.0,
    },
    {
        "id": "skin_allergy",
        "label": "Eczema / Severe Skin Allergy Treatment",
        "disease": "Eczema / Chronic Dermatitis",
        "ml_treatment": "Dermatology",
        "baseline_cost_inr": 14000.0,
    },
    {
        "id": "cancer_care",
        "label": "Cancer Care & Oncology Treatment",
        "disease": "Oncology / Tumor Care",
        "ml_treatment": "Oncology",
        "baseline_cost_inr": 115000.0,
    },
]

BHOPAL_AREA_COORDS = {
    "All Bhopal": (23.2599, 77.4126),
    "Saket Nagar / AIIMS": (23.2089, 77.4596),
    "Arera Colony / Shahpura": (23.2110, 77.4275),
    "MP Nagar": (23.2313, 77.4337),
    "Royal Market / Kohefiza": (23.2584, 77.3924),
    "Tulsi Nagar / 1250 Quarters": (23.2356, 77.4112),
    "Bairagarh": (23.2683, 77.3198),
    "Bhanpur / Karond": (23.3075, 77.4258),
    "Bawadiya Kalan": (23.1845, 77.4368),
}

SPECIALTY_ALIAS_MAP = {
    "orthopedics": "Orthopaedics",
    "orthopaedics": "Orthopaedics",
    "surgery": "General Surgery",
    "general medicine": "General Surgery",
    "cardiology": "Cardiology",
    "dermatology": "Dermatology",
    "gastroenterology": "Gastroenterology",
    "neurology": "Neurology",
    "oncology": "Oncology",
    "ophthalmology": "Ophthalmology",
    "pulmonology": "Pulmonology",
    "urology": "Urology",
}


@lru_cache(maxsize=1)
def get_ml_model():
    """Load and cache the trained scikit-learn regression pipeline (prefers server-bundled artifact)."""
    model_path = (
        BUNDLED_ML_MODEL_PATH
        if BUNDLED_ML_MODEL_PATH.exists()
        else FALLBACK_ML_MODEL_PATH
    )
    if not model_path.exists():
        raise FileNotFoundError(
            f"Trained hospital comparison model not found at {BUNDLED_ML_MODEL_PATH} or {FALLBACK_ML_MODEL_PATH}"
        )
    return joblib.load(model_path)


def resolve_disease_entry(disease_id: str | None, treatment_text: str | None) -> dict[str, Any]:
    if disease_id:
        for item in DISEASE_TREATMENT_CATALOG:
            if item["id"] == disease_id:
                return item
    if treatment_text:
        lower = treatment_text.strip().lower()
        for item in DISEASE_TREATMENT_CATALOG:
            if (
                item["id"] == lower
                or item["label"].lower() == lower
                or item["disease"].lower() == lower
                or item["ml_treatment"].lower() == lower
            ):
                return item
        mapped = SPECIALTY_ALIAS_MAP.get(lower, "General Surgery")
        return {
            "id": "custom",
            "label": treatment_text.strip(),
            "disease": treatment_text.strip(),
            "ml_treatment": mapped,
            "baseline_cost_inr": 52000.0,
        }
    return DISEASE_TREATMENT_CATALOG[0]


def _map_hospital_type(facility: Any) -> str:
    cat = (facility.category or "").lower()
    name = (facility.name or "").lower()
    if "trust" in name:
        return "Trust"
    if "government" in cat:
        return "Government"
    if "trust" in cat:
        return "Trust"
    return "Private"


def _check_specialty_match(facility: Any, ml_treatment: str) -> int:
    specs = [s.lower() for s in (facility.specialties or [])]
    services = [s.lower() for s in (facility.services or [])]
    combined = " ".join(specs + services)

    targets = [ml_treatment.lower()]
    if ml_treatment == "Orthopaedics":
        targets.extend(["orthopedics", "trauma"])
    elif ml_treatment == "General Surgery":
        targets.extend(["surgery", "general medicine"])
    elif ml_treatment == "Cardiology":
        targets.extend(["cardiac", "2d echo", "cath lab"])
    elif ml_treatment == "Ophthalmology":
        targets.extend(["eye", "cataract"])

    return 1 if any(t in combined for t in targets) else 0


def predict_and_rank_hospitals(
    facilities: list[Any],
    disease_id: str | None = None,
    treatment_name: str | None = None,
    patient_budget_inr: float = 50000.0,
    preferred_hospital_type: str = "Any",
    preferred_location: str = "All Bhopal",
    emergency_required: bool = False,
    nabh_only: bool = False,
    treatment_obj: Any | None = None,
    user_lat: float | None = None,
    user_lng: float | None = None,
) -> dict[str, Any]:
    """
    Compare Bhopal hospitals for a patient's disease/treatment, budget, preferred
    location, and preferred hospital type using the underlying trained model.
    """
    disease_entry = resolve_disease_entry(disease_id, treatment_name)
    ml_treatment = disease_entry["ml_treatment"]

    # Filter by user preferences when requested (keep fallback if filter is too narrow)
    filtered = list(facilities)
    if preferred_hospital_type and preferred_hospital_type != "Any":
        type_matched = [
            f for f in filtered if _map_hospital_type(f).lower() == preferred_hospital_type.lower()
        ]
        if type_matched:
            filtered = type_matched

    if emergency_required:
        em_matched = [f for f in filtered if f.has_24x7_emergency]
        if em_matched:
            filtered = em_matched

    if nabh_only:
        nabh_matched = [
            f
            for f in filtered
            if any(tag in (f.accreditation or "").upper() for tag in ("NABH", "NABL", "INI", "NQAS"))
        ]
        if nabh_matched:
            filtered = nabh_matched

    if not filtered:
        return {
            "disease": disease_entry,
            "patient_budget_inr": float(patient_budget_inr),
            "preferred_location": preferred_location,
            "preferred_hospital_type": preferred_hospital_type,
            "results": [],
        }

    # Resolve reference coordinates from live GPS or selected Bhopal neighborhood
    if user_lat is not None and user_lng is not None:
        ref_lat, ref_lng = float(user_lat), float(user_lng)
    else:
        ref_lat, ref_lng = BHOPAL_AREA_COORDS.get(preferred_location, (23.2599, 77.4126))

    base_quote = (
        float(treatment_obj.base_procedure_cost)
        + float(treatment_obj.base_diagnostics_cost)
        + float(treatment_obj.base_consultation_fee)
        if treatment_obj is not None
        else float(disease_entry["baseline_cost_inr"])
    )

    feature_rows = []
    meta_rows = []

    for fac in filtered:
        dist_km = haversine_km(ref_lat, ref_lng, fac.latitude, fac.longitude)
        hosp_type = _map_hospital_type(fac)
        spec_match = _check_specialty_match(fac, ml_treatment)

        doctors = list(fac.doctors.all()) if hasattr(fac, "doctors") else []
        matching_docs = [
            d
            for d in doctors
            if SPECIALTY_ALIAS_MAP.get(d.specialty.lower(), "") == ml_treatment
        ]
        chosen_doc = matching_docs[0] if matching_docs else (doctors[0] if doctors else None)

        doc_exp = float(chosen_doc.experience_years) if chosen_doc else 11.0
        doc_rating = float(chosen_doc.rating) if chosen_doc else float(fac.rating)
        hosp_rating = float(fac.rating)
        nabh = (
            1
            if any(
                tag in (fac.accreditation or "").upper()
                for tag in ("NABH", "NABL", "INI", "NQAS")
            )
            else 0
        )
        success_rate = min(99.0, round(78.0 + hosp_rating * 3.8 + (2.0 if nabh else 0.0), 1))
        waiting_days = max(0, min(10, round(float(fac.avg_wait_mins) / 15.0)))
        equipment_avail = 1 if (fac.services or []) else 0
        emergency_fac = 1 if fac.has_24x7_emergency else 0
        quote_inr = round(base_quote * float(fac.base_cost_multiplier), 0)
        budget_match = 1 if quote_inr <= float(patient_budget_inr) else 0
        satisfaction_pct = min(98.0, round(65.0 + hosp_rating * 6.5, 1))

        row = {
            "treatment": ml_treatment,
            "hospital_type": hosp_type,
            "specialty_match": spec_match,
            "doctor_experience_years": doc_exp,
            "doctor_rating": doc_rating,
            "hospital_rating": hosp_rating,
            "treatment_success_rate_pct": success_rate,
            "nabh_accredited": nabh,
            "distance_km": dist_km,
            "waiting_time_days": waiting_days,
            "equipment_available": equipment_avail,
            "emergency_facility": emergency_fac,
            "patient_budget_inr": float(patient_budget_inr),
            "illustrative_treatment_quote_inr": quote_inr,
            "budget_match": budget_match,
            "patient_satisfaction_pct": satisfaction_pct,
        }
        feature_rows.append(row)
        meta_rows.append(
            {
                "facility": fac,
                "doctor_name": chosen_doc.name if chosen_doc else None,
                "features": row,
            }
        )

    model = get_ml_model()
    df = pd.DataFrame(feature_rows)
    predicted_scores = model.predict(df)

    results = []
    for meta, raw_score in zip(meta_rows, predicted_scores):
        fac = meta["facility"]
        f = meta["features"]
        score = round(min(max(float(raw_score), 0.0), 100.0), 1)
        results.append(
            {
                "id": fac.id,
                "name": fac.name,
                "facility_type": fac.facility_type,
                "category": fac.category,
                "hospital_type": f["hospital_type"],
                "city": fac.city,
                "area": fac.area,
                "address": fac.address,
                "latitude": fac.latitude,
                "longitude": fac.longitude,
                "accreditation": fac.accreditation,
                "rating": fac.rating,
                "review_count": fac.review_count,
                "distance_km": f["distance_km"],
                "avg_wait_mins": fac.avg_wait_mins,
                "has_24x7_emergency": fac.has_24x7_emergency,
                "has_icu": fac.has_icu,
                "accepts_cashless_insurance": fac.accepts_cashless_insurance,
                "specialties": fac.specialties,
                "services": fac.services,
                "matched_doctor": meta["doctor_name"],
                "specialty_match": bool(f["specialty_match"]),
                "budget_match": bool(f["budget_match"]),
                "nabh_accredited": bool(f["nabh_accredited"]),
                "treatment_success_rate_pct": f["treatment_success_rate_pct"],
                "patient_satisfaction_pct": f["patient_satisfaction_pct"],
                "estimated_treatment_cost": f["illustrative_treatment_quote_inr"],
                "estimated_cost_range": {
                    "min": round(f["illustrative_treatment_quote_inr"] * 0.88, 0),
                    "max": round(f["illustrative_treatment_quote_inr"] * 1.15, 0),
                },
                "_internal_score": score,
            }
        )

    results.sort(key=lambda x: x["_internal_score"], reverse=True)

    lowest_cost_id = min(results, key=lambda x: x["estimated_treatment_cost"])["id"]
    highest_cost = max(r["estimated_treatment_cost"] for r in results)
    min_cost = min(r["estimated_treatment_cost"] for r in results)
    cost_span = max(highest_cost - min_cost, 1.0)
    closest_id = min(results, key=lambda x: x["distance_km"])["id"]
    min_dist = min(r["distance_km"] for r in results)
    max_dist = max(r["distance_km"] for r in results)
    dist_span = max(max_dist - min_dist, 0.1)
    top_rated_id = max(results, key=lambda x: x["rating"])["id"]
    min_ml = min(r["_internal_score"] for r in results)
    max_ml = max(r["_internal_score"] for r in results)
    ml_span = max(max_ml - min_ml, 1.0)

    budget_val = max(float(patient_budget_inr), 1.0)
    for r in results:
        quote_val = float(r["estimated_treatment_cost"])
        specialty_pts = 22.0 if r["specialty_match"] else 0.0

        if r["budget_match"]:
            budget_pts = 28.0
        else:
            over_ratio = (quote_val - budget_val) / budget_val
            budget_pts = -min(34.0, over_ratio * 45.0)

        # Reward lower-cost hospitals so high-priced options don't dominate solely on rating
        affordability_pts = ((highest_cost - quote_val) / cost_span) * 24.0

        rating_norm = min(max((float(r["rating"]) - 3.5) / 1.5, 0.0), 1.0)
        ml_norm = (r["_internal_score"] - min_ml) / ml_span
        nabh_pts = 4.0 if r["nabh_accredited"] else 0.0
        quality_pts = (rating_norm * 12.0) + (ml_norm * 6.0) + nabh_pts

        dist_norm = 1.0 - ((float(r["distance_km"]) - min_dist) / dist_span)
        wait_pts = max(0.0, 1.0 - (float(r["avg_wait_mins"]) / 60.0)) * 2.0
        convenience_pts = (dist_norm * 4.0) + wait_pts

        r["_value_score"] = round(
            specialty_pts + budget_pts + affordability_pts + quality_pts + convenience_pts,
            2,
        )

    results.sort(
        key=lambda x: (-x["_value_score"], x["estimated_treatment_cost"], -x["rating"])
    )

    for idx, r in enumerate(results):
        r.pop("_internal_score", None)
        r.pop("_value_score", None)
        reasons = []
        savings_vs_max = round(highest_cost - float(r["estimated_treatment_cost"]), 0)
        if idx == 0 and savings_vs_max >= 5000:
            reasons.append(
                f"Best quality-to-price value (saves ₹{int(savings_vs_max):,} vs. highest-priced option)"
            )
        if r["specialty_match"]:
            reasons.append(f"Specializes in {disease_entry['disease']}")
        if r["budget_match"]:
            reasons.append(
                f"Fits within your ₹{int(patient_budget_inr):,} budget (Est. ₹{int(r['estimated_treatment_cost']):,})"
            )
        else:
            reasons.append(
                f"Est. ₹{int(r['estimated_treatment_cost']):,} (above ₹{int(patient_budget_inr):,} budget)"
            )
        if r["id"] == lowest_cost_id:
            reasons.append("Most affordable estimated treatment cost")
        if r["id"] == top_rated_id:
            reasons.append(f"Highest patient rating ({r['rating']}/5)")
        if r["id"] == closest_id:
            reasons.append(f"Nearest to {preferred_location} ({r['distance_km']} km)")
        if r["nabh_accredited"]:
            reasons.append(f"Accredited ({r['accreditation']})")
        if r["has_24x7_emergency"] and r["has_icu"]:
            reasons.append("24x7 Emergency & ICU support")

        r["rank"] = idx + 1
        r["is_recommended"] = idx == 0
        r["why_recommended"] = reasons

    return {
        "disease": disease_entry,
        "patient_budget_inr": float(patient_budget_inr),
        "preferred_location": preferred_location,
        "preferred_hospital_type": preferred_hospital_type,
        "results": results,
    }
