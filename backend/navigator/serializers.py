from rest_framework import serializers
from .models import (
    Doctor,
    Facility,
    LabTestCatalog,
    MedicalProcedure,
    MedicationOption,
    TreatmentCostDataset,
)


class MedicalProcedureSerializer(serializers.ModelSerializer):
    potential_savings = serializers.DecimalField(
        max_digits=10, decimal_places=2, read_only=True
    )

    class Meta:
        model = MedicalProcedure
        fields = [
            "id",
            "name",
            "category",
            "cpt_code",
            "description",
            "hospital_avg_cost",
            "outpatient_center_avg_cost",
            "potential_savings",
            "telehealth_available",
            "coverage_note",
        ]


class MedicationOptionSerializer(serializers.ModelSerializer):
    monthly_savings = serializers.DecimalField(
        max_digits=8, decimal_places=2, read_only=True
    )

    class Meta:
        model = MedicationOption
        fields = [
            "id",
            "brand_name",
            "generic_name",
            "drug_class",
            "common_uses",
            "brand_monthly_cost",
            "generic_monthly_cost",
            "monthly_savings",
            "savings_tip",
        ]


class FacilitySerializer(serializers.ModelSerializer):
    distance_km = serializers.FloatField(read_only=True, required=False)

    class Meta:
        model = Facility
        fields = [
            "id",
            "name",
            "facility_type",
            "category",
            "city",
            "area",
            "address",
            "latitude",
            "longitude",
            "rating",
            "review_count",
            "accreditation",
            "has_24x7_emergency",
            "has_icu",
            "accepts_cashless_insurance",
            "home_sample_collection",
            "home_collection_fee",
            "avg_wait_mins",
            "base_cost_multiplier",
            "specialties",
            "services",
            "phone",
            "distance_km",
        ]


class DoctorSerializer(serializers.ModelSerializer):
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)
    hospital_area = serializers.CharField(source="hospital.area", read_only=True)
    hospital_category = serializers.CharField(source="hospital.category", read_only=True)
    latitude = serializers.FloatField(source="hospital.latitude", read_only=True)
    longitude = serializers.FloatField(source="hospital.longitude", read_only=True)
    distance_km = serializers.FloatField(read_only=True, required=False)

    class Meta:
        model = Doctor
        fields = [
            "id",
            "name",
            "specialty",
            "qualification",
            "experience_years",
            "hospital",
            "hospital_name",
            "hospital_area",
            "hospital_category",
            "city",
            "latitude",
            "longitude",
            "distance_km",
            "languages",
            "in_clinic_fee",
            "video_fee",
            "rating",
            "available_today",
            "next_available_slot",
            "bio",
        ]


class TreatmentCostDatasetSerializer(serializers.ModelSerializer):
    class Meta:
        model = TreatmentCostDataset
        fields = [
            "id",
            "name",
            "category",
            "code",
            "description",
            "base_consultation_fee",
            "base_procedure_cost",
            "base_diagnostics_cost",
            "base_medicines_cost",
            "base_followup_cost",
            "typical_stay_days",
            "data_source",
            "confidence_level",
            "additional_expense_notes",
        ]


class LabTestCatalogSerializer(serializers.ModelSerializer):
    class Meta:
        model = LabTestCatalog
        fields = [
            "id",
            "name",
            "category",
            "sample_type",
            "fasting_required",
            "report_turnaround_hours",
            "base_price",
            "description",
            "parameters_included",
        ]


class CostEstimateRequestSerializer(serializers.Serializer):
    procedure_cost = serializers.FloatField(min_value=0, max_value=10_000_000)
    deductible_remaining = serializers.FloatField(min_value=0, max_value=1_000_000, default=1000)
    coinsurance_rate = serializers.FloatField(min_value=0, max_value=100, default=20)
    copay = serializers.FloatField(min_value=0, max_value=500_000, default=0)
    oop_max_remaining = serializers.FloatField(min_value=0, max_value=1_000_000, default=50000)
    is_in_network = serializers.BooleanField(default=True)


