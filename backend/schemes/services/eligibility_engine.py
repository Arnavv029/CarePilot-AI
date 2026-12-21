"""Deterministic Rule-Based Government Scheme Eligibility Matching Engine.

Never uses an LLM or random guess to decide scheme eligibility.
Every condition in Scheme.eligibility_rules is evaluated against user answers
into: matched_conditions, failed_conditions, and missing_information.
"""

from __future__ import annotations

from typing import Any

from schemes.models import Scheme

MANDATORY_DISCLAIMER = (
    "These results are preliminary suggestions based on the information you provided. "
    "Final eligibility is determined by the concerned government department."
)

SENSITIVE_KEYS_BLOCKLIST = {
    "aadhaar",
    "aadhaar_number",
    "aadhar",
    "aadhar_number",
    "bank_account",
    "account_number",
    "ifsc",
    "pan",
    "password",
}


def sanitize_answers(raw_answers: dict[str, Any]) -> dict[str, Any]:
    """Strip any unexpected sensitive fields and normalize safe questionnaire inputs."""
    cleaned: dict[str, Any] = {}
    for k, v in (raw_answers or {}).items():
        if str(k).lower() in SENSITIVE_KEYS_BLOCKLIST:
            continue
        cleaned[k] = v
    return cleaned


def _parse_int(val: Any) -> int | None:
    if val in (None, "", "prefer_not_to_say"):
        return None
    try:
        return int(float(val))
    except (TypeError, ValueError):
        return None


def _norm_str(val: Any) -> str:
    return str(val or "").strip()


