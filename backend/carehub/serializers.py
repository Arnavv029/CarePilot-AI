from rest_framework import serializers
from .models import (
    Appointment,
    DoctorChatMessage,
    EmergencyDispatch,
    HealthPlan,
    LabBooking,
    PlanItem,
    SavedQuotation,
)


class AppointmentSerializer(serializers.ModelSerializer):
    doctor_name = serializers.CharField(source="doctor.name", read_only=True)
    doctor_specialty = serializers.CharField(source="doctor.specialty", read_only=True)
    doctor_qualification = serializers.CharField(source="doctor.qualification", read_only=True)
    hospital_name = serializers.CharField(source="doctor.hospital.name", read_only=True)
    hospital_area = serializers.CharField(source="doctor.hospital.area", read_only=True)
    hospital_address = serializers.CharField(source="doctor.hospital.address", read_only=True)

    class Meta:
        model = Appointment
        fields = [
            "id",
            "appointment_number",
            "token_number",
            "doctor",
            "doctor_name",
            "doctor_specialty",
            "doctor_qualification",
            "hospital_name",
            "hospital_area",
            "hospital_address",
            "patient_name",
            "patient_phone",
            "visit_type",
            "appointment_date",
            "time_slot",
            "reason",
            "consultation_fee",
            "status",
            "payment_status",
            "payment_method",
            "razorpay_order_id",
            "razorpay_payment_id",
            "paid_at",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "appointment_number",
            "token_number",
            "consultation_fee",
            "status",
            "payment_status",
            "razorpay_order_id",
            "razorpay_payment_id",
            "paid_at",
            "created_at",
        ]


class DoctorChatMessageSerializer(serializers.ModelSerializer):
    doctor_name = serializers.CharField(source="doctor.name", read_only=True)

    class Meta:
        model = DoctorChatMessage
        fields = ["id", "doctor", "doctor_name", "sender", "message", "created_at"]
        read_only_fields = ["id", "doctor", "doctor_name", "sender", "created_at"]


class LabBookingSerializer(serializers.ModelSerializer):
    lab_name = serializers.CharField(source="lab.name", read_only=True)
    lab_area = serializers.CharField(source="lab.area", read_only=True)
    lab_address = serializers.CharField(source="lab.address", read_only=True)
    test_name = serializers.CharField(source="test.name", read_only=True)
    test_category = serializers.CharField(source="test.category", read_only=True)
    sample_type = serializers.CharField(source="test.sample_type", read_only=True)

    class Meta:
        model = LabBooking
        fields = [
            "id",
            "booking_number",
            "lab",
            "lab_name",
            "lab_area",
            "lab_address",
            "test",
            "test_name",
            "test_category",
            "sample_type",
            "selected_tests",
            "patient_name",
            "patient_phone",
            "collection_type",
            "address",
            "latitude",
            "longitude",
            "scheduled_date",
            "time_slot",
            "tests_subtotal",
            "pickup_fee",
            "total_price",
            "status",
            "payment_status",
            "payment_method",
            "razorpay_order_id",
            "razorpay_payment_id",
            "paid_at",
            "phlebotomist_name",
            "report_summary",
            "report_metrics",
            "report_uploaded_at",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "booking_number",
            "tests_subtotal",
            "pickup_fee",
            "total_price",
            "status",
            "payment_status",
            "razorpay_order_id",
            "razorpay_payment_id",
            "paid_at",
            "phlebotomist_name",
            "report_summary",
            "report_metrics",
            "report_uploaded_at",
            "created_at",
        ]


class PlanItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlanItem
        fields = [
            "id",
            "plan",
            "item_type",
            "title",
            "scheduled_date",
            "estimated_cost",
            "actual_cost",
            "is_completed",
            "notes",
            "created_at",
        ]
        read_only_fields = ["id", "plan", "created_at"]


class HealthPlanSerializer(serializers.ModelSerializer):
    items = PlanItemSerializer(many=True, read_only=True)

    class Meta:
        model = HealthPlan
        fields = [
            "id",
            "title",
            "condition_or_goal",
            "estimated_budget",
            "target_date",
            "notes",
            "status",
            "items",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class EmergencyDispatchSerializer(serializers.ModelSerializer):
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)
    hospital_area = serializers.CharField(source="hospital.area", read_only=True)
    hospital_address = serializers.CharField(source="hospital.address", read_only=True)

    class Meta:
        model = EmergencyDispatch
        fields = [
            "id",
            "hospital",
            "hospital_name",
            "hospital_area",
            "hospital_address",
            "patient_name",
            "contact_number",
            "pickup_address",
            "latitude",
            "longitude",
            "emergency_type",
            "notes",
            "ambulance_unit",
            "driver_name",
            "eta_minutes",
            "status",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "ambulance_unit",
            "driver_name",
            "eta_minutes",
            "status",
            "created_at",
        ]


class SavedQuotationSerializer(serializers.ModelSerializer):
    class Meta:
        model = SavedQuotation
        fields = [
            "id",
            "treatment_name",
            "city",
            "hospital_category",
            "room_category",
            "min_total",
            "typical_total",
            "max_total",
            "confidence_level",
            "data_source",
            "breakdown",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class EmergencyDispatchSerializer(serializers.ModelSerializer):
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)
    hospital_area = serializers.CharField(source="hospital.area", read_only=True)
    hospital_address = serializers.CharField(source="hospital.address", read_only=True)

    class Meta:
        model = EmergencyDispatch
        fields = [
            "id",
            "hospital",
            "hospital_name",
            "hospital_area",
            "hospital_address",
            "patient_name",
            "contact_number",
            "pickup_address",
            "latitude",
            "longitude",
            "emergency_type",
            "notes",
            "ambulance_unit",
            "driver_name",
            "eta_minutes",
            "status",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "ambulance_unit",
            "driver_name",
            "eta_minutes",
            "status",
            "created_at",
        ]
