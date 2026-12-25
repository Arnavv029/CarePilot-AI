from django.conf import settings
from django.db import models


class UserProfile(models.Model):
    """Stores patient healthcare navigation preferences & consent-based health profile."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    full_name = models.CharField(max_length=150, blank=True, default="")
    city = models.CharField(max_length=100, blank=True, default="Bhopal")
    preferred_language = models.CharField(max_length=20, default="auto")
    insurance_plan_type = models.CharField(max_length=80, blank=True, default="")
    deductible_remaining = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True
    )
    coinsurance_rate = models.PositiveSmallIntegerField(null=True, blank=True)
    oop_max_remaining = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True
    )
    preferred_network = models.CharField(max_length=60, blank=True, default="")

    # Consent-based basic health profile
    age = models.PositiveSmallIntegerField(null=True, blank=True)
    blood_group = models.CharField(max_length=10, blank=True, default="")
    allergies = models.CharField(max_length=255, blank=True, default="")
    chronic_conditions = models.CharField(max_length=255, blank=True, default="")
    emergency_contact = models.CharField(max_length=120, blank=True, default="")
    health_data_consent = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return self.full_name or self.user.email or self.user.username
