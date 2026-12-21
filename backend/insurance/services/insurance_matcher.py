"""Deterministic Rule-Based Insurance Matching, Comparison & Hospital Network Service."""

from __future__ import annotations

from typing import Any

from insurance.models import InsurancePlan
from navigator.models import Facility

MANDATORY_INSURANCE_DISCLAIMER = (
    "CarePilot AI provides informational comparisons and preliminary suggestions only—it is not an "
    "insurance broker or authorized seller. Indicative premium guides are not binding insurer quotes. "
    "Always verify exact premiums, waiting periods, and policy wording on the insurer's official website."
)

SENSITIVE_KEYS = {
    "aadhaar",
    "aadhaar_number",
    "pan",
    "pan_number",
    "bank_account",
    "account_number",
    "password",
}


def sanitize_insurance_answers(raw: dict[str, Any]) -> dict[str, Any]:
    return {
        k: v
        for k, v in (raw or {}).items()
        if str(k).lower() not in SENSITIVE_KEYS
    }


def get_network_hospitals_for_plan(plan: InsurancePlan, city: str = "") -> list[dict[str, Any]]:
    """Query verified hospitals from the navigator Facility catalog that accept cashless insurance."""
    qs = Facility.objects.filter(
        facility_type="hospital",
        accepts_cashless_insurance=True,
    )
    if city:
        city_matches = qs.filter(city__iexact=city.strip())
        if city_matches.exists():
            qs = city_matches

    cats = plan.supported_hospital_categories or []
    if cats:
        cat_matches = qs.filter(category__in=cats)
        if cat_matches.exists():
            qs = cat_matches

    return [
        {
            "id": h.id,
            "name": h.name,
            "category": h.category,
            "city": h.city,
            "area": h.area,
            "address": h.address,
            "rating": h.rating,
            "accreditation": h.accreditation,
            "has_24x7_emergency": h.has_24x7_emergency,
            "has_icu": h.has_icu,
        }
        for h in qs[:8]
    ]


def match_insurance_plans(plans: list[InsurancePlan], raw_answers: dict[str, Any]) -> dict[str, Any]:
    """Rule-based matching explaining clearly why each plan fits or has cautions."""
    answers = sanitize_insurance_answers(raw_answers)

    age = answers.get("age")
    try:
        age = int(age) if age not in (None, "") else None
    except (TypeError, ValueError):
        age = None

    family_members = answers.get("family_members") or 1
    try:
        family_members = max(int(family_members), 1)
    except (TypeError, ValueError):
        family_members = 1

    who = (answers.get("who_needs_insurance") or "self").strip().lower()
    annual_budget = answers.get("annual_budget")
    try:
        annual_budget = int(annual_budget) if annual_budget not in (None, "") else None
    except (TypeError, ValueError):
        annual_budget = None

    desired_cov = answers.get("desired_coverage")
    try:
        desired_cov = int(desired_cov) if desired_cov not in (None, "") else None
    except (TypeError, ValueError):
        desired_cov = None

    has_ped = str(answers.get("has_pre_existing_conditions") or "").lower() in ("yes", "true")
    ped_details = (answers.get("pre_existing_details") or "").strip()
    city = (answers.get("city") or "").strip()

    evaluated = []
    for plan in plans:
        reasons: list[str] = []
        cautions: list[str] = []
        failed: list[str] = []

        # 1. Age rules
        if age is not None:
            if age < plan.min_entry_age:
                failed.append(
                    f"Minimum adult entry age is {plan.min_entry_age} years (entered: {age})"
                )
            elif plan.max_entry_age is not None and age > plan.max_entry_age:
                failed.append(
                    f"Maximum entry age for this plan is {plan.max_entry_age} years (entered: {age})"
                )
            else:
                reasons.append(f"Eligible for entry age {age} years")

        # 2. Who needs insurance (self / family / parents)
        if who == "family":
            if not plan.supports_family:
                failed.append("Designed primarily as an individual/senior plan rather than a family floater")
            else:
                reasons.append(f"Supports family floater cover for {family_members} member(s)")
        elif who == "parents":
            if not plan.supports_parents:
                failed.append("Does not support dedicated parent/senior coverage")
            else:
                reasons.append("Covers parents / senior citizens cleanly")
        else:
            if plan.supports_self:
                reasons.append("Covers individual self-coverage")

        # 3. Desired Sum Insured
        if desired_cov is not None:
            if desired_cov < plan.coverage_amount_min or desired_cov > plan.coverage_amount_max:
                cautions.append(
                    f"Plan coverage tier ({plan.coverage_display}) differs slightly from requested ₹{desired_cov:,}"
                )
            else:
                reasons.append(f"Offers your desired ₹{desired_cov:,} sum insured")

        # 4. Budget guidance (indicative only)
        if annual_budget is not None:
            if annual_budget >= plan.indicative_annual_budget_min:
                reasons.append(
                    f"Fits within your ₹{annual_budget:,} indicative yearly budget range (confirm exact quote on insurer site)"
                )
            else:
                cautions.append(
                    f"Indicative entry cost starts around ₹{plan.indicative_annual_budget_min:,}+/yr — may exceed ₹{annual_budget:,} budget"
                )

        # 5. Pre-existing condition transparency
        ped_months = (plan.waiting_periods or {}).get("pre_existing_months", 36)
        if has_ped:
            if ped_months <= 12:
                reasons.append(
                    f"Shorter {ped_months}-month pre-existing disease waiting period"
                )
            else:
                cautions.append(
                    f"Carries a {ped_months}-month IRDAI-capped waiting period for declared conditions"
                    + (f" ({ped_details})" if ped_details else "")
                )

        if "no room rent capping" in plan.room_rent_limits.lower() or "no sub-limit" in plan.room_rent_limits.lower() or "at actuals" in plan.room_rent_limits.lower():
            reasons.append("No room rent capping (helps avoid proportionate hospital bill deductions)")
        elif "capped" in plan.room_rent_limits.lower() or "sub-limit" in plan.room_rent_limits.lower():
            cautions.append(f"Room rent policy: {plan.room_rent_limits}")

        if "co-payment" in plan.co_payment_info.lower() and not plan.co_payment_info.lower().startswith("0%"):
            cautions.append(f"Co-payment clause: {plan.co_payment_info}")

        if failed:
            status = "Not Suitable Based on Criteria"
        elif len(cautions) == 0:
            status = "Strong Match"
        else:
            status = "Good Match (Review Conditions)"

        hospitals = get_network_hospitals_for_plan(plan, city=city)
        evaluated.append(
            {
                "plan_id": str(plan.id),
                "slug": plan.slug,
                "plan_name": plan.plan_name,
                "company_name": plan.company.name,
                "company_logo": plan.company.logo_url,
                "insurance_type": plan.insurance_type,
                "coverage_display": plan.coverage_display,
                "premium_info": plan.premium_info,
                "premium_is_indicative": plan.premium_is_indicative,
                "co_payment_info": plan.co_payment_info,
                "waiting_period_summary": plan.waiting_period_summary,
                "room_rent_limits": plan.room_rent_limits,
                "match_status": status,
                "match_reasons": reasons,
                "caution_notes": cautions,
                "failed_conditions": failed,
                "purchase_url": plan.purchase_url,
                "network_hospital_count": len(hospitals),
                "network_hospitals_preview": hospitals[:3],
            }
        )

    rank = {
        "Strong Match": 0,
        "Good Match (Review Conditions)": 1,
        "Not Suitable Based on Criteria": 2,
    }
    evaluated.sort(key=lambda x: (rank.get(x["match_status"], 9), x["company_name"], x["plan_name"]))

    return {
        "disclaimer": MANDATORY_INSURANCE_DISCLAIMER,
        "counts": {
            "total": len(evaluated),
            "strong_match": sum(1 for x in evaluated if x["match_status"] == "Strong Match"),
            "good_match": sum(
                1 for x in evaluated if x["match_status"] == "Good Match (Review Conditions)"
            ),
            "not_suitable": sum(
                1 for x in evaluated if x["match_status"] == "Not Suitable Based on Criteria"
            ),
        },
        "matches": evaluated,
    }


