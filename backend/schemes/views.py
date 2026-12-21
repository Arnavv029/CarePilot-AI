from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from schemes.management.commands.seed_schemes import ensure_verified_schemes_seeded
from schemes.models import EligibilityCheck, SavedScheme, Scheme
from schemes.serializers import (
    EligibilityCheckInputSerializer,
    EligibilityCheckSerializer,
    SavedSchemeSerializer,
    SchemeDetailSerializer,
    SchemeListSerializer,
)
from schemes.services.eligibility_engine import (
    SENSITIVE_KEYS_BLOCKLIST,
    evaluate_all_schemes,
    sanitize_answers,
)
from schemes.services.myscheme_client import get_myscheme_integration_status

ALLOWED_CATEGORIES = [
    "Health Insurance",
    "Financial Assistance",
    "Maternity and Child Healthcare",
    "Senior Citizen Healthcare",
    "Disability Support",
    "General Healthcare",
    "Other Healthcare Benefits",
]


def _ensure_schemes_ready():
    if not Scheme.objects.exists():
        ensure_verified_schemes_seeded()


def _filter_schemes_queryset(request):
    _ensure_schemes_ready()
    qs = Scheme.objects.filter(is_active=True)

    q = (request.query_params.get("q") or "").strip()
    category = (request.query_params.get("category") or "").strip()
    state = (request.query_params.get("state") or "").strip()
    gov_level = (request.query_params.get("government_level") or "").strip()
    sort_by = (request.query_params.get("sort") or "alpha").strip().lower()

    if q:
        qs = qs.filter(
            Q(name__icontains=q)
            | Q(short_description__icontains=q)
            | Q(description__icontains=q)
            | Q(main_benefit__icontains=q)
            | Q(department__icontains=q)
            | Q(category__icontains=q)
        )

    if category and category.lower() != "all":
        qs = qs.filter(category__iexact=category)

    if gov_level and gov_level.lower() != "all":
        if gov_level.lower().startswith("central"):
            qs = qs.filter(government_level__iexact="Central")
        elif gov_level.lower().startswith("state"):
            qs = qs.filter(government_level__iexact="State")

    items = list(qs)

    if state and state.lower() != "all":
        s_lower = state.lower()
        if s_lower == "central government":
            items = [s for s in items if s.government_level == "Central"]
        elif s_lower == "other states":
            items = [
                s
                for s in items
                if any(
                    "all" in st.lower()
                    or (st.lower() != "madhya pradesh")
                    for st in (s.applicable_states or [])
                )
            ]
        else:
            items = [
                s
                for s in items
                if any(
                    s_lower in st.lower() or "all" in st.lower()
                    for st in (s.applicable_states or [])
                )
            ]

    if sort_by == "recent":
        items.sort(key=lambda s: s.last_verified_at, reverse=True)
    else:
        items.sort(key=lambda s: s.name.lower())

    return items


class SchemeListView(APIView):
    """List active verified schemes with filters and pagination."""

    permission_classes = [AllowAny]

    def get(self, request):
        items = _filter_schemes_queryset(request)
        total_count = len(items)

        try:
            page = max(int(request.query_params.get("page", 1)), 1)
        except ValueError:
            page = 1
        try:
            page_size = min(max(int(request.query_params.get("page_size", 12)), 1), 50)
        except ValueError:
            page_size = 12

        start = (page - 1) * page_size
        end = start + page_size
        paged_items = items[start:end]

        return Response(
            {
                "total_count": total_count,
                "page": page,
                "page_size": page_size,
                "has_more": end < total_count,
                "integration": get_myscheme_integration_status(),
                "schemes": SchemeListSerializer(paged_items, many=True).data,
            }
        )


class SchemeSearchView(APIView):
    """Search active verified schemes by keyword, benefit, category or state."""

    permission_classes = [AllowAny]

    def get(self, request):
        items = _filter_schemes_queryset(request)
        return Response(
            {
                "total_count": len(items),
                "schemes": SchemeListSerializer(items, many=True).data,
            }
        )


class SchemeCategoriesView(APIView):
    """Return standard scheme categories with active counts."""

    permission_classes = [AllowAny]

    def get(self, request):
        _ensure_schemes_ready()
        counts = {}
        for s in Scheme.objects.filter(is_active=True):
            counts[s.category] = counts.get(s.category, 0) + 1
        return Response(
            {
                "categories": [
                    {"name": c, "count": counts.get(c, 0)} for c in ALLOWED_CATEGORIES
                ]
            }
        )


