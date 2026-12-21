import uuid
from django.conf import settings
from django.db import models
from navigator.models import Doctor, Facility, LabTestCatalog


class Appointment(models.Model):
    """Doctor appointment booked by the user with Razorpay payment & receipt details."""

    VISIT_CHOICES = [("in_clinic", "In-Clinic"), ("video", "Video Consultation")]
    STATUS_CHOICES = [
        ("pending_payment", "Pending Payment"),
        ("scheduled", "Scheduled"),
        ("completed", "Completed"),
        ("cancelled", "Cancelled"),
    ]
    PAYMENT_STATUS_CHOICES = [
        ("pending", "Pending"),
        ("paid", "Paid"),
        ("failed", "Failed"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="appointments"
    )
    doctor = models.ForeignKey(
        Doctor, on_delete=models.CASCADE, related_name="appointments"
    )
    appointment_number = models.CharField(
        max_length=40, unique=True, null=True, blank=True
    )
    token_number = models.CharField(max_length=20, blank=True, default="")
    patient_name = models.CharField(max_length=140, blank=True, default="")
    patient_phone = models.CharField(max_length=30, blank=True, default="")
    visit_type = models.CharField(max_length=20, choices=VISIT_CHOICES, default="in_clinic")
    appointment_date = models.DateField()
    time_slot = models.CharField(max_length=40)
    reason = models.CharField(max_length=255, blank=True, default="")
    consultation_fee = models.DecimalField(max_digits=8, decimal_places=2)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="scheduled")
    payment_status = models.CharField(
        max_length=20, choices=PAYMENT_STATUS_CHOICES, default="pending"
    )
    payment_method = models.CharField(max_length=40, blank=True, default="razorpay_demo")
    razorpay_order_id = models.CharField(max_length=100, blank=True, default="")
    razorpay_payment_id = models.CharField(max_length=100, blank=True, default="")
    razorpay_signature = models.CharField(max_length=200, blank=True, default="")
    paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class DoctorChatMessage(models.Model):
    """Real-time chat thread between patient and doctor/care desk."""

    SENDER_CHOICES = [("patient", "Patient"), ("doctor", "Doctor")]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="doctor_chats"
    )
    doctor = models.ForeignKey(
        Doctor, on_delete=models.CASCADE, related_name="chat_messages"
    )
    sender = models.CharField(max_length=16, choices=SENDER_CHOICES)
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]


class LabBooking(models.Model):
    """Home sample collection / lab visit booking with Razorpay payment, receipt & online report."""

    COLLECTION_CHOICES = [("home", "Home Sample Collection"), ("walk_in", "Lab Visit")]
    STATUS_CHOICES = [
        ("booked", "Booked"),
        ("phlebotomist_assigned", "Phlebotomist Assigned"),
        ("sample_collected", "Sample Collected"),
        ("report_ready", "Report Uploaded"),
    ]
    PAYMENT_STATUS_CHOICES = [
        ("pending", "Pending"),
        ("paid", "Paid"),
        ("failed", "Failed"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="lab_bookings"
    )
    lab = models.ForeignKey(
        Facility, on_delete=models.CASCADE, related_name="lab_bookings"
    )
    test = models.ForeignKey(
        LabTestCatalog, on_delete=models.CASCADE, related_name="bookings"
    )
    booking_number = models.CharField(
        max_length=40, unique=True, null=True, blank=True
    )
    patient_name = models.CharField(max_length=140, blank=True, default="")
    patient_phone = models.CharField(max_length=30, blank=True, default="")
    selected_tests = models.JSONField(default=list, blank=True)
    collection_type = models.CharField(
        max_length=20, choices=COLLECTION_CHOICES, default="home"
    )
    address = models.CharField(max_length=255)
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)
    scheduled_date = models.DateField()
    time_slot = models.CharField(max_length=60)
    tests_subtotal = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    pickup_fee = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    total_price = models.DecimalField(max_digits=8, decimal_places=2)
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default="booked")
    payment_status = models.CharField(
        max_length=20, choices=PAYMENT_STATUS_CHOICES, default="pending"
    )
    payment_method = models.CharField(max_length=40, blank=True, default="razorpay_demo")
    razorpay_order_id = models.CharField(max_length=100, blank=True, default="")
    razorpay_payment_id = models.CharField(max_length=100, blank=True, default="")
    razorpay_signature = models.CharField(max_length=200, blank=True, default="")
    paid_at = models.DateTimeField(null=True, blank=True)
    phlebotomist_name = models.CharField(
        max_length=120, blank=True, default="Ramesh Kumar (Certified Phlebotomist)"
    )
    report_summary = models.TextField(blank=True, default="")
    report_metrics = models.JSONField(default=list, blank=True)
    report_uploaded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class HealthPlan(models.Model):
    """Personalized healthcare & budget management plan."""

    STATUS_CHOICES = [("active", "Active"), ("completed", "Completed")]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="health_plans"
    )
    title = models.CharField(max_length=160)
    condition_or_goal = models.CharField(max_length=200, blank=True, default="")
    estimated_budget = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    target_date = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True, default="")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="active")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class PlanItem(models.Model):
    """Planned consultation, test, expense, or appointment reminder inside a HealthPlan."""

    TYPE_CHOICES = [
        ("consultation", "Consultation"),
        ("diagnostic", "Diagnostic / Lab"),
        ("treatment", "Procedure / Treatment"),
        ("medicine", "Medicines"),
        ("follow_up", "Follow-Up Reminder"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    plan = models.ForeignKey(
        HealthPlan, on_delete=models.CASCADE, related_name="items"
    )
    item_type = models.CharField(max_length=24, choices=TYPE_CHOICES, default="consultation")
    title = models.CharField(max_length=180)
    scheduled_date = models.DateField(null=True, blank=True)
    estimated_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    actual_cost = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    is_completed = models.BooleanField(default=False)
    notes = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["is_completed", "scheduled_date", "created_at"]


class SavedQuotation(models.Model):
    """Saved itemized cost quotation generated by the Intelligent Cost Estimator."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="quotations"
    )
    treatment_name = models.CharField(max_length=180)
    city = models.CharField(max_length=100)
    hospital_category = models.CharField(max_length=80)
    room_category = models.CharField(max_length=80)
    min_total = models.DecimalField(max_digits=10, decimal_places=2)
    typical_total = models.DecimalField(max_digits=10, decimal_places=2)
    max_total = models.DecimalField(max_digits=10, decimal_places=2)
    confidence_level = models.CharField(max_length=24)
    data_source = models.CharField(max_length=180)
    breakdown = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class EmergencyDispatch(models.Model):
    """Digital ambulance dispatch request without requiring a phone call."""

    STATUS_CHOICES = [
        ("dispatched", "Dispatched"),
        ("en_route", "En Route"),
        ("arrived", "Arrived at Pickup"),
        ("completed", "Completed"),
        ("cancelled", "Cancelled"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="emergency_dispatches",
    )
    hospital = models.ForeignKey(
        Facility,
        on_delete=models.CASCADE,
        related_name="emergency_dispatches",
    )
    patient_name = models.CharField(max_length=140)
    contact_number = models.CharField(max_length=30)
    pickup_address = models.CharField(max_length=255)
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)
    emergency_type = models.CharField(max_length=100, default="Medical Emergency")
    notes = models.CharField(max_length=255, blank=True, default="")
    ambulance_unit = models.CharField(max_length=40, default="MP-04-EM-1084")
    driver_name = models.CharField(max_length=120, default="Rajesh Patel (EMT)")
    eta_minutes = models.PositiveSmallIntegerField(default=12)
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default="dispatched")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
