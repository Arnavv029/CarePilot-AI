import uuid
from django.conf import settings
from django.db import models


class Scheme(models.Model):
    """Verified government healthcare scheme record with structured eligibility rules."""

    CATEGORY_CHOICES = [
        ("Health Insurance", "Health Insurance"),
        ("Financial Assistance", "Financial Assistance"),
        ("Maternity and Child Healthcare", "Maternity and Child Healthcare"),
        ("Senior Citizen Healthcare", "Senior Citizen Healthcare"),
        ("Disability Support", "Disability Support"),
        ("General Healthcare", "General Healthcare"),
        ("Other Healthcare Benefits", "Other Healthcare Benefits"),
    ]

    LEVEL_CHOICES = [
        ("Central", "Central Government"),
        ("State", "State Government"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=220)
    slug = models.SlugField(max_length=240, unique=True)
    short_description = models.TextField()
    description = models.TextField()
    objectives = models.JSONField(default=list, blank=True)
    department = models.CharField(max_length=220)
    category = models.CharField(max_length=80, choices=CATEGORY_CHOICES)
    government_level = models.CharField(max_length=20, choices=LEVEL_CHOICES, default="Central")
    applicable_states = models.JSONField(default=list)
    main_benefit = models.CharField(max_length=255)
    benefits = models.JSONField(default=list)
    eligibility_summary = models.CharField(max_length=255)
    eligibility_description = models.TextField()
    who_can_apply = models.JSONField(default=list, blank=True)
    eligibility_rules = models.JSONField(default=dict)
    exclusions = models.JSONField(default=list, blank=True)
    required_documents = models.JSONField(default=list)
    application_process = models.JSONField(default=list)
    application_url = models.URLField(max_length=500)
    official_source_url = models.URLField(max_length=500)
    source_name = models.CharField(max_length=180)
    logo_url = models.CharField(max_length=300, blank=True, default="")
    faqs = models.JSONField(default=list, blank=True)
    verification_status = models.CharField(
        max_length=120, default="Verified from official government portal"
    )
    last_verified_at = models.DateField()
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class SavedScheme(models.Model):
    """User-bookmarked government healthcare schemes."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="saved_schemes",
    )
    scheme = models.ForeignKey(
        Scheme,
        on_delete=models.CASCADE,
        related_name="saved_by",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("user", "scheme")
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.user_id} -> {self.scheme.name}"


class EligibilityCheck(models.Model):
    """Recorded preliminary eligibility check (non-sensitive profile inputs + rule engine results)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="scheme_eligibility_checks",
    )
    answers = models.JSONField(default=dict)
    results = models.JSONField(default=dict)
    consent_given = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
