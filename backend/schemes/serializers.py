from rest_framework import serializers
from .models import EligibilityCheck, SavedScheme, Scheme


class SchemeListSerializer(serializers.ModelSerializer):
    class Meta:
        model = Scheme
        fields = [
            "id",
            "name",
            "slug",
            "short_description",
            "department",
            "category",
            "government_level",
            "applicable_states",
            "main_benefit",
            "eligibility_summary",
            "application_url",
            "official_source_url",
            "source_name",
            "logo_url",
            "verification_status",
            "last_verified_at",
        ]


class SchemeDetailSerializer(serializers.ModelSerializer):
    class Meta:
        model = Scheme
        fields = [
            "id",
            "name",
            "slug",
            "short_description",
            "description",
            "objectives",
            "department",
            "category",
            "government_level",
            "applicable_states",
            "main_benefit",
            "benefits",
            "eligibility_summary",
            "eligibility_description",
            "who_can_apply",
            "eligibility_rules",
            "exclusions",
            "required_documents",
            "application_process",
            "application_url",
            "official_source_url",
            "source_name",
            "logo_url",
            "faqs",
            "verification_status",
            "last_verified_at",
            "is_active",
        ]


class SavedSchemeSerializer(serializers.ModelSerializer):
    scheme = SchemeListSerializer(read_only=True)

    class Meta:
        model = SavedScheme
        fields = ["id", "scheme", "created_at"]
        read_only_fields = ["id", "scheme", "created_at"]


class EligibilityCheckSerializer(serializers.ModelSerializer):
    class Meta:
        model = EligibilityCheck
        fields = ["id", "answers", "results", "consent_given", "created_at"]
        read_only_fields = ["id", "created_at"]


class EligibilityCheckInputSerializer(serializers.Serializer):
    age = serializers.IntegerField(required=False, allow_null=True, min_value=0, max_value=120)
    gender = serializers.CharField(required=False, allow_blank=True, default="")
    state = serializers.CharField(required=False, allow_blank=True, default="")
    district = serializers.CharField(required=False, allow_blank=True, default="")
    residence_type = serializers.CharField(required=False, allow_blank=True, default="")
    marital_status = serializers.CharField(required=False, allow_blank=True, default="")
    annual_income = serializers.IntegerField(required=False, allow_null=True, min_value=0)
    social_category = serializers.CharField(required=False, allow_blank=True, default="")
    disability_status = serializers.CharField(required=False, allow_blank=True, default="")
    employment_status = serializers.CharField(required=False, allow_blank=True, default="")
    minority_status = serializers.CharField(required=False, allow_blank=True, default="")
    has_ayushman_card = serializers.CharField(required=False, allow_blank=True, default="")
    seeking_general_health = serializers.BooleanField(required=False, default=False)
    seeking_health_insurance = serializers.BooleanField(required=False, default=False)
    seeking_maternity = serializers.BooleanField(required=False, default=False)
    seeking_child_health = serializers.BooleanField(required=False, default=False)
    seeking_senior_citizen = serializers.BooleanField(required=False, default=False)
    consent_given = serializers.BooleanField(required=False, default=False)
