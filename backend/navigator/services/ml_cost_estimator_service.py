"""ML-Powered Medical Cost Estimator Service using Cost_Estimater_Model."""

from __future__ import annotations

import logging
from functools import lru_cache
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from django.conf import settings

logger = logging.getLogger(__name__)

ML_ARTIFACTS_DIR = Path(settings.BASE_DIR) / "navigator" / "ml_artifacts"
BUNDLED_COST_DATASET_PATH = ML_ARTIFACTS_DIR / "synthetic_hospital_cost_dataset.csv"
FALLBACK_COST_DATASET_PATH = (
    Path(settings.BASE_DIR).parent
    / "Cost_Estimater_Model"
    / "synthetic_hospital_cost_dataset.csv"
)
BUNDLED_COST_MODEL_PATH = ML_ARTIFACTS_DIR / "random_forest_cost_model.joblib"
FALLBACK_COST_MODEL_PATH = (
    Path(settings.BASE_DIR).parent
    / "Cost_Estimater_Model"
    / "random_forest_cost_model.joblib"
)

CITY_TO_TIER = {
    "Delhi": "Tier 1",
    "Mumbai": "Tier 1",
    "Pune": "Tier 1",
    "Bhopal": "Tier 2",
    "Indore": "Tier 2",
    "Jabalpur": "Tier 2",
    "Gwalior": "Tier 2",
    "Ujjain": "Tier 2",
    "Jaipur": "Tier 2",
    "Rewa": "Tier 3",
    "Satna": "Tier 3",
    "Sagar": "Tier 3",
}


@lru_cache(maxsize=1)
def get_cost_model():
    """Load the trained Random Forest Cost Estimator pipeline safely."""
    model_path = (
        BUNDLED_COST_MODEL_PATH
        if BUNDLED_COST_MODEL_PATH.exists()
        else FALLBACK_COST_MODEL_PATH
    )
    if not model_path.exists():
        raise FileNotFoundError(
            f"Cost estimator model not found at {BUNDLED_COST_MODEL_PATH} or {FALLBACK_COST_MODEL_PATH}"
        )
    return joblib.load(model_path)


@lru_cache(maxsize=1)
def get_cost_dataset_catalog() -> dict[str, Any]:
    """Extract all 20 dataset treatments, defaults, and breakdown ratios from the CSV."""
    dataset_path = (
        BUNDLED_COST_DATASET_PATH
        if BUNDLED_COST_DATASET_PATH.exists()
        else FALLBACK_COST_DATASET_PATH
    )
    if not dataset_path.exists():
        raise FileNotFoundError(
            f"Cost dataset CSV not found at {BUNDLED_COST_DATASET_PATH} or {FALLBACK_COST_DATASET_PATH}"
        )
    df = pd.read_csv(dataset_path)

    charge_cols = [
        "procedure_charges_inr",
        "room_charges_inr",
        "diagnostic_charges_inr",
        "consultation_charges_inr",
        "medicine_charges_inr",
        "ICU_charges_inr",
        "other_charges_inr",
    ]

    treatments = []
    for t_name, grp in df.groupby("treatment_name", dropna=False):
        first = grp.iloc[0]
        total_mean = float(grp["estimated_total_cost_inr"].mean()) or 1.0
        shares = {
            col: round(float(grp[col].mean()) / total_mean, 4) for col in charge_cols
        }
        official_rate = first["official_reference_rate_inr"]
        treatments.append(
            {
                "treatment_name": str(t_name),
                "disease": str(first["disease"]),
                "specialty": str(first["specialty"]),
                "procedure_code": (
                    str(first["procedure_code"])
                    if pd.notna(first["procedure_code"])
                    else "N/A"
                ),
                "treatment_category": str(first["treatment_category"]),
                "official_reference_rate_inr": (
                    float(official_rate) if pd.notna(official_rate) else None
                ),
                "official_reference_scheme": str(first["official_reference_scheme"]),
                "reference_document_year": (
                    int(first["reference_document_year"])
                    if pd.notna(first["reference_document_year"])
                    else None
                ),
                "reference_rate_status": str(first["reference_rate_status"]),
                "default_stay_days": int(round(grp["expected_length_of_stay_days"].median())),
                "default_icu_days": int(round(grp["expected_icu_days"].median())),
                "default_diagnostic_tests": int(round(grp["expected_diagnostic_tests"].median())),
                "default_consultations": int(round(grp["expected_consultations"].median())),
                "default_procedure_count": int(round(grp["expected_procedure_count"].median())),
                "default_session_count": int(round(grp["expected_session_count"].median())),
                "charge_shares": shares,
            }
        )

    treatments.sort(key=lambda x: (x["specialty"], x["treatment_name"]))
    return {
        "treatments": treatments,
        "cities": ["Bhopal"]
        + sorted([c for c in df["hospital_city"].dropna().unique() if c != "Bhopal"]),
        "hospital_types": sorted(df["hospital_type"].dropna().unique().tolist()),
        "room_categories": ["General Ward", "Semi-Private", "Private", "Deluxe"],
        "accreditations": sorted(df["hospital_accreditation"].dropna().unique().tolist()),
        "complexities": ["Low", "Moderate", "High", "Critical"],
        "genders": ["Female", "Male", "Other/Prefer not to say"],
    }