def evaluate_scheme_for_answers(scheme: Scheme, answers: dict[str, Any]) -> dict[str, Any]:
    """Evaluate structured eligibility rules for one scheme against user answers."""
    rules: dict[str, Any] = scheme.eligibility_rules or {}
    matched: list[str] = []
    failed: list[str] = []
    missing: list[str] = []

    age = _parse_int(answers.get("age"))
    gender = _norm_str(answers.get("gender")).lower()
    state = _norm_str(answers.get("state"))
    residence = _norm_str(answers.get("residence_type")).lower()
    annual_income = _parse_int(answers.get("annual_income"))
    disability_raw = answers.get("disability_status")
    marital_status = _norm_str(answers.get("marital_status")).lower()
    employment_status = _norm_str(answers.get("employment_status")).lower()
    social_category = _norm_str(answers.get("social_category")).lower()
    has_ayushman = answers.get("has_ayushman_card")

    # 1. Age rules
    min_age = rules.get("minimum_age")
    max_age = rules.get("maximum_age")
    if min_age is not None or max_age is not None:
        if age is None:
            missing.append("Age is required to check age eligibility")
        else:
            age_ok = True
            if min_age is not None and age < int(min_age):
                failed.append(f"Minimum age required is {min_age} years (entered: {age})")
                age_ok = False
            if max_age is not None and age > int(max_age):
                failed.append(f"Maximum eligible age is {max_age} years (entered: {age})")
                age_ok = False
            if age_ok:
                if min_age is not None and max_age is not None:
                    matched.append(f"Age {age} falls within {min_age}–{max_age} years")
                elif min_age is not None:
                    matched.append(f"Age {age} meets minimum age ({min_age}+ years)")
                elif max_age is not None:
                    matched.append(f"Age {age} meets maximum age (up to {max_age} years)")

    # 2. Applicable state rules
    allowed_states = rules.get("applicable_states") or []
    if allowed_states and "all" not in [s.lower() for s in allowed_states]:
        if not state:
            missing.append(
                f"State of residence is needed (applicable only to: {', '.join(allowed_states)})"
            )
        else:
            norm_allowed = {s.lower() for s in allowed_states}
            if state.lower() in norm_allowed:
                matched.append(f"Applicable to residents of {state}")
            else:
                failed.append(
                    f"Scheme is limited to {', '.join(allowed_states)} (entered: {state})"
                )
    else:
        matched.append("Available across all Indian States & Union Territories")

    # 3. Gender rules
    req_gender = _norm_str(rules.get("gender") or "all").lower()
    if req_gender != "all":
        if not gender or gender == "prefer_not_to_say":
            missing.append(f"Gender information needed (scheme applies to {req_gender} beneficiaries)")
        elif gender == req_gender:
            matched.append(f"Matches beneficiary gender requirement ({req_gender.title()})")
        else:
            failed.append(f"Scheme applies to {req_gender.title()} beneficiaries")

    # 4. Residence type rules (rural/urban)
    req_residence = [r.lower() for r in (rules.get("residence_types") or []) if r]
    if req_residence and "all" not in req_residence:
        if not residence:
            missing.append("Rural / Urban residence status needed")
        elif residence in req_residence:
            matched.append(f"Matches {residence.title()} residence criteria")
        else:
            failed.append(
                f"Applies to {' / '.join(r.title() for r in req_residence)} areas only"
            )

    # 5. Annual family income rules
    max_income = rules.get("maximum_annual_income")
    if max_income is not None:
        if annual_income is None:
            missing.append(
                f"Annual family income needed (guideline threshold up to ₹{int(max_income):,})"
            )
        elif annual_income <= int(max_income):
            matched.append(
                f"Annual family income ₹{annual_income:,} is within ₹{int(max_income):,} guideline"
            )
        else:
            failed.append(
                f"Annual family income ₹{annual_income:,} exceeds ₹{int(max_income):,} threshold"
            )

    # 6. Disability requirement
    if rules.get("requires_disability"):
        if disability_raw in (None, "", "prefer_not_to_say", "not_sure"):
            missing.append("Disability status (with UDID/certificate) is required")
        elif disability_raw is True or str(disability_raw).lower() in ("yes", "true"):
            matched.append("Matches disability support criterion (UDID / Certificate required)")
        else:
            failed.append("Intended specifically for persons with eligible disabilities")

    # 7. Marital status (if specified)
    req_marital = [m.lower() for m in (rules.get("marital_statuses") or []) if m]
    if req_marital and "all" not in req_marital:
        if not marital_status:
            missing.append("Marital status is needed")
        elif marital_status in req_marital:
            matched.append(f"Matches marital status requirement ({marital_status.title()})")
        else:
            failed.append(
                f"Applies to {', '.join(m.title() for m in req_marital)} applicants"
            )

    # 8. Employment status (if specified)
    req_emp = [e.lower() for e in (rules.get("employment_statuses") or []) if e]
    if req_emp and "all" not in req_emp:
        if not employment_status:
            missing.append("Employment / occupation status is needed")
        elif employment_status in req_emp:
            matched.append(f"Matches occupation/employment criteria ({employment_status.title()})")
        else:
            failed.append(
                f"Specific to {', '.join(e.title() for e in req_emp)}"
            )

    # 9. Social category (if strictly specified)
    req_social = [s.lower() for s in (rules.get("social_categories") or []) if s]
    if req_social and "all" not in req_social:
        if not social_category or social_category == "prefer_not_to_say":
            missing.append("Social category information may affect priority eligibility")
        elif social_category in req_social:
            matched.append(f"Matches social category priority ({social_category.upper()})")

    # 10. Excluded Ayushman card check (if rule marks already-enrolled exclusion)
    if rules.get("excludes_ayushman_holders"):
        if has_ayushman in (True, "yes", "Yes"):
            failed.append(
                "Note: Marked as already holding an active Ayushman Bharat card for this household"
            )
        elif has_ayushman in (False, "no", "No"):
            matched.append("Household does not yet hold an Ayushman Bharat card")

    # 11. Goal alignment scoring (for ordering helpful matches first)
    goal_tags = set(rules.get("preferred_goals") or [])
    user_goals = set()
    if answers.get("seeking_health_insurance"):
        user_goals.add("insurance")
    if answers.get("seeking_maternity"):
        user_goals.add("maternity")
    if answers.get("seeking_child_health"):
        user_goals.add("child_health")
    if answers.get("seeking_senior_citizen"):
        user_goals.add("senior_citizen")
    if answers.get("seeking_general_health"):
        user_goals.add("general_health")

    goal_overlap = sorted(goal_tags.intersection(user_goals))
    if goal_overlap:
        matched.append(
            "Matches your selected healthcare goal(s): "
            + ", ".join(g.replace("_", " ").title() for g in goal_overlap)
        )

    # Determine final deterministic status (never treat missing info as eligible)
    if failed:
        status = "Not Eligible Based on Provided Information"
    elif missing:
        status = "Insufficient Information"
    else:
        status = "Potentially Eligible"

    return {
        "scheme_id": str(scheme.id),
        "slug": scheme.slug,
        "scheme_name": scheme.name,
        "department": scheme.department,
        "category": scheme.category,
        "government_level": scheme.government_level,
        "applicable_states": scheme.applicable_states,
        "status": status,
        "matched_conditions": matched,
        "failed_conditions": failed,
        "missing_information": missing,
        "goal_matched": bool(goal_overlap),
        "requires_manual_verification": bool(rules.get("requires_manual_verification")),
        "manual_verification_note": rules.get("manual_verification_note", ""),
        "main_benefit": scheme.main_benefit,
        "benefits": scheme.benefits,
        "required_documents": scheme.required_documents,
        "application_process": scheme.application_process,
        "application_url": scheme.application_url,
        "official_source_url": scheme.official_source_url,
        "logo_url": scheme.logo_url,
        "last_verified_at": str(scheme.last_verified_at),
    }


def evaluate_all_schemes(schemes, raw_answers: dict[str, Any]) -> dict[str, Any]:
    """Run rule-based eligibility evaluation across all active schemes."""
    answers = sanitize_answers(raw_answers)
    results = [evaluate_scheme_for_answers(s, answers) for s in schemes]

    # Sort cleanly: Potentially Eligible (goal matched first) -> Insufficient Info -> Not Eligible
    rank_map = {
        "Potentially Eligible": 0,
        "Insufficient Information": 1,
        "Not Eligible Based on Provided Information": 2,
    }
    results.sort(
        key=lambda r: (
            rank_map.get(r["status"], 9),
            0 if r["goal_matched"] else 1,
            r["scheme_name"],
        )
    )

    counts = {
        "total_evaluated": len(results),
        "potentially_eligible": sum(1 for r in results if r["status"] == "Potentially Eligible"),
        "insufficient_information": sum(
            1 for r in results if r["status"] == "Insufficient Information"
        ),
        "not_eligible": sum(
            1 for r in results if r["status"] == "Not Eligible Based on Provided Information"
        ),
    }
    return {
        "disclaimer": MANDATORY_DISCLAIMER,
        "counts": counts,
        "results": results,
    }