class QuotationRequestSerializer(serializers.Serializer):
    treatment_id = serializers.IntegerField()
    city = serializers.CharField(max_length=100, default="Bhopal")
    hospital_category = serializers.CharField(max_length=80, default="Mid-Tier Private")
    room_category = serializers.CharField(max_length=80, default="Semi-Private")
    stay_days = serializers.IntegerField(min_value=0, max_value=60, required=False, allow_null=True)
    has_insurance = serializers.BooleanField(default=True)
    insurance_coverage_pct = serializers.FloatField(min_value=0, max_value=95, default=75)


class CompareHospitalsRequestSerializer(serializers.Serializer):
    facility_ids = serializers.ListField(
        child=serializers.IntegerField(), required=False, default=list
    )
    disease_id = serializers.CharField(max_length=60, required=False, allow_blank=True, default="")
    treatment = serializers.CharField(max_length=140, required=False, allow_blank=True, default="")
    treatment_id = serializers.IntegerField(required=False, allow_null=True)
    patient_budget_inr = serializers.FloatField(
        min_value=1000, max_value=5_000_000, required=False, default=50000
    )
    preferred_location = serializers.CharField(
        max_length=100, required=False, default="All Bhopal"
    )
    preferred_hospital_type = serializers.ChoiceField(
        choices=["Any", "Government", "Trust", "Private"],
        required=False,
        default="Any",
    )
    emergency_required = serializers.BooleanField(required=False, default=False)
    nabh_only = serializers.BooleanField(required=False, default=False)
    city = serializers.CharField(max_length=100, required=False, default="Bhopal")
    lat = serializers.FloatField(required=False, allow_null=True)
    lng = serializers.FloatField(required=False, allow_null=True)


class MLCostEstimatorRequestSerializer(serializers.Serializer):
    treatment_name = serializers.CharField(max_length=180)
    hospital_city = serializers.CharField(max_length=80, default="Bhopal")
    hospital_type = serializers.ChoiceField(
        choices=["Government", "Trust", "Private"], default="Private"
    )
    room_category = serializers.ChoiceField(
        choices=["General Ward", "Semi-Private", "Private", "Deluxe"],
        default="Semi-Private",
    )
    hospital_accreditation = serializers.ChoiceField(
        choices=["NABH", "Entry-Level NABH", "NABL lab tie-up", "Non-accredited"],
        default="NABH",
    )
    case_complexity = serializers.ChoiceField(
        choices=["Low", "Moderate", "High", "Critical"], default="Moderate"
    )
    patient_age = serializers.IntegerField(min_value=0, max_value=110, default=38)
    gender = serializers.ChoiceField(
        choices=["Female", "Male", "Other/Prefer not to say"], default="Female"
    )
    comorbidity_count = serializers.IntegerField(min_value=0, max_value=10, default=0)
    emergency_case = serializers.BooleanField(default=False)
    expected_length_of_stay_days = serializers.IntegerField(
        min_value=0, max_value=60, required=False, allow_null=True
    )
    expected_icu_days = serializers.IntegerField(
        min_value=0, max_value=30, required=False, allow_null=True
    )
    expected_diagnostic_tests = serializers.IntegerField(
        min_value=0, max_value=30, required=False, allow_null=True
    )
    expected_consultations = serializers.IntegerField(
        min_value=0, max_value=30, required=False, allow_null=True
    )
    expected_procedure_count = serializers.IntegerField(
        min_value=0, max_value=20, required=False, allow_null=True
    )
    expected_session_count = serializers.IntegerField(
        min_value=1, max_value=50, required=False, allow_null=True
    )
    has_insurance = serializers.BooleanField(default=True)
    insurance_coverage_pct = serializers.FloatField(min_value=0, max_value=95, default=75)
