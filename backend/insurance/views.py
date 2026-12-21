from django.db.models import Q
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from insurance.management.commands.seed_insurance import ensure_verified_insurance_seeded
from insurance.models import InsuranceCompany, InsuranceEligibilityCheck, InsurancePlan
from insurance.serializers import (
    FindInsuranceInputSerializer,
    InsuranceCompareInputSerializer,
    InsuranceCompanySerializer,
    InsurancePlanDetailSerializer,
    InsurancePlanListSerializer,
)
from insurance.services.insurance_matcher import (
    MANDATORY_INSURANCE_DISCLAIMER,
    SENSITIVE_KEYS,
    build_plan_comparison,
    get_network_hospitals_for_plan,
    match_insurance_plans,
    sanitize_insurance_answers,
)


def _ensure_insurance_seeded():
    if not InsurancePlan.objects.exists():
        ensure_verified_insurance_seeded()


class InsuranceCompanyListView(APIView):
    """List verified insurance companies."""

    permission_classes = [AllowAny]

    def get(self, request):
        _ensure_insurance_seeded()
        companies = InsuranceCompany.objects.all()
        return Response(InsuranceCompanySerializer(companies, many=True).data)


class InsurancePlanListView(APIView):
    """Browse, search, and filter verified health insurance plans."""

    permission_classes = [AllowAny]

    def get(self, request):
        _ensure_insurance_seeded()
        qs = InsurancePlan.objects.filter(is_active=True).select_related("company")

        q = (request.query_params.get("q") or "").strip()
        insurance_type = (request.query_params.get("type") or "").strip()
        company = (request.query_params.get("company") or "").strip()
        min_coverage = (request.query_params.get("min_coverage") or "").strip()

        if q:
            qs = qs.filter(
                Q(plan_name__icontains=q)
                | Q(short_description__icontains=q)
                | Q(description__icontains=q)
                | Q(company__name__icontains=q)
                | Q(room_rent_limits__icontains=q)
            )

        if insurance_type and insurance_type.lower() != "all":
            t_low = insurance_type.lower()
            if t_low == "individual":
                qs = qs.filter(Q(insurance_type__iexact="Individual") | Q(supports_self=True))
            elif t_low == "family floater":
                qs = qs.filter(
                    Q(insurance_type__iexact="Family Floater") | Q(supports_family=True)
                )
            elif t_low == "senior citizen":
                qs = qs.filter(
                    Q(insurance_type__iexact="Senior Citizen") | Q(supports_parents=True)
                )
            else:
                qs = qs.filter(insurance_type__iexact=insurance_type)

        if company and company.lower() != "all":
            qs = qs.filter(
                Q(company__slug__iexact=company) | Q(company__name__icontains=company)
            )

        if min_coverage and min_coverage.lower() != "all":
            try:
                min_cov_int = int(min_coverage)
                qs = qs.filter(coverage_amount_max__gte=min_cov_int)
            except ValueError:
                pass

        return Response(
            {
                "total_count": qs.count(),
                "disclaimer": MANDATORY_INSURANCE_DISCLAIMER,
                "plans": InsurancePlanListSerializer(qs, many=True).data,
            }
        )


class InsurancePlanDetailView(APIView):
    """View full plan details plus empanelled network hospitals from CarePilot hospital database."""

    permission_classes = [AllowAny]

    def get(self, request, identifier):
        _ensure_insurance_seeded()
        plan = (
            InsurancePlan.objects.select_related("company")
            .filter(slug=identifier, is_active=True)
            .first()
        )
        if not plan:
            try:
                plan = (
                    InsurancePlan.objects.select_related("company")
                    .filter(id=identifier, is_active=True)
                    .first()
                )
            except Exception:
                plan = None
        if not plan:
            return Response({"error": "Insurance plan not found."}, status=status.HTTP_404_NOT_FOUND)

        city = (request.query_params.get("city") or "").strip()
        network_hospitals = get_network_hospitals_for_plan(plan, city=city)
        data = InsurancePlanDetailSerializer(plan).data
        data["network_hospitals"] = network_hospitals
        data["disclaimer"] = MANDATORY_INSURANCE_DISCLAIMER
        return Response(data)


class FindInsuranceView(APIView):
    """Rule-based matching questionnaire endpoint explaining why plans fit user requirements."""

    permission_classes = [AllowAny]

    def post(self, request):
        _ensure_insurance_seeded()

        for k in (request.data or {}):
            if str(k).lower() in SENSITIVE_KEYS:
                return Response(
                    {"error": f"Sensitive field '{k}' must not be submitted."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        ser = FindInsuranceInputSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        validated = ser.validated_data

        if validated.get("has_pre_existing_conditions") == "yes" and not validated.get("consent_given"):
            return Response(
                {
                    "error": "Please confirm consent before submitting pre-existing health condition details."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        plans = list(InsurancePlan.objects.filter(is_active=True).select_related("company"))
        matched = match_insurance_plans(plans, validated)

        check_id = None
        if validated.get("consent_given"):
            rec = InsuranceEligibilityCheck.objects.create(
                user=request.user if request.user and request.user.is_authenticated else None,
                answers=sanitize_insurance_answers(validated),
                results={"counts": matched["counts"]},
                consent_given=True,
            )
            check_id = str(rec.id)

        return Response({"check_id": check_id, **matched}, status=status.HTTP_200_OK)


class CompareInsuranceView(APIView):
    """Side-by-side comparison of 2 to 3 selected health insurance plans."""

    permission_classes = [AllowAny]

    def post(self, request):
        _ensure_insurance_seeded()
        ser = InsuranceCompareInputSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        raw_ids = ser.validated_data["plan_ids"]

        plans = list(
            InsurancePlan.objects.select_related("company").filter(
                Q(id__in=raw_ids) | Q(slug__in=raw_ids),
                is_active=True,
            )
        )
        if len(plans) < 2:
            return Response(
                {"error": "Please select at least 2 valid plans to compare (up to 3)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(build_plan_comparison(plans[:3]), status=status.HTTP_200_OK)


class InsuranceNetworkHospitalsView(APIView):
    """Retrieve verified hospitals supporting a given insurance plan."""

    permission_classes = [AllowAny]

    def get(self, request, identifier):
        _ensure_insurance_seeded()
        plan = InsurancePlan.objects.filter(slug=identifier, is_active=True).first()
        if not plan:
            try:
                plan = InsurancePlan.objects.filter(id=identifier, is_active=True).first()
            except Exception:
                plan = None
        if not plan:
            return Response({"error": "Insurance plan not found."}, status=status.HTTP_404_NOT_FOUND)

        city = (request.query_params.get("city") or "").strip()
        hospitals = get_network_hospitals_for_plan(plan, city=city)
        return Response(
            {
                "plan_id": str(plan.id),
                "plan_name": plan.plan_name,
                "company_name": plan.company.name,
                "hospitals": hospitals,
            }
        )