def build_plan_comparison(plans: list[InsurancePlan]) -> dict[str, Any]:
    """Build side-by-side comparison and highlight key differences across up to 3 selected plans."""
    rows = []
    for p in plans:
        hospitals = get_network_hospitals_for_plan(p)
        rows.append(
            {
                "id": str(p.id),
                "slug": p.slug,
                "company_name": p.company.name,
                "company_logo": p.company.logo_url,
                "plan_name": p.plan_name,
                "insurance_type": p.insurance_type,
                "premium_info": p.premium_info,
                "coverage_display": p.coverage_display,
                "hospital_network": p.network_hospital_info,
                "local_network_hospitals": hospitals[:4],
                "waiting_period": p.waiting_period_summary,
                "room_rent_limits": p.room_rent_limits,
                "pre_existing_disease_coverage": p.pre_existing_disease_coverage,
                "co_payment_info": p.co_payment_info,
                "benefits": p.benefits,
                "exclusions": p.exclusions,
                "purchase_url": p.purchase_url,
                "last_verified_at": str(p.last_verified_at),
            }
        )

    highlights = []
    if len(rows) >= 2:
        # Highlight key differences clearly for beginners
        ped_waits = {r["plan_name"]: r["pre_existing_disease_coverage"] for r in rows}
        room_rules = {r["plan_name"]: r["room_rent_limits"] for r in rows}
        if len(set(ped_waits.values())) > 1:
            highlights.append(
                "Pre-Existing Disease (PED) Waiting Period differs across selected plans (e.g. 12 months vs. 36 months)."
            )
        if len(set(room_rules.values())) > 1:
            highlights.append(
                "Room Rent Policies differ—plans with 'No Room Rent Capping' help avoid proportionate hospital bill deductions."
            )
        copays = [r["plan_name"] for r in rows if "30%" in r["co_payment_info"]]
        if copays:
            highlights.append(
                f"{', '.join(copays)} has a mandatory 30% co-payment on claims, whereas 0% co-pay plans pay the full eligible claim."
            )

    return {
        "disclaimer": MANDATORY_INSURANCE_DISCLAIMER,
        "count": len(rows),
        "plans": rows,
        "key_differences": highlights,
    }
