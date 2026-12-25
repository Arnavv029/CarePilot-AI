from django.conf import settings
from django.db import connection
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from chat.services.gemini_service import is_gemini_configured
from navigator.management.commands.seed_healthcare_data import (
    ensure_healthcare_data_seeded,
)

from .models import (
    Doctor,
    Facility,
    LabTestCatalog,
    MedicalProcedure,
    MedicationOption,
    TreatmentCostDataset,
)
from .serializers import (
    CompareHospitalsRequestSerializer,
    CostEstimateRequestSerializer,
    DoctorSerializer,
    FacilitySerializer,
    LabTestCatalogSerializer,
    MLCostEstimatorRequestSerializer,
    MedicalProcedureSerializer,
    MedicationOptionSerializer,
    QuotationRequestSerializer,
    TreatmentCostDatasetSerializer,
)
from .services.cost_calculator import (
    calculate_out_of_pocket,
    generate_itemized_quotation,
)
from .services.discovery_service import (
    haversine_km,
    resolve_user_coords,
)
from .services.ml_comparison_service import (
    BHOPAL_AREA_COORDS,
    DISEASE_TREATMENT_CATALOG,
    predict_and_rank_hospitals,
)
from .services.ml_cost_estimator_service import (
    get_cost_dataset_catalog,
    predict_itemized_medical_cost,
)


def _parse_float(value):
    try:
        return float(value) if value not in (None, "") else None
    except (TypeError, ValueError):
        return None


class HealthCheckView(APIView):
    """Health check reporting backend readiness and Gemini API configuration."""

    def get(self, request):
        db_vendor = connection.vendor
        return Response(
            {
                "status": "ok",
                "service": "Smart Healthcare Navigator API",
                "gemini_configured": is_gemini_configured(),
                "gemini_model": getattr(settings, "GEMINI_MODEL", "gemini-3.5-flash-lite"),
                "database_backend": db_vendor,
                "persistent_db": db_vendor != "sqlite",
            }
        )


class ProcedureListView(APIView):
    """Search and filter reference medical procedures for cost comparison."""

    def get(self, request):
        if not MedicalProcedure.objects.exists():
            ensure_healthcare_data_seeded()
        qs = MedicalProcedure.objects.all()
        query = (request.query_params.get("q") or "").strip()
        category = (request.query_params.get("category") or "").strip()

        if query:
            qs = qs.filter(
                Q(name__icontains=query)
                | Q(cpt_code__icontains=query)
                | Q(description__icontains=query)
            )
        if category and category.lower() != "all":
            qs = qs.filter(category__iexact=category)

        return Response(MedicalProcedureSerializer(qs, many=True).data)


class MedicationListView(APIView):
    """Search reference brand-vs-generic prescription savings options."""

    def get(self, request):
        if not MedicationOption.objects.exists():
            ensure_healthcare_data_seeded()
        qs = MedicationOption.objects.all()
        query = (request.query_params.get("q") or "").strip()

        if query:
            qs = qs.filter(
                Q(brand_name__icontains=query)
                | Q(generic_name__icontains=query)
                | Q(drug_class__icontains=query)
                | Q(common_uses__icontains=query)
            )

        return Response(MedicationOptionSerializer(qs, many=True).data)


class EstimateCostView(APIView):
    """Calculate personalized out-of-pocket medical cost estimates."""

    def post(self, request):
        serializer = CostEstimateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = calculate_out_of_pocket(**serializer.validated_data)
        return Response(result, status=status.HTTP_200_OK)


class TreatmentListView(APIView):
    """List treatments and diagnostic packages for itemized quotation estimation."""

    def get(self, request):
        if not TreatmentCostDataset.objects.exists():
            ensure_healthcare_data_seeded()
        qs = TreatmentCostDataset.objects.all()
        query = (request.query_params.get("q") or "").strip()
        category = (request.query_params.get("category") or "").strip()
        if query:
            qs = qs.filter(
                Q(name__icontains=query)
                | Q(code__icontains=query)
                | Q(description__icontains=query)
            )
        if category and category.lower() != "all":
            qs = qs.filter(category__iexact=category)
        return Response(TreatmentCostDatasetSerializer(qs, many=True).data)


class QuotationGenerateView(APIView):
    """Generate itemized healthcare cost quotation with ranges, confidence, and data sources."""

    def post(self, request):
        serializer = QuotationRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        treatment = get_object_or_404(TreatmentCostDataset, id=data["treatment_id"])
        result = generate_itemized_quotation(
            treatment=treatment,
            city=data["city"],
            hospital_category=data["hospital_category"],
            room_category=data["room_category"],
            stay_days=data.get("stay_days"),
            has_insurance=data["has_insurance"],
            insurance_coverage_pct=data["insurance_coverage_pct"],
        )
        return Response(result, status=status.HTTP_200_OK)


