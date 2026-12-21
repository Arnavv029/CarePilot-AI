from django.contrib import admin
from .models import EligibilityCheck, SavedScheme, Scheme


@admin.register(Scheme)
class SchemeAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "government_level", "last_verified_at", "is_active")
    list_filter = ("category", "government_level", "is_active")
    search_fields = ("name", "department", "main_benefit")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(SavedScheme)
class SavedSchemeAdmin(admin.ModelAdmin):
    list_display = ("user", "scheme", "created_at")


@admin.register(EligibilityCheck)
class EligibilityCheckAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "consent_given", "created_at")
