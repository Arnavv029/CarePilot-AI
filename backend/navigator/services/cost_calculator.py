"""Medical out-of-pocket cost estimation & itemized quotation engine."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any

CITY_COST_FACTORS = {
    "Bhopal": 0.90,
    "Indore": 0.92,
    "Bengaluru": 1.05,
    "Mumbai": 1.16,
    "Delhi NCR": 1.10,
    "Hyderabad": 0.98,
    "Pune": 1.00,
}

HOSPITAL_CATEGORY_FACTORS = {
    "Government / Trust": 0.65,
    "Standalone Diagnostic / Lab": 0.68,
    "Mid-Tier Private": 1.0,
    "Multi-Specialty": 1.32,
}

ROOM_CATEGORY_DAILY_CHARGES = {
    "OPD / Daycare": 0.0,
    "General Ward": 1800.0,
    "Semi-Private": 3800.0,
    "Private AC Room": 6800.0,
    "ICU": 12500.0,
}

ROOM_MULTIPLIERS = {
    "OPD / Daycare": 0.95,
    "General Ward": 1.0,
    "Semi-Private": 1.15,
    "Private AC Room": 1.32,
    "ICU": 1.50,
}


@dataclass
class CostEstimateResult:
    billed_amount: float
    allowed_amount: float
    copay_paid: float
    deductible_paid: float
    coinsurance_paid: float
    estimated_patient_responsibility: float
    estimated_plan_paid: float
    is_in_network: bool
    optimization_tips: list[str]

    def to_dict(self) -> dict:
        return asdict(self)


def calculate_out_of_pocket(
    procedure_cost: float,
    deductible_remaining: float,
    coinsurance_rate: float,
    copay: float,
    oop_max_remaining: float,
    is_in_network: bool = True,
) -> dict:
    """Estimate patient out-of-pocket cost using standard insurance math."""
    billed = max(float(procedure_cost), 0.0)
    deductible = max(float(deductible_remaining), 0.0)
    coinsurance = min(max(float(coinsurance_rate), 0.0), 100.0) / 100.0
    copay_amt = max(float(copay), 0.0)
    oop_max = max(float(oop_max_remaining), 0.0)

    effective_cost = billed if is_in_network else round(billed * 1.35, 2)
    allowed_amount = billed if is_in_network else round(billed * 0.8, 2)

    copay_paid = min(copay_amt, effective_cost)
    remaining_cost = max(effective_cost - copay_paid, 0.0)

    deductible_paid = min(deductible, remaining_cost)
    post_deductible = max(remaining_cost - deductible_paid, 0.0)

    coinsurance_paid = round(post_deductible * coinsurance, 2)
    raw_patient_total = round(copay_paid + deductible_paid + coinsurance_paid, 2)

    if is_in_network and oop_max > 0:
        patient_total = min(raw_patient_total, oop_max)
    elif is_in_network and oop_max == 0:
        patient_total = 0.0
    else:
        patient_total = raw_patient_total

    patient_total = round(min(patient_total, effective_cost), 2)
    plan_paid = round(max(effective_cost - patient_total, 0.0), 2)

    tips: list[str] = []
    if not is_in_network:
        tips.append(
            "Switching to an in-network hospital prevents balance billing and caps exposure at your out-of-pocket max."
        )
    if billed >= 1000:
        tips.append(
            "Request a written pre-procedure quotation and compare accredited standalone diagnostic or daycare centers."
        )
    if deductible_paid > 0:
        tips.append(
            "Ask about cashless insurance pre-authorization or trust/charitable hospital package discounts."
        )
    if not tips:
        tips.append(
            "Verify prior authorization before scheduling to avoid unexpected claim deductions."
        )

    return CostEstimateResult(
        billed_amount=round(effective_cost, 2),
        allowed_amount=round(allowed_amount, 2),
        copay_paid=round(copay_paid, 2),
        deductible_paid=round(deductible_paid, 2),
        coinsurance_paid=round(coinsurance_paid, 2),
        estimated_patient_responsibility=patient_total,
        estimated_plan_paid=plan_paid,
        is_in_network=is_in_network,
        optimization_tips=tips,
    ).to_dict()


def generate_itemized_quotation(
    treatment: Any,
    city: str = "Bengaluru",
    hospital_category: str = "Mid-Tier Private",
    room_category: str = "Semi-Private",
    stay_days: int | None = None,
    has_insurance: bool = True,
    insurance_coverage_pct: float = 75.0,
) -> dict:
    """
    Generate an itemized healthcare cost quotation considering location, hospital
    category, treatment type, room category, confidence level, and additional expenses.
    """
    city_factor = CITY_COST_FACTORS.get(city, 1.0)
    hosp_factor = HOSPITAL_CATEGORY_FACTORS.get(hospital_category, 1.0)
    room_factor = ROOM_MULTIPLIERS.get(room_category, 1.0)

    effective_stay = (
        stay_days if stay_days is not None else int(treatment.typical_stay_days or 0)
    )
    if room_category == "OPD / Daycare":
        effective_stay = 0

    combined_multiplier = city_factor * hosp_factor

    consult_typical = round(float(treatment.base_consultation_fee) * city_factor * (0.85 if hosp_factor < 1 else 1.0), 0)
    proc_typical = round(float(treatment.base_procedure_cost) * combined_multiplier * room_factor, 0)
    diag_typical = round(float(treatment.base_diagnostics_cost) * city_factor * (0.85 if hosp_factor < 1 else 1.05), 0)
    room_daily = ROOM_CATEGORY_DAILY_CHARGES.get(room_category, 0.0) * city_factor * (0.7 if hosp_factor < 0.8 else 1.0)
    room_typical = round(room_daily * effective_stay, 0)
    meds_typical = round(float(treatment.base_medicines_cost) * city_factor, 0)
    followup_typical = round(float(treatment.base_followup_cost) * city_factor, 0)

    breakdown = [
        {
            "item": "Specialist Consultation & Pre-Assessment",
            "min": round(consult_typical * 0.85, 0),
            "typical": consult_typical,
            "max": round(consult_typical * 1.2, 0),
        },
        {
            "item": f"{treatment.category} / Primary Clinical Fee",
            "min": round(proc_typical * 0.86, 0),
            "typical": proc_typical,
            "max": round(proc_typical * 1.22, 0),
        },
        {
            "item": "Diagnostics, Lab & Radiology",
            "min": round(diag_typical * 0.85, 0),
            "typical": diag_typical,
            "max": round(diag_typical * 1.25, 0),
        },
        {
            "item": f"Room / Bed Charges ({room_category}, {effective_stay} day(s))",
            "min": round(room_typical * 0.9, 0),
            "typical": room_typical,
            "max": round(room_typical * 1.2, 0),
        },
        {
            "item": "Medicines & Surgical Consumables",
            "min": round(meds_typical * 0.8, 0),
            "typical": meds_typical,
            "max": round(meds_typical * 1.3, 0),
        },
        {
            "item": "Post-Treatment Follow-Up Consultations",
            "min": round(followup_typical * 0.85, 0),
            "typical": followup_typical,
            "max": round(followup_typical * 1.2, 0),
        },
    ]

    min_total = round(sum(row["min"] for row in breakdown), 0)
    typical_total = round(sum(row["typical"] for row in breakdown), 0)
    max_total = round(sum(row["max"] for row in breakdown), 0)

    cov_ratio = min(max(float(insurance_coverage_pct), 0.0), 95.0) / 100.0 if has_insurance else 0.0
    estimated_insurance_covered = round(typical_total * cov_ratio, 0)
    estimated_out_of_pocket = round(typical_total - estimated_insurance_covered, 0)

    trust_equivalent = round(
        typical_total * (HOSPITAL_CATEGORY_FACTORS["Government / Trust"] / hosp_factor),
        0,
    )
    potential_savings_vs_corporate = max(
        round(
            typical_total * (HOSPITAL_CATEGORY_FACTORS["Multi-Specialty"] / hosp_factor)
            - typical_total,
            0,
        ),
        0,
    )

    return {
        "treatment": {
            "id": treatment.id,
            "name": treatment.name,
            "category": treatment.category,
            "code": treatment.code,
            "description": treatment.description,
        },
        "parameters": {
            "city": city,
            "hospital_category": hospital_category,
            "room_category": room_category,
            "stay_days": effective_stay,
            "has_insurance": has_insurance,
            "insurance_coverage_pct": insurance_coverage_pct if has_insurance else 0,
        },
        "summary": {
            "min_total": min_total,
            "typical_total": typical_total,
            "max_total": max_total,
            "estimated_insurance_covered": estimated_insurance_covered,
            "estimated_out_of_pocket": estimated_out_of_pocket,
            "trust_hospital_reference": trust_equivalent,
            "savings_vs_corporate": potential_savings_vs_corporate,
        },
        "confidence": {
            "level": treatment.confidence_level,
            "data_source": treatment.data_source,
            "note": "Actual hospital invoices vary based on comorbidities, implants, and insurer room-rent sub-limits.",
        },
        "breakdown": breakdown,
        "potential_additional_expenses": treatment.additional_expense_notes or [],
    }
