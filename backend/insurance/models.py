import uuid
from django.conf import settings
from django.db import models


class InsuranceCompany(models.Model):
    """Health insurance provider registered with IRDAI."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=180, unique=True)
    slug = models.SlugField(max_length=200, unique=True)
    logo_url = models.CharField(max_length=300, blank=True, default="")
    website = models.URLField(max_length=300)
    irdai_registration_info = models.CharField(max_length=200, blank=True, default="")
    description = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class InsurancePlan(models.Model):
    """Verified health insurance plan catalogue entry sourced from official insurer portals."""

    TYPE_CHOICES = [
        ("Individual", "Individual"),
        ("Family Floater", "Family Floater"),
        ("Senior Citizen", "Senior Citizen"),
        ("High Coverage", "High Coverage"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(
        InsuranceCompany, on_delete=models.CASCADE, related_name="plans"
    )
    plan_name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True)
    short_description = models.TextField()
    description = models.TextField()
    insurance_type = models.CharField(max_length=40, choices=TYPE_CHOICES)
    coverage_amount_min = models.PositiveIntegerField(default=500000)
    coverage_amount_max = models.PositiveIntegerField(default=10000000)
    coverage_display = models.CharField(max_length=120)
    premium_info = models.CharField(max_length=255)
    premium_is_indicative = models.BooleanField(default=True)
    indicative_annual_budget_min = models.PositiveIntegerField(default=8000)

    min_entry_age = models.PositiveSmallIntegerField(default=18)
    max_entry_age = models.PositiveSmallIntegerField(null=True, blank=True)
    supports_self = models.BooleanField(default=True)
    supports_family = models.BooleanField(default=True)
    supports_parents = models.BooleanField(default=True)

    co_payment_info = models.CharField(max_length=180, default="0% co-payment (check policy schedule)")
    waiting_period_summary = models.CharField(max_length=220)
    waiting_periods = models.JSONField(default=dict)
    pre_existing_disease_coverage = models.CharField(max_length=255)
    room_rent_limits = models.CharField(max_length=255)

    benefits = models.JSONField(default=list)
    exclusions = models.JSONField(default=list)
    network_hospital_info = models.TextField()
    supported_hospital_categories = models.JSONField(default=list)
    claim_procedure = models.JSONField(default=list)
    required_documents = models.JSONField(default=list)

    purchase_url = models.URLField(max_length=500)
    source_url = models.URLField(max_length=500)
    last_verified_at = models.DateField()
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["company__name", "plan_name"]

    def __str__(self) -> str:
        return f"{self.company.name} — {self.plan_name}"


class InsuranceEligibilityCheck(models.Model):
    """Stores user questionnaire matches when consent is provided (no sensitive IDs stored)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="insurance_checks",
    )
    answers = models.JSONField(default=dict)
    results = models.JSONField(default=dict)
    consent_given = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