class SchemeStatesView(APIView):
    """Return supported state / government scope filter options."""

    permission_classes = [AllowAny]

    def get(self, request):
        _ensure_schemes_ready()
        return Response(
            {
                "states": [
                    {"id": "All", "label": "All Applicable States"},
                    {"id": "Central Government", "label": "Central Government"},
                    {"id": "Madhya Pradesh", "label": "Madhya Pradesh"},
                    {"id": "Other States", "label": "Other States (Central Pan-India)"},
                ]
            }
        )


class SchemeDetailView(APIView):
    """Retrieve complete details for an individual scheme by UUID or slug."""

    permission_classes = [AllowAny]

    def get(self, request, identifier):
        _ensure_schemes_ready()
        scheme = Scheme.objects.filter(slug=identifier, is_active=True).first()
        if not scheme:
            try:
                scheme = Scheme.objects.filter(id=identifier, is_active=True).first()
            except Exception:
                scheme = None
        if not scheme:
            return Response({"error": "Scheme not found."}, status=status.HTTP_404_NOT_FOUND)

        is_saved = False
        saved_record_id = None
        if request.user and request.user.is_authenticated:
            saved = SavedScheme.objects.filter(user=request.user, scheme=scheme).first()
            if saved:
                is_saved = True
                saved_record_id = str(saved.id)

        data = SchemeDetailSerializer(scheme).data
        data["is_saved"] = is_saved
        data["saved_id"] = saved_record_id
        data["disclaimer"] = (
            "CarePilot AI provides verified information and links you to the official portal; "
            "it does not submit applications or determine official government eligibility."
        )
        return Response(data)


class CheckEligibilityView(APIView):
    """Rule-based deterministic eligibility check across all verified schemes."""

    permission_classes = [AllowAny]

    def post(self, request):
        _ensure_schemes_ready()

        # Reject unnecessary sensitive keys explicitly if passed
        for k in (request.data or {}):
            if str(k).lower() in SENSITIVE_KEYS_BLOCKLIST:
                return Response(
                    {
                        "error": (
                            f"Field '{k}' must not be submitted. CarePilot AI never collects "
                            "Aadhaar numbers, bank accounts, or passwords."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

        input_ser = EligibilityCheckInputSerializer(data=request.data)
        input_ser.is_valid(raise_exception=True)
        validated = input_ser.validated_data
        consent_given = bool(validated.get("consent_given", False))

        schemes = list(Scheme.objects.filter(is_active=True))
        evaluation = evaluate_all_schemes(schemes, validated)

        check_id = None
        if consent_given:
            safe_answers = sanitize_answers(validated)
            record = EligibilityCheck.objects.create(
                user=request.user if request.user and request.user.is_authenticated else None,
                answers=safe_answers,
                results={
                    "counts": evaluation["counts"],
                    "potentially_eligible_ids": [
                        r["scheme_id"]
                        for r in evaluation["results"]
                        if r["status"] == "Potentially Eligible"
                    ],
                },
                consent_given=True,
            )
            check_id = str(record.id)

        return Response(
            {
                "check_id": check_id,
                "consent_recorded": consent_given,
                **evaluation,
            },
            status=status.HTTP_200_OK,
        )


class EligibilityHistoryView(APIView):
    """Return past eligibility checks for the authenticated user only."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = EligibilityCheck.objects.filter(user=request.user)[:15]
        return Response(EligibilityCheckSerializer(qs, many=True).data)


class SavedSchemeListCreateView(APIView):
    """List or save schemes for the authenticated user (prevents duplicates)."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = SavedScheme.objects.filter(user=request.user).select_related("scheme")
        return Response(SavedSchemeSerializer(qs, many=True).data)

    def post(self, request):
        scheme_id = request.data.get("scheme_id") or request.data.get("scheme")
        if not scheme_id:
            return Response(
                {"error": "scheme_id is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        scheme = get_object_or_404(Scheme, id=scheme_id, is_active=True)
        saved_obj, created = SavedScheme.objects.get_or_create(
            user=request.user,
            scheme=scheme,
        )
        return Response(
            {
                "created": created,
                "saved_scheme": SavedSchemeSerializer(saved_obj).data,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class SavedSchemeDeleteView(APIView):
    """Remove a saved scheme owned by the authenticated user."""

    permission_classes = [IsAuthenticated]

    def delete(self, request, item_id):
        saved = SavedScheme.objects.filter(user=request.user, id=item_id).first()
        if not saved:
            saved = SavedScheme.objects.filter(
                user=request.user, scheme_id=item_id
            ).first()
        if not saved:
            return Response(
                {"error": "Saved scheme not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        saved.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