class FacilityDiscoveryView(APIView):
    """Location-aware discovery of hospitals, clinics, diagnostic centers, and labs."""

    def get(self, request):
        if not Facility.objects.exists():
            ensure_healthcare_data_seeded()
        qs = Facility.objects.all()
        city = (request.query_params.get("city") or "").strip()
        facility_type = (request.query_params.get("type") or "").strip()
        category = (request.query_params.get("category") or "").strip()
        specialty = (request.query_params.get("specialty") or "").strip()
        query = (request.query_params.get("q") or "").strip()
        home_only = (request.query_params.get("home_collection") or "").lower() == "true"
        max_dist = _parse_float(request.query_params.get("max_distance"))
        lat = _parse_float(request.query_params.get("lat"))
        lng = _parse_float(request.query_params.get("lng"))

        if city and city.lower() != "all":
            qs = qs.filter(Q(city__icontains=city) | Q(area__icontains=city))
        if facility_type and facility_type.lower() != "all":
            qs = qs.filter(facility_type=facility_type)
        if category and category.lower() != "all":
            qs = qs.filter(category__iexact=category)
        if home_only:
            qs = qs.filter(home_sample_collection=True)
        if query:
            qs = qs.filter(
                Q(name__icontains=query)
                | Q(area__icontains=query)
                | Q(address__icontains=query)
            )

        user_lat, user_lng = resolve_user_coords(city if city and city.lower() != "all" else "Bhopal", lat, lng)
        results = []
        for fac in qs:
            if specialty and specialty.lower() != "all":
                specs = [s.lower() for s in (fac.specialties or [])]
                if not any(specialty.lower() in s for s in specs):
                    continue
            dist = haversine_km(user_lat, user_lng, fac.latitude, fac.longitude)
            if max_dist is not None and dist > max_dist:
                continue
            fac.distance_km = dist
            results.append(fac)

        results.sort(key=lambda item: item.distance_km)
        return Response(FacilitySerializer(results, many=True).data)


class DoctorDiscoveryView(APIView):
    """Location-aware discovery of nearby doctors with specialty, fee, and availability filters."""

    def get(self, request):
        if not Doctor.objects.exists():
            ensure_healthcare_data_seeded()
        qs = Doctor.objects.select_related("hospital").all()
        city = (request.query_params.get("city") or "").strip()
        specialty = (request.query_params.get("specialty") or "").strip()
        query = (request.query_params.get("q") or "").strip()
        available_today = (request.query_params.get("available_today") or "").lower() == "true"
        max_fee = _parse_float(request.query_params.get("max_fee"))
        lat = _parse_float(request.query_params.get("lat"))
        lng = _parse_float(request.query_params.get("lng"))

        if city and city.lower() != "all":
            qs = qs.filter(Q(city__icontains=city) | Q(hospital__area__icontains=city))
        if specialty and specialty.lower() != "all":
            qs = qs.filter(specialty__icontains=specialty)
        if available_today:
            qs = qs.filter(available_today=True)
        if max_fee is not None:
            qs = qs.filter(in_clinic_fee__lte=max_fee)
        if query:
            qs = qs.filter(
                Q(name__icontains=query)
                | Q(specialty__icontains=query)
                | Q(hospital__name__icontains=query)
                | Q(hospital__area__icontains=query)
            )

        user_lat, user_lng = resolve_user_coords(city if city and city.lower() != "all" else "Bhopal", lat, lng)
        docs = list(qs)
        for doc in docs:
            doc.distance_km = haversine_km(
                user_lat, user_lng, doc.hospital.latitude, doc.hospital.longitude
            )
        docs.sort(key=lambda d: (d.distance_km, -d.rating))
        return Response(DoctorSerializer(docs, many=True).data)


class CompareHospitalsView(APIView):
    """Compare Bhopal hospitals for a patient's disease, location, budget & hospital type."""

    def get(self, request):
        return Response(
            {
                "disease_options": DISEASE_TREATMENT_CATALOG,
                "bhopal_locations": list(BHOPAL_AREA_COORDS.keys()),
                "hospital_types": ["Any", "Government", "Trust", "Private"],
            }
        )

    def post(self, request):
        if not Facility.objects.exists():
            ensure_healthcare_data_seeded()
        serializer = CompareHospitalsRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        qs = Facility.objects.prefetch_related("doctors").filter(facility_type="hospital")
        if data.get("facility_ids"):
            qs = qs.filter(id__in=data["facility_ids"])
        elif data.get("city") and data["city"].lower() != "all":
            qs = qs.filter(city__icontains=data["city"])

        facilities = list(qs)
        if not facilities:
            facilities = list(Facility.objects.prefetch_related("doctors").all())

        treatment_obj = (
            TreatmentCostDataset.objects.filter(id=data["treatment_id"]).first()
            if data.get("treatment_id")
            else None
        )
        comparison_result = predict_and_rank_hospitals(
            facilities=facilities,
            disease_id=data.get("disease_id") or None,
            treatment_name=data.get("treatment") or None,
            patient_budget_inr=data.get("patient_budget_inr", 50000.0),
            preferred_hospital_type=data.get("preferred_hospital_type", "Any"),
            preferred_location=data.get("preferred_location", "All Bhopal"),
            emergency_required=data.get("emergency_required", False),
            nabh_only=data.get("nabh_only", False),
            treatment_obj=treatment_obj,
            user_lat=data.get("lat"),
            user_lng=data.get("lng"),
        )
        return Response(comparison_result, status=status.HTTP_200_OK)


class LabTestCatalogView(APIView):
    """Browse diagnostic lab tests & preventive packages for home sample collection."""

    def get(self, request):
        if not LabTestCatalog.objects.exists():
            ensure_healthcare_data_seeded()
        qs = LabTestCatalog.objects.all()
        query = (request.query_params.get("q") or "").strip()
        category = (request.query_params.get("category") or "").strip()
        if query:
            qs = qs.filter(
                Q(name__icontains=query)
                | Q(category__icontains=query)
                | Q(description__icontains=query)
            )
        if category and category.lower() != "all":
            qs = qs.filter(category__iexact=category)
        return Response(LabTestCatalogSerializer(qs, many=True).data)


class MLCostEstimatorView(APIView):
    """Dataset-backed Random Forest Cost Estimator with itemized breakdown & confidence."""

    def get(self, request):
        catalog = get_cost_dataset_catalog()
        return Response(catalog)

    def post(self, request):
        serializer = MLCostEstimatorRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = predict_itemized_medical_cost(serializer.validated_data)
        return Response(result, status=status.HTTP_200_OK)