def predict_itemized_medical_cost(params: dict[str, Any]) -> dict[str, Any]:
    """Run the trained Random Forest pipeline and produce an itemized cost breakdown."""
    catalog = get_cost_dataset_catalog()
    treatments_map = {t["treatment_name"]: t for t in catalog["treatments"]}
    t_info = treatments_map.get(params["treatment_name"]) or catalog["treatments"][0]

    city = params.get("hospital_city") or "Bhopal"
    city_tier = CITY_TO_TIER.get(city, "Tier 2")

    stay_days = (
        int(params["expected_length_of_stay_days"])
        if params.get("expected_length_of_stay_days") is not None
        else t_info["default_stay_days"]
    )
    icu_days = (
        int(params["expected_icu_days"])
        if params.get("expected_icu_days") is not None
        else t_info["default_icu_days"]
    )
    diag_tests = (
        int(params["expected_diagnostic_tests"])
        if params.get("expected_diagnostic_tests") is not None
        else t_info["default_diagnostic_tests"]
    )
    consults = (
        int(params["expected_consultations"])
        if params.get("expected_consultations") is not None
        else t_info["default_consultations"]
    )
    proc_count = (
        int(params["expected_procedure_count"])
        if params.get("expected_procedure_count") is not None
        else t_info["default_procedure_count"]
    )
    session_count = (
        int(params["expected_session_count"])
        if params.get("expected_session_count") is not None
        else t_info["default_session_count"]
    )

    feature_row = {
        "patient_age": int(params.get("patient_age", 38)),
        "gender": params.get("gender", "Female"),
        "comorbidity_count": int(params.get("comorbidity_count", 0)),
        "case_complexity": params.get("case_complexity", "Moderate"),
        "emergency_case": 1 if params.get("emergency_case") else 0,
        "disease": t_info["disease"],
        "specialty": t_info["specialty"],
        "procedure_code": (
            None if t_info["procedure_code"] == "N/A" else t_info["procedure_code"]
        ),
        "treatment_name": t_info["treatment_name"],
        "treatment_category": t_info["treatment_category"],
        "hospital_type": params.get("hospital_type", "Private"),
        "hospital_city": city,
        "city_tier": city_tier,
        "room_category": params.get("room_category", "Semi-Private"),
        "hospital_accreditation": params.get("hospital_accreditation", "NABH"),
        "expected_length_of_stay_days": stay_days,
        "expected_icu_days": icu_days,
        "expected_diagnostic_tests": diag_tests,
        "expected_consultations": consults,
        "expected_procedure_count": proc_count,
        "expected_session_count": session_count,
        "official_reference_rate_inr": (
            t_info["official_reference_rate_inr"]
            if t_info["official_reference_rate_inr"] is not None
            else np.nan
        ),
        "official_reference_scheme": t_info["official_reference_scheme"],
        "reference_document_year": (
            float(t_info["reference_document_year"])
            if t_info["reference_document_year"] is not None
            else np.nan
        ),
        "reference_state": (
            "National reference; not MP-specific"
            if t_info["official_reference_scheme"] != "Unavailable"
            else "Unavailable"
        ),
        "rate_unit": t_info["treatment_category"],
        "reference_rate_status": t_info["reference_rate_status"],
    }

    model = get_cost_model()
    rf = model.named_steps["regressor"]
    pre = model.named_steps["preprocessor"]

    # Predict base non-ICU distribution first so non-ICU rows never absorb ICU surcharges
    no_icu_row = dict(feature_row)
    no_icu_row["expected_icu_days"] = 0
    X_base = pre.transform(pd.DataFrame([no_icu_row]))
    base_tree_preds = np.array([tree.predict(X_base)[0] for tree in rf.estimators_])

    base_typical = round(float(base_tree_preds.mean()), 0)
    base_min = min(round(float(np.percentile(base_tree_preds, 15)), 0), base_typical)
    base_max = max(round(float(np.percentile(base_tree_preds, 85)), 0), base_typical)

    # Government hospitals do not add separate ICU charges under government schemes;
    # Private and Trust hospitals bill per-day ICU charges when icu_days > 0.
    is_gov = feature_row["hospital_type"] == "Government"
    if icu_days > 0 and not is_gov:
        X_with_icu = pre.transform(pd.DataFrame([feature_row]))
        icu_tree_preds = np.array([tree.predict(X_with_icu)[0] for tree in rf.estimators_])
        with_icu_typical = round(float(icu_tree_preds.mean()), 0)
        with_icu_min = min(round(float(np.percentile(icu_tree_preds, 15)), 0), with_icu_typical)
        with_icu_max = max(round(float(np.percentile(icu_tree_preds, 85)), 0), with_icu_typical)

        # Fallback per-day ICU floor from dataset if tree difference is too small
        min_daily_icu = 9000.0 if feature_row["hospital_type"] == "Private" else 6300.0
        icu_typical = max(round(with_icu_typical - base_typical, 0), round(icu_days * min_daily_icu, 0))
        icu_min = max(round(with_icu_min - base_min, 0), round(icu_typical * 0.85, 0))
        icu_max = max(round(with_icu_max - base_max, 0), round(icu_typical * 1.18, 0))

        typical_total = base_typical + icu_typical
        min_total = base_min + icu_min
        max_total = base_max + icu_max
        spread_preds = icu_tree_preds
    else:
        icu_typical = 0.0
        icu_min = 0.0
        icu_max = 0.0
        typical_total = base_typical
        min_total = base_min
        max_total = base_max
        spread_preds = base_tree_preds

    # Ensure sensible ordering
    min_total = min(min_total, typical_total)
    max_total = max(max_total, typical_total)

    spread_ratio = (max_total - min_total) / max(typical_total, 1.0)
    if t_info["official_reference_rate_inr"] is None:
        confidence_level = "Estimated"
    elif spread_ratio <= 0.30:
        confidence_level = "High"
    elif spread_ratio <= 0.50:
        confidence_level = "Medium"
    else:
        confidence_level = "Estimated"

    # Build itemized breakdown: allocate base_typical across non-ICU components,
    # and assign exact icu_typical to the ICU row.
    shares = dict(t_info["charge_shares"])
    shares["ICU_charges_inr"] = 0.0
    if stay_days == 0:
        shares["room_charges_inr"] = 0.0
    if diag_tests == 0:
        shares["diagnostic_charges_inr"] = 0.0
    if consults == 0:
        shares["consultation_charges_inr"] = 0.0

    share_sum = sum(shares.values()) or 1.0
    norm = {k: v / share_sum for k, v in shares.items()}

    icu_label = (
        f"ICU Charges (Waived under Gov Scheme • {icu_days} day(s))"
        if is_gov and icu_days > 0
        else f"ICU Charges ({icu_days} day(s))"
    )

    non_icu_labels = [
        ("procedure_charges_inr", f"Procedure / Treatment Package ({proc_count} proc, {session_count} session)"),
        ("room_charges_inr", f"Room & Bed Charges ({feature_row['room_category']}, {stay_days} day(s))"),
        ("diagnostic_charges_inr", f"Diagnostic & Lab Tests ({diag_tests} test(s))"),
        ("consultation_charges_inr", f"Doctor Consultations ({consults} visit(s))"),
        ("medicine_charges_inr", "Medicines, Pharmacy & Surgical Consumables"),
        ("other_charges_inr", "Nursing, Administrative & Support Charges"),
    ]

    breakdown = []
    for key, label in non_icu_labels:
        breakdown.append(
            {
                "item": label,
                "min": round(base_min * norm[key], 0),
                "typical": round(base_typical * norm[key], 0),
                "max": round(base_max * norm[key], 0),
            }
        )
    # Insert ICU row right before Nursing/Support
    breakdown.insert(
        5,
        {
            "item": icu_label,
            "min": icu_min,
            "typical": icu_typical,
            "max": icu_max,
        },
    )

    has_insurance = bool(params.get("has_insurance", True))
    cov_pct = min(max(float(params.get("insurance_coverage_pct", 75)), 0.0), 95.0)
    ins_covered = round(typical_total * (cov_pct / 100.0), 0) if has_insurance else 0.0
    oop_cost = round(typical_total - ins_covered, 0)

    # Compute Government Hospital reference (no ICU charge added under gov scheme)
    gov_row = dict(no_icu_row)
    gov_row["hospital_type"] = "Government"
    gov_row["room_category"] = "General Ward"
    gov_cost = round(float(model.predict(pd.DataFrame([gov_row]))[0]), 0)

    additional_expenses = [
        "Pre-admission screening labs or specialist clearance if not bundled in the package",
        "Discharge medications, supportive braces/devices, and post-discharge follow-up visits",
    ]
    if is_gov and icu_days > 0:
        additional_expenses.append(
            "Government hospital ICU charges are ₹0 (covered under government healthcare schemes)."
        )
    elif not is_gov and icu_days > 0:
        additional_expenses.append(
            f"{feature_row['hospital_type']} hospital ICU billing includes critical-care monitoring & bed charges per ICU day."
        )
    if feature_row["room_category"] in ("Private", "Deluxe"):
        additional_expenses.append(
            "Private/Deluxe room upgrades can trigger proportionate insurer deduction under room-rent sub-limit clauses"
        )
    if feature_row["comorbidity_count"] > 0 or feature_row["case_complexity"] in ("High", "Critical"):
        additional_expenses.append(
            "Additional monitoring, specialist cross-consultations, or extended stay due to comorbidities/complexity"
        )

    return {
        "treatment": {
            "treatment_name": t_info["treatment_name"],
            "disease": t_info["disease"],
            "specialty": t_info["specialty"],
            "procedure_code": t_info["procedure_code"],
            "treatment_category": t_info["treatment_category"],
        },
        "parameters": {
            "city": city,
            "city_tier": city_tier,
            "hospital_type": feature_row["hospital_type"],
            "room_category": feature_row["room_category"],
            "hospital_accreditation": feature_row["hospital_accreditation"],
            "case_complexity": feature_row["case_complexity"],
            "stay_days": stay_days,
            "icu_days": icu_days,
            "diagnostic_tests": diag_tests,
            "consultations": consults,
            "has_insurance": has_insurance,
            "insurance_coverage_pct": cov_pct if has_insurance else 0,
        },
        "summary": {
            "min_total": min_total,
            "typical_total": typical_total,
            "max_total": max_total,
            "estimated_insurance_covered": ins_covered,
            "estimated_out_of_pocket": oop_cost,
            "government_hospital_reference": gov_cost,
            "potential_savings_vs_selected": max(round(typical_total - gov_cost, 0), 0),
        },
        "confidence": {
            "level": confidence_level,
            "official_reference_rate_inr": t_info["official_reference_rate_inr"],
            "data_source": (
                f"{t_info['official_reference_scheme']} ({t_info['reference_document_year']})"
                if t_info["reference_document_year"]
                else t_info["official_reference_scheme"]
            ),
            "rate_status": t_info["reference_rate_status"],
            "note": "Predicted from hospital pricing dataset; actual hospital bills depend on implants, comorbidities, and insurer policy terms.",
        },
        "breakdown": breakdown,
        "potential_additional_expenses": additional_expenses,
    }
