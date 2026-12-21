from django.db import models


class MedicalProcedure(models.Model):
    """Reference pricing data comparing hospital vs. outpatient/standalone center costs."""

    CATEGORY_CHOICES = [
        ("Imaging", "Imaging"),
        ("Lab", "Lab"),
        ("Outpatient Surgery", "Outpatient Surgery"),
        ("Consultation", "Consultation"),
        ("Emergency & Urgent", "Emergency & Urgent"),
    ]

    name = models.CharField(max_length=160, unique=True)
    category = models.CharField(max_length=60, choices=CATEGORY_CHOICES)
    cpt_code = models.CharField(max_length=20)
    description = models.TextField()
    hospital_avg_cost = models.DecimalField(max_digits=10, decimal_places=2)
    outpatient_center_avg_cost = models.DecimalField(max_digits=10, decimal_places=2)
    telehealth_available = models.BooleanField(default=False)
    coverage_note = models.CharField(max_length=255, blank=True, default="")

    class Meta:
        ordering = ["category", "name"]

    @property
    def potential_savings(self):
        return max(self.hospital_avg_cost - self.outpatient_center_avg_cost, 0)

    def __str__(self) -> str:
        return f"{self.name} (CPT {self.cpt_code})"


class MedicationOption(models.Model):
    """Reference comparison for brand vs. generic/biosimilar prescription savings."""

    brand_name = models.CharField(max_length=120, unique=True)
    generic_name = models.CharField(max_length=140)
    drug_class = models.CharField(max_length=120)
    common_uses = models.CharField(max_length=255)
    brand_monthly_cost = models.DecimalField(max_digits=8, decimal_places=2)
    generic_monthly_cost = models.DecimalField(max_digits=8, decimal_places=2)
    savings_tip = models.TextField()

    class Meta:
        ordering = ["brand_name"]

    @property
    def monthly_savings(self):
        return max(self.brand_monthly_cost - self.generic_monthly_cost, 0)

    def __str__(self) -> str:
        return f"{self.brand_name} -> {self.generic_name}"


class Facility(models.Model):
    """Hospitals, Clinics, Diagnostic Centers, and Home-Collection Labs."""

    TYPE_CHOICES = [
        ("hospital", "Hospital"),
        ("clinic", "Clinic"),
        ("diagnostic_center", "Diagnostic Center"),
        ("lab", "Pathology Lab"),
    ]

    CATEGORY_CHOICES = [
        ("Government / Trust", "Government / Trust"),
        ("Mid-Tier Private", "Mid-Tier Private"),
        ("Multi-Specialty", "Multi-Specialty"),
        ("Standalone Diagnostic / Lab", "Standalone Diagnostic / Lab"),
    ]

    name = models.CharField(max_length=180, unique=True)
    facility_type = models.CharField(max_length=32, choices=TYPE_CHOICES)
    category = models.CharField(max_length=60, choices=CATEGORY_CHOICES)
    city = models.CharField(max_length=100)
    area = models.CharField(max_length=120)
    address = models.CharField(max_length=255)
    latitude = models.FloatField()
    longitude = models.FloatField()
    rating = models.FloatField(default=4.5)
    review_count = models.PositiveIntegerField(default=120)
    accreditation = models.CharField(max_length=60, default="NABH")
    has_24x7_emergency = models.BooleanField(default=False)
    has_icu = models.BooleanField(default=False)
    accepts_cashless_insurance = models.BooleanField(default=True)
    home_sample_collection = models.BooleanField(default=False)
    home_collection_fee = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    avg_wait_mins = models.PositiveSmallIntegerField(default=20)
    base_cost_multiplier = models.FloatField(default=1.0)
    specialties = models.JSONField(default=list)
    services = models.JSONField(default=list)
    phone = models.CharField(max_length=30, blank=True, default="")

    class Meta:
        ordering = ["-rating", "name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.city})"


class Doctor(models.Model):
    """Doctors linked to facilities for discovery, booking, and real-time chat."""

    name = models.CharField(max_length=140, unique=True)
    specialty = models.CharField(max_length=100)
    qualification = models.CharField(max_length=140)
    experience_years = models.PositiveSmallIntegerField(default=8)
    hospital = models.ForeignKey(
        Facility,
        on_delete=models.CASCADE,
        related_name="doctors",
    )
    city = models.CharField(max_length=100)
    languages = models.JSONField(default=list)
    in_clinic_fee = models.DecimalField(max_digits=8, decimal_places=2)
    video_fee = models.DecimalField(max_digits=8, decimal_places=2)
    rating = models.FloatField(default=4.8)
    available_today = models.BooleanField(default=True)
    next_available_slot = models.CharField(max_length=60, default="Today, 4:30 PM")
    bio = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-rating", "name"]

    def __str__(self) -> str:
        return f"{self.name} - {self.specialty}"


class TreatmentCostDataset(models.Model):
    """Structured dataset for itemized treatment, diagnostic, and consultation cost estimation."""

    CATEGORY_CHOICES = [
        ("Consultation", "Consultation"),
        ("Diagnostic", "Diagnostic"),
        ("Procedure", "Procedure"),
        ("Surgery", "Surgery"),
        ("Treatment", "Treatment"),
    ]

    name = models.CharField(max_length=180, unique=True)
    category = models.CharField(max_length=40, choices=CATEGORY_CHOICES)
    code = models.CharField(max_length=30)
    description = models.TextField()
    base_consultation_fee = models.DecimalField(max_digits=10, decimal_places=2, default=800)
    base_procedure_cost = models.DecimalField(max_digits=10, decimal_places=2)
    base_diagnostics_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    base_medicines_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    base_followup_cost = models.DecimalField(max_digits=10, decimal_places=2, default=600)
    typical_stay_days = models.PositiveSmallIntegerField(default=0)
    data_source = models.CharField(max_length=180)
    confidence_level = models.CharField(max_length=24, default="High")
    additional_expense_notes = models.JSONField(default=list)

    class Meta:
        ordering = ["category", "name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.code})"


class LabTestCatalog(models.Model):
    """Diagnostic & pathology tests available for home sample collection."""

    name = models.CharField(max_length=160, unique=True)
    category = models.CharField(max_length=80)
    sample_type = models.CharField(max_length=80, default="Blood Sample")
    fasting_required = models.BooleanField(default=False)
    report_turnaround_hours = models.PositiveSmallIntegerField(default=12)
    base_price = models.DecimalField(max_digits=8, decimal_places=2)
    description = models.TextField()
    parameters_included = models.JSONField(default=list)

    class Meta:
        ordering = ["category", "name"]

    def __str__(self) -> str:
        return self.name
