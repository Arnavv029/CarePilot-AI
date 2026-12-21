from rest_framework import serializers
from .models import InsuranceCompany, InsuranceEligibilityCheck, InsurancePlan


class InsuranceCompanySerializer(serializers.ModelSerializer):
    class Meta:
        model = InsuranceCompany
        fields = [
            "id",
            "name",
            "slug",
            "logo_url",
            "website",
            "irdai_registration_info",
            "description",
        ]


class InsurancePlanListSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source="company.name", read_only=True)
    company_logo = serializers.CharField(source="company.logo_url", read_only=True)
    company_website = serializers.CharField(source="company.website", read_only=True)

    class Meta:
        model = InsurancePlan
        fields = [
            "id",
            "slug",
            "company",
            "company_name",
            "company_logo",
            "company_website",
            "plan_name",
            "short_description",
            "insurance_type",
            "coverage_amount_min",
            "coverage_amount_max",
            "coverage_display",
            "premium_info",
            "premium_is_indicative",
            "indicative_annual_budget_min",
            "co_payment_info",
            "waiting_period_summary",
            "room_rent_limits",
            "pre_existing_disease_coverage",
            "benefits",
            "purchase_url",
            "source_url",
            "last_verified_at",
        ]


class InsurancePlanDetailSerializer(serializers.ModelSerializer):
    company = InsuranceCompanySerializer(read_only=True)

    class Meta:
        model = InsurancePlan
        fields = [
            "id",
            "slug",
            "company",
            "plan_name",
            "short_description",
            "description",
            "insurance_type",
            "coverage_amount_min",
            "coverage_amount_max",
            "coverage_display",
            "premium_info",
            "premium_is_indicative",
            "indicative_annual_budget_min",
            "min_entry_age",
            "max_entry_age",
            "supports_self",
            "supports_family",
            "supports_parents",
            "co_payment_info",
            "waiting_period_summary",
            "waiting_periods",
            "pre_existing_disease_coverage",
            "room_rent_limits",
            "benefits",
            "exclusions",
            "network_hospital_info",
            "supported_hospital_categories",
            "claim_procedure",
            "required_documents",
            "purchase_url",
            "source_url",
            "last_verified_at",
        ]


class FindInsuranceInputSerializer(serializers.Serializer):
    age = serializers.IntegerField(required=False, allow_null=True, min_value=1, max_value=110)
    state = serializers.CharField(required=False, allow_blank=True, default="")
    city = serializers.CharField(required=False, allow_blank=True, default="")
    family_members = serializers.IntegerField(required=False, allow_null=True, min_value=1, max_value=15)
    who_needs_insurance = serializers.ChoiceField(
        choices=["self", "family", "parents"], default="self", required=False
    )
    annual_budget = serializers.IntegerField(required=False, allow_null=True, min_value=0)
    desired_coverage = serializers.IntegerField(required=False, allow_null=True, min_value=0)
    has_existing_insurance = serializers.CharField(required=False, allow_blank=True, default="")
    has_pre_existing_conditions = serializers.CharField(required=False, allow_blank=True, default="no")
    pre_existing_details = serializers.CharField(required=False, allow_blank=True, default="")
    consent_given = serializers.BooleanField(required=False, default=False)


class InsuranceCompareInputSerializer(serializers.Serializer):
    plan_ids = serializers.ListField(
        child=serializers.CharField(),
        min_length=2,
        max_length=3,
    )


class InsuranceEligibilityCheckSerializer(serializers.ModelSerializer):
    class Meta:
        model = InsuranceEligibilityCheck
        fields = ["id", "answers", "results", "consent_given", "created_at"]
        read_only_fields = ["id", "created_at"]
