from django.contrib import admin
from .models import InsuranceCompany, InsuranceEligibilityCheck, InsurancePlan


@admin.register(InsuranceCompany)
class InsuranceCompanyAdmin(admin.ModelAdmin):
    list_display = ("name", "website", "irdai_registration_info")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(InsurancePlan)
class InsurancePlanAdmin(admin.ModelAdmin):
    list_display = ("plan_name", "company", "insurance_type", "coverage_display", "last_verified_at", "is_active")
    list_filter = ("insurance_type", "company", "is_active")
    search_fields = ("plan_name", "company__name", "short_description")
    prepopulated_fields = {"slug": ("plan_name",)}


@admin.register(InsuranceEligibilityCheck)
class InsuranceEligibilityCheckAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "consent_given", "created_at")
