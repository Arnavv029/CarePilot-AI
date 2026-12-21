from django.contrib import admin
from .models import MedicalProcedure, MedicationOption


@admin.register(MedicalProcedure)
class MedicalProcedureAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "category",
        "cpt_code",
        "hospital_avg_cost",
        "outpatient_center_avg_cost",
    )
    list_filter = ("category", "telehealth_available")
    search_fields = ("name", "cpt_code")


@admin.register(MedicationOption)
class MedicationOptionAdmin(admin.ModelAdmin):
    list_display = ("brand_name", "generic_name", "brand_monthly_cost", "generic_monthly_cost")
    search_fields = ("brand_name", "generic_name", "drug_class")
