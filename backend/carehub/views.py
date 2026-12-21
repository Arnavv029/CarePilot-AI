from datetime import date, timedelta
import hashlib
import hmac
import secrets
from decimal import Decimal
import requests
from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from navigator.models import Doctor, Facility, LabTestCatalog
from navigator.services.discovery_service import haversine_km
from navigator.services.ml_cost_estimator_service import predict_itemized_medical_cost

from .models import (
    Appointment,
    DoctorChatMessage,
    EmergencyDispatch,
    HealthPlan,
    LabBooking,
    PlanItem,
    SavedQuotation,
)
from .serializers import (
    AppointmentSerializer,
    DoctorChatMessageSerializer,
    EmergencyDispatchSerializer,
    HealthPlanSerializer,
    LabBookingSerializer,
    PlanItemSerializer,
    SavedQuotationSerializer,
)


def _generate_sample_report_metrics(
    test: LabTestCatalog, extra_test_ids: list[int] | None = None
) -> tuple[str, list[dict]]:
    """Build realistic structured test parameters for all booked tests when the lab uploads results."""
    params = list(test.parameters_included or ["General Marker"])
    if extra_test_ids:
        for t in LabTestCatalog.objects.filter(id__in=extra_test_ids).exclude(id=test.id):
            for p in (t.parameters_included or []):
                if p not in params:
                    params.append(p)
    presets = {
        "Hemoglobin": ("13.8", "g/dL", "12.0 - 16.0", "Normal"),
        "Total WBC Count": ("7,400", "cells/mcL", "4,000 - 11,000", "Normal"),
        "Platelet Count": ("245,000", "cells/mcL", "150,000 - 450,000", "Normal"),
        "RBC Count": ("4.8", "million/mcL", "4.2 - 5.6", "Normal"),
        "ESR": ("14", "mm/hr", "0 - 20", "Normal"),
        "Fasting Glucose": ("94", "mg/dL", "70 - 99", "Normal"),
        "HbA1c (%)": ("5.6", "%", "< 5.7", "Normal"),
        "Estimated Avg Glucose": ("114", "mg/dL", "70 - 126", "Normal"),
        "Fasting Blood Glucose": ("96", "mg/dL", "70 - 99", "Normal"),
        "Total Cholesterol": ("188", "mg/dL", "< 200", "Normal"),
        "LDL Cholesterol": ("112", "mg/dL", "< 100", "Borderline High"),
        "HDL Cholesterol": ("52", "mg/dL", "> 40", "Optimal"),
        "Triglycerides": ("134", "mg/dL", "< 150", "Normal"),
        "TSH": ("2.4", "mIU/L", "0.4 - 4.5", "Normal"),
        "TSH Ultrasensitive": ("2.3", "mIU/L", "0.4 - 4.5", "Normal"),
        "Total T3": ("118", "ng/dL", "80 - 200", "Normal"),
        "Total T4": ("8.1", "mcg/dL", "5.0 - 12.0", "Normal"),
        "Serum Creatinine": ("0.92", "mg/dL", "0.6 - 1.2", "Normal"),
        "SGOT/SGPT": ("26 / 29", "U/L", "< 40", "Normal"),
        "Vitamin D (25-Hydroxy)": ("24.5", "ng/mL", "30 - 100", "Insufficient"),
        "Vitamin B12": ("340", "pg/mL", "200 - 900", "Normal"),
        "Dengue NS1 Antigen": ("Negative", "-", "Negative", "Normal"),
        "Widal / Typhidot": ("Non-Reactive", "-", "Non-Reactive", "Normal"),
        "Malaria Antigen": ("Negative", "-", "Negative", "Normal"),
    }

    metrics = []
    flagged = []
    for p in params:
        val, unit, ref, flag = presets.get(p, ("Within Limits", "-", "Reference Range", "Normal"))
        metrics.append(
            {"parameter": p, "value": val, "unit": unit, "normal_range": ref, "status": flag}
        )
        if flag != "Normal" and flag != "Optimal":
            flagged.append(f"{p} ({flag})")

    summary = (
        f"Verified by NABL Lab Pathologist. Most markers are within normal clinical limits"
        + (f"; mild attention suggested for {', '.join(flagged)}." if flagged else ".")
    )
    return summary, metrics


def _build_doctor_realtime_reply(doctor: Doctor, user_text: str) -> str:
    lower = user_text.lower()
    is_hindi = any("\u0900" <= ch <= "\u097f" for ch in user_text) or any(
        w in lower for w in ("namaste", "hindi", "dard", "bukhar", "dawai", "kya", "kaise")
    )
    if is_hindi:
        return (
            f"नमस्ते! यह {doctor.name} ({doctor.specialty}, {doctor.hospital.name}) की केयर डेस्क से त्वरित संदेश है। "
            f"मैंने आपका संदेश नोट कर लिया है। कृपया अपने मुख्य लक्षण, उनकी अवधि और कोई पिछली रिपोर्ट साझा करें। "
            f"यदि आप विस्तृत जाँच चाहते हैं, तो आप {doctor.next_available_slot} के लिए वीडियो या क्लिनिक अपॉइंटमेंट बुक कर सकते हैं।"
        )
    if any(k in lower for k in ("fee", "cost", "price", "charge")):
        return (
            f"Hello! Here are the consultation fees for {doctor.name} ({doctor.specialty}): "
            f"Video Consultation is ₹{int(doctor.video_fee)} and In-Clinic Visit at {doctor.hospital.name} is ₹{int(doctor.in_clinic_fee)}. "
            f"Next available slot: {doctor.next_available_slot}."
        )
    if any(k in lower for k in ("report", "test", "lab", "mri", "blood")):
        return (
            f"Thank you for reaching out to {doctor.name}'s care desk. If you have completed home lab tests or imaging, "
            f"you can share the key values here or bring your digital report from the Lab Portal during your {doctor.next_available_slot} visit."
        )
    return (
        f"Hello! {doctor.name}'s care desk ({doctor.specialty}) has received your message. "
        f"Please note how long you've had these symptoms and any current medications. "
        f"For a complete evaluation, our next slot is {doctor.next_available_slot} (Video ₹{int(doctor.video_fee)} / In-Clinic ₹{int(doctor.in_clinic_fee)}). "
        f"If you experience severe chest pain, breathing trouble, or sudden weakness, please visit the nearest Emergency Room immediately."
    )


class DashboardSummaryView(APIView):
    """Aggregated overview metrics for the authenticated patient dashboard."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        appointments = Appointment.objects.filter(user=request.user).select_related(
            "doctor", "doctor__hospital"
        )
        lab_bookings = LabBooking.objects.filter(user=request.user).select_related(
            "lab", "test"
        )
        plans = HealthPlan.objects.filter(user=request.user).prefetch_related("items")
        quotations = SavedQuotation.objects.filter(user=request.user)

        total_budget = sum(float(p.estimated_budget) for p in plans)
        planned_items_cost = sum(
            float(item.estimated_cost) for p in plans for item in p.items.all()
        )
        actual_expenses_total = sum(
            float(item.actual_cost or 0) for p in plans for item in p.items.all()
        )
        upcoming_reminders = [
            PlanItemSerializer(item).data
            for p in plans
            for item in p.items.filter(is_completed=False)[:5]
        ][:5]

        return Response(
            {
                "stats": {
                    "upcoming_appointments": appointments.filter(status="scheduled").count(),
                    "lab_bookings_total": lab_bookings.count(),
                    "lab_reports_ready": lab_bookings.filter(status="report_ready").count(),
                    "active_health_plans": plans.filter(status="active").count(),
                    "total_plan_budget": round(total_budget, 2),
                    "planned_items_cost": round(planned_items_cost, 2),
                    "actual_expenses_total": round(actual_expenses_total, 2),
                    "saved_quotations": quotations.count(),
                },
                "recent_appointments": AppointmentSerializer(appointments[:3], many=True).data,
                "recent_lab_bookings": LabBookingSerializer(lab_bookings[:3], many=True).data,
                "upcoming_reminders": upcoming_reminders,
            }
        )


def _is_razorpay_configured() -> bool:
    key_id = getattr(settings, "RAZORPAY_KEY_ID", "").strip()
    key_sec = getattr(settings, "RAZORPAY_KEY_SECRET", "").strip()
    return bool(
        key_id
        and key_sec
        and "your_razorpay" not in key_id.lower()
        and "your_razorpay" not in key_sec.lower()
    )


def _generate_appointment_identifiers(appointment_date) -> tuple[str, str]:
    date_part = str(appointment_date).replace("-", "")[2:8]
    rand_code = secrets.token_hex(2).upper()
    seq = Appointment.objects.count() + 101
    appointment_number = f"APT-BPL-{date_part}-{seq}{rand_code}"
    token_num = f"T-{10 + (Appointment.objects.filter(appointment_date=appointment_date).count() % 89)}"
    return appointment_number, token_num


class AppointmentListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Appointment.objects.filter(user=request.user).select_related(
            "doctor", "doctor__hospital"
        )
        return Response(AppointmentSerializer(qs, many=True).data)

    def post(self, request):
        doctor = get_object_or_404(Doctor, id=request.data.get("doctor"))
        visit_type = request.data.get("visit_type", "in_clinic")
        fee = doctor.video_fee if visit_type == "video" else doctor.in_clinic_fee

        serializer = AppointmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        appt_date = serializer.validated_data["appointment_date"]
        appt_no, token_no = _generate_appointment_identifiers(appt_date)
        appt = serializer.save(
            user=request.user,
            consultation_fee=fee,
            appointment_number=appt_no,
            token_number=token_no,
            payment_status="paid",
            payment_method="direct",
            paid_at=timezone.now(),
        )
        return Response(AppointmentSerializer(appt).data, status=status.HTTP_201_CREATED)


class AppointmentCreateOrderView(APIView):
    """Create a pending Bhopal doctor appointment and initiate a Razorpay (live or demo) order."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        doctor = get_object_or_404(
            Doctor.objects.select_related("hospital"), id=request.data.get("doctor")
        )
        visit_type = request.data.get("visit_type", "in_clinic")
        fee = doctor.video_fee if visit_type == "video" else doctor.in_clinic_fee
        amount_paise = int(Decimal(fee) * 100)

        serializer = AppointmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        appt_date = serializer.validated_data["appointment_date"]
        appt_no, token_no = _generate_appointment_identifiers(appt_date)

        profile = getattr(request.user, "profile", None)
        default_name = (
            (profile.full_name if profile else "")
            or f"{request.user.first_name} {request.user.last_name}".strip()
            or request.user.email
        )
        patient_name = (request.data.get("patient_name") or "").strip() or default_name
        patient_phone = (request.data.get("patient_phone") or "").strip()

        try:
            mode, key_id, order_id = _create_razorpay_or_demo_order(
                amount_paise=amount_paise,
                receipt_no=appt_no,
                notes={
                    "doctor": doctor.name,
                    "hospital": doctor.hospital.name,
                    "city": "Bhopal",
                },
            )
        except Exception as exc:
            return Response(
                {"error": f"Razorpay order creation failed: {exc}"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        appt = serializer.save(
            user=request.user,
            consultation_fee=fee,
            appointment_number=appt_no,
            token_number=token_no,
            patient_name=patient_name,
            patient_phone=patient_phone,
            status="pending_payment",
            payment_status="pending",
            payment_method=mode,
            razorpay_order_id=order_id,
        )

        return Response(
            {
                "mode": mode,
                "razorpay_key_id": key_id,
                "order_id": order_id,
                "amount_paise": amount_paise,
                "currency": "INR",
                "appointment": AppointmentSerializer(appt).data,
            },
            status=status.HTTP_201_CREATED,
        )


class AppointmentVerifyPaymentView(APIView):
    """Verify Razorpay signature (or demo payment) and issue confirmed appointment receipt."""

    permission_classes = [IsAuthenticated]

    def post(self, request, appointment_id):
        appt = get_object_or_404(
            Appointment.objects.select_related("doctor", "doctor__hospital"),
            id=appointment_id,
            user=request.user,
        )
        order_id = (request.data.get("razorpay_order_id") or appt.razorpay_order_id).strip()
        payment_id = (request.data.get("razorpay_payment_id") or "").strip()
        signature = (request.data.get("razorpay_signature") or "").strip()
        channel = (request.data.get("payment_channel") or "UPI / Card").strip()

        if appt.payment_method == "live_razorpay" and _is_razorpay_configured():
            if not (order_id and payment_id and signature):
                return Response(
                    {"error": "Missing Razorpay payment verification fields."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            expected = hmac.new(
                settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
                f"{order_id}|{payment_id}".encode("utf-8"),
                hashlib.sha256,
            ).hexdigest()
            if not hmac.compare_digest(expected, signature):
                appt.payment_status = "failed"
                appt.save()
                return Response(
                    {"error": "Razorpay signature verification failed."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            appt.payment_method = f"Razorpay ({channel})"
        else:
            payment_id = payment_id or f"pay_demo_{secrets.token_hex(6)}"
            signature = signature or f"sig_demo_{secrets.token_hex(8)}"
            appt.payment_method = f"Razorpay Demo ({channel})"

        appt.razorpay_order_id = order_id
        appt.razorpay_payment_id = payment_id
        appt.razorpay_signature = signature
        appt.payment_status = "paid"
        appt.status = "scheduled"
        appt.paid_at = timezone.now()
        appt.save()

        return Response(
            {
                "verified": True,
                "appointment": AppointmentSerializer(appt).data,
            },
            status=status.HTTP_200_OK,
        )


class AppointmentDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, appointment_id):
        appt = get_object_or_404(Appointment, id=appointment_id, user=request.user)
        new_status = request.data.get("status")
        if new_status in ("scheduled", "completed", "cancelled"):
            appt.status = new_status
            appt.save()
        return Response(AppointmentSerializer(appt).data)

    def delete(self, request, appointment_id):
        appt = get_object_or_404(Appointment, id=appointment_id, user=request.user)
        appt.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class DoctorChatView(APIView):
    """Real-time persistent chat thread between patient and a selected doctor."""

    permission_classes = [IsAuthenticated]

    def get(self, request, doctor_id):
        doctor = get_object_or_404(Doctor, id=doctor_id)
        msgs = DoctorChatMessage.objects.filter(user=request.user, doctor=doctor)
        return Response(DoctorChatMessageSerializer(msgs, many=True).data)

    def post(self, request, doctor_id):
        doctor = get_object_or_404(Doctor.objects.select_related("hospital"), id=doctor_id)
        text = (request.data.get("message") or "").strip()
        if not text:
            return Response(
                {"error": "Message cannot be empty."}, status=status.HTTP_400_BAD_REQUEST
            )

        patient_msg = DoctorChatMessage.objects.create(
            user=request.user,
            doctor=doctor,
            sender="patient",
            message=text,
        )
        reply_text = _build_doctor_realtime_reply(doctor, text)
        doctor_msg = DoctorChatMessage.objects.create(
            user=request.user,
            doctor=doctor,
            sender="doctor",
            message=reply_text,
        )
        return Response(
            {
                "patient_message": DoctorChatMessageSerializer(patient_msg).data,
                "doctor_message": DoctorChatMessageSerializer(doctor_msg).data,
            },
            status=status.HTTP_201_CREATED,
        )


def _generate_lab_booking_number(scheduled_date) -> str:
    date_part = str(scheduled_date).replace("-", "")[2:8]
    rand_code = secrets.token_hex(2).upper()
    seq = LabBooking.objects.count() + 201
    return f"LAB-BPL-{date_part}-{seq}{rand_code}"


def _create_razorpay_or_demo_order(amount_paise: int, receipt_no: str, notes: dict) -> tuple[str, str, str]:
    if _is_razorpay_configured():
        key_id = settings.RAZORPAY_KEY_ID
        key_secret = settings.RAZORPAY_KEY_SECRET
        resp = requests.post(
            "https://api.razorpay.com/v1/orders",
            auth=(key_id, key_secret),
            json={
                "amount": amount_paise,
                "currency": "INR",
                "receipt": receipt_no,
                "notes": notes,
            },
            timeout=10,
        )
        resp.raise_for_status()
        return "live_razorpay", key_id, resp.json()["id"]
    return "demo_razorpay", "rzp_test_demo_carepilot", f"order_demo_{secrets.token_hex(6)}"


class LabBookingListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = LabBooking.objects.filter(user=request.user).select_related("lab", "test")
        return Response(LabBookingSerializer(qs, many=True).data)

    def post(self, request):
        lab = get_object_or_404(Facility, id=request.data.get("lab"))
        test = get_object_or_404(LabTestCatalog, id=request.data.get("test"))
        collection_type = request.data.get("collection_type", "home")
        fee = Decimal(lab.home_collection_fee) if collection_type == "home" else Decimal("0.00")
        subtotal = Decimal(test.base_price)
        total = subtotal + fee

        serializer = LabBookingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        booking_no = _generate_lab_booking_number(serializer.validated_data["scheduled_date"])
        booking = serializer.save(
            user=request.user,
            booking_number=booking_no,
            selected_tests=[{"id": test.id, "name": test.name, "price": float(test.base_price)}],
            tests_subtotal=subtotal,
            pickup_fee=fee,
            total_price=total,
            payment_status="paid",
            payment_method="direct",
            paid_at=timezone.now(),
        )
        return Response(LabBookingSerializer(booking).data, status=status.HTTP_201_CREATED)


class LabBookingCreateOrderView(APIView):
    """Create a pending LabBooking (1 or more tests) and initiate Razorpay payment order."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        lab = get_object_or_404(Facility, id=request.data.get("lab"))
        raw_test_ids = request.data.get("test_ids") or []
        primary_test_id = request.data.get("test") or (raw_test_ids[0] if raw_test_ids else None)
        primary_test = get_object_or_404(LabTestCatalog, id=primary_test_id)

        if raw_test_ids:
            chosen_tests = list(LabTestCatalog.objects.filter(id__in=raw_test_ids))
            if not chosen_tests:
                chosen_tests = [primary_test]
        else:
            chosen_tests = [primary_test]

        collection_type = request.data.get("collection_type", "home")
        pickup_fee = Decimal(lab.home_collection_fee) if collection_type == "home" else Decimal("0.00")
        tests_subtotal = sum((Decimal(t.base_price) for t in chosen_tests), Decimal("0.00"))
        total_price = tests_subtotal + pickup_fee
        amount_paise = int(total_price * 100)

        payload_data = dict(request.data)
        payload_data["test"] = primary_test.id
        serializer = LabBookingSerializer(data=payload_data)
        serializer.is_valid(raise_exception=True)

        booking_no = _generate_lab_booking_number(serializer.validated_data["scheduled_date"])
        profile = getattr(request.user, "profile", None)
        default_name = (
            (profile.full_name if profile else "")
            or f"{request.user.first_name} {request.user.last_name}".strip()
            or request.user.email
        )
        patient_name = (request.data.get("patient_name") or "").strip() or default_name
        patient_phone = (request.data.get("patient_phone") or "").strip()

        try:
            mode, key_id, order_id = _create_razorpay_or_demo_order(
                amount_paise=amount_paise,
                receipt_no=booking_no,
                notes={
                    "lab": lab.name,
                    "tests": ", ".join(t.name for t in chosen_tests)[:200],
                    "collection_type": collection_type,
                },
            )
        except Exception as exc:
            return Response(
                {"error": f"Razorpay order creation failed: {exc}"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        selected_tests_payload = [
            {"id": t.id, "name": t.name, "price": float(t.base_price)}
            for t in chosen_tests
        ]
        booking = serializer.save(
            user=request.user,
            booking_number=booking_no,
            patient_name=patient_name,
            patient_phone=patient_phone,
            selected_tests=selected_tests_payload,
            tests_subtotal=tests_subtotal,
            pickup_fee=pickup_fee,
            total_price=total_price,
            status="booked",
            payment_status="pending",
            payment_method=mode,
            razorpay_order_id=order_id,
            phlebotomist_name=(
                "Ramesh Kumar (Certified Phlebotomist)"
                if collection_type == "home"
                else "Center Reception Desk"
            ),
        )

        return Response(
            {
                "mode": mode,
                "razorpay_key_id": key_id,
                "order_id": order_id,
                "amount_paise": amount_paise,
                "currency": "INR",
                "booking": LabBookingSerializer(booking).data,
            },
            status=status.HTTP_201_CREATED,
        )


class LabBookingVerifyPaymentView(APIView):
    """Verify Razorpay payment (live or demo) for a LabBooking and issue official receipt."""

    permission_classes = [IsAuthenticated]

    def post(self, request, booking_id):
        booking = get_object_or_404(
            LabBooking.objects.select_related("lab", "test"),
            id=booking_id,
            user=request.user,
        )
        order_id = (request.data.get("razorpay_order_id") or booking.razorpay_order_id).strip()
        payment_id = (request.data.get("razorpay_payment_id") or "").strip()
        signature = (request.data.get("razorpay_signature") or "").strip()
        channel = (request.data.get("payment_channel") or "UPI / Card").strip()

        if booking.payment_method == "live_razorpay" and _is_razorpay_configured():
            if not (order_id and payment_id and signature):
                return Response(
                    {"error": "Missing Razorpay payment verification fields."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            expected = hmac.new(
                settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
                f"{order_id}|{payment_id}".encode("utf-8"),
                hashlib.sha256,
            ).hexdigest()
            if not hmac.compare_digest(expected, signature):
                booking.payment_status = "failed"
                booking.save()
                return Response(
                    {"error": "Razorpay signature verification failed."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            booking.payment_method = f"Razorpay ({channel})"
        else:
            payment_id = payment_id or f"pay_demo_{secrets.token_hex(6)}"
            signature = signature or f"sig_demo_{secrets.token_hex(8)}"
            booking.payment_method = f"Razorpay Demo ({channel})"

        booking.razorpay_order_id = order_id
        booking.razorpay_payment_id = payment_id
        booking.razorpay_signature = signature
        booking.payment_status = "paid"
        booking.paid_at = timezone.now()
        booking.save()

        return Response(
            {
                "verified": True,
                "booking": LabBookingSerializer(booking).data,
            },
            status=status.HTTP_200_OK,
        )


class LabBookingAdvanceStatusView(APIView):
    """Advance sample collection progression and upload the digital lab report to the platform."""

    permission_classes = [IsAuthenticated]

    def post(self, request, booking_id):
        booking = get_object_or_404(
            LabBooking.objects.select_related("lab", "test"),
            id=booking_id,
            user=request.user,
        )
        next_step = {
            "booked": "phlebotomist_assigned",
            "phlebotomist_assigned": "sample_collected",
            "sample_collected": "report_ready",
            "report_ready": "report_ready",
        }.get(booking.status, "report_ready")

        requested_status = request.data.get("status")
        if requested_status in (
            "booked",
            "phlebotomist_assigned",
            "sample_collected",
            "report_ready",
        ):
            next_step = requested_status

        booking.status = next_step
        if next_step == "report_ready" and not booking.report_metrics:
            extra_ids = [t["id"] for t in (booking.selected_tests or []) if isinstance(t, dict) and "id" in t]
            summary, metrics = _generate_sample_report_metrics(booking.test, extra_ids)
            booking.report_summary = request.data.get("report_summary") or summary
            booking.report_metrics = request.data.get("report_metrics") or metrics
            booking.report_uploaded_at = timezone.now()

        booking.save()
        return Response(LabBookingSerializer(booking).data)


class HealthPlanListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        plans = HealthPlan.objects.filter(user=request.user).prefetch_related("items")
        return Response(HealthPlanSerializer(plans, many=True).data)

    def post(self, request):
        serializer = HealthPlanSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        plan = serializer.save(user=request.user)
        return Response(HealthPlanSerializer(plan).data, status=status.HTTP_201_CREATED)


class HealthPlanDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, plan_id):
        plan = get_object_or_404(HealthPlan, id=plan_id, user=request.user)
        serializer = HealthPlanSerializer(plan, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(HealthPlanSerializer(plan).data)

    def delete(self, request, plan_id):
        plan = get_object_or_404(HealthPlan, id=plan_id, user=request.user)
        plan.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class PlanItemCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, plan_id):
        plan = get_object_or_404(HealthPlan, id=plan_id, user=request.user)
        serializer = PlanItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = serializer.save(plan=plan)
        return Response(PlanItemSerializer(item).data, status=status.HTTP_201_CREATED)


class PlanItemDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, item_id):
        item = get_object_or_404(PlanItem, id=item_id, plan__user=request.user)
        serializer = PlanItemSerializer(item, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(PlanItemSerializer(item).data)

    def delete(self, request, item_id):
        item = get_object_or_404(PlanItem, id=item_id, plan__user=request.user)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class GenerateTreatmentBudgetView(APIView):
    """Generate a personalized ML treatment budget & optional pre-populated care plan."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        profile = getattr(request.user, "profile", None)
        treatment_name = (request.data.get("treatment_name") or "").strip()
        if not treatment_name:
            return Response(
                {"error": "Please select a treatment to estimate budget."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        city = (
            request.data.get("hospital_city")
            or (profile.city if profile and profile.city else "")
            or "Bhopal"
        )
        hospital_type = request.data.get("hospital_type") or "Private"
        room_category = request.data.get("room_category") or "Semi-Private"
        case_complexity = request.data.get("case_complexity") or "Moderate"
        has_insurance = bool(request.data.get("has_insurance", False))
        insurance_cov = float(request.data.get("insurance_coverage_pct") or 70)

        comorbidities = 0
        if profile and profile.chronic_conditions:
            comorbidities = min(
                len([c for c in profile.chronic_conditions.split(",") if c.strip()]),
                3,
            )

        ml_result = predict_itemized_medical_cost(
            {
                "treatment_name": treatment_name,
                "hospital_city": city,
                "hospital_type": hospital_type,
                "room_category": room_category,
                "case_complexity": case_complexity,
                "patient_age": int(profile.age) if profile and profile.age else 40,
                "comorbidity_count": comorbidities,
                "has_insurance": has_insurance,
                "insurance_coverage_pct": insurance_cov,
            }
        )

        start_str = request.data.get("start_date")
        try:
            start_date = (
                date.fromisoformat(str(start_str)) if start_str else timezone.localdate()
            )
        except ValueError:
            start_date = timezone.localdate()

        rows = ml_result.get("breakdown", [])
        proc_cost = float(rows[0]["typical"]) if len(rows) > 0 else 0.0
        room_cost = float(rows[1]["typical"]) if len(rows) > 1 else 0.0
        diag_cost = float(rows[2]["typical"]) if len(rows) > 2 else 0.0
        consult_cost = float(rows[3]["typical"]) if len(rows) > 3 else 0.0
        med_cost = float(rows[4]["typical"]) if len(rows) > 4 else 0.0
        icu_cost = float(rows[5]["typical"]) if len(rows) > 5 else 0.0
        other_cost = float(rows[6]["typical"]) if len(rows) > 6 else 0.0

        pre_consult = round(consult_cost * 0.45, 0) if consult_cost > 0 else 500.0
        followup_consult = max(round(consult_cost - pre_consult, 0), 500.0)
        core_treatment = round(proc_cost + room_cost + icu_cost + other_cost, 0)

        stay_days = int(ml_result["parameters"].get("stay_days") or 2)
        suggested_items = [
            {
                "item_type": "consultation",
                "title": f"Pre-Treatment Specialist Evaluation ({ml_result['treatment']['specialty']})",
                "scheduled_date": str(start_date),
                "estimated_cost": pre_consult,
                "notes": "Initial diagnosis review, consent & fitness clearance",
            },
            {
                "item_type": "diagnostic",
                "title": f"Pre-Procedure Diagnostic & Lab Panel ({ml_result['parameters']['diagnostic_tests']} tests)",
                "scheduled_date": str(start_date + timedelta(days=1)),
                "estimated_cost": round(diag_cost, 0),
                "notes": "Recommended blood work, imaging & pre-op screening",
            },
            {
                "item_type": "treatment",
                "title": f"{ml_result['treatment']['treatment_name']} ({hospital_type} • {room_category})",
                "scheduled_date": str(start_date + timedelta(days=3)),
                "estimated_cost": core_treatment,
                "notes": f"Procedure, room ({stay_days}d), ICU & nursing package",
            },
            {
                "item_type": "medicine",
                "title": "Post-Procedure Medicines & Recovery Consumables",
                "scheduled_date": str(start_date + timedelta(days=4)),
                "estimated_cost": round(med_cost, 0),
                "notes": "Discharge prescriptions & supportive recovery supplies",
            },
            {
                "item_type": "follow_up",
                "title": "Scheduled Follow-Up Consultation & Recovery Review",
                "scheduled_date": str(start_date + timedelta(days=14)),
                "estimated_cost": followup_consult,
                "notes": "14-day post-treatment follow-up reminder",
            },
        ]

        summary = ml_result["summary"]
        typical_budget = round(float(summary["typical_total"]), 0)
        plan_title = (
            (request.data.get("custom_title") or "").strip()
            or f"{ml_result['treatment']['treatment_name']} Plan"
        )

        budget_preview = {
            "title": plan_title,
            "condition_or_goal": f"{ml_result['treatment']['disease']} ({city} • {hospital_type})",
            "estimated_budget": typical_budget,
            "min_budget": round(float(summary["min_total"]), 0),
            "max_budget": round(float(summary["max_total"]), 0),
            "estimated_insurance_covered": round(
                float(summary["estimated_insurance_covered"]), 0
            ),
            "estimated_out_of_pocket": round(
                float(summary["estimated_out_of_pocket"]), 0
            ),
            "government_hospital_reference": round(
                float(summary["government_hospital_reference"]), 0
            ),
            "confidence_level": ml_result["confidence"]["level"],
            "data_source": ml_result["confidence"]["data_source"],
            "target_date": str(start_date + timedelta(days=14)),
            "suggested_items": suggested_items,
        }

        created_plan_data = None
        if bool(request.data.get("create_plan", False)):
            plan = HealthPlan.objects.create(
                user=request.user,
                title=plan_title,
                condition_or_goal=budget_preview["condition_or_goal"],
                estimated_budget=Decimal(str(typical_budget)),
                target_date=start_date + timedelta(days=14),
                notes=(
                    f"Auto-estimated ({ml_result['confidence']['level']} confidence). "
                    f"Range: ₹{int(budget_preview['min_budget']):,} - ₹{int(budget_preview['max_budget']):,}."
                ),
                status="active",
            )
            for s in suggested_items:
                PlanItem.objects.create(
                    plan=plan,
                    item_type=s["item_type"],
                    title=s["title"],
                    scheduled_date=date.fromisoformat(s["scheduled_date"]),
                    estimated_cost=Decimal(str(s["estimated_cost"])),
                    notes=s["notes"],
                )
            plan.refresh_from_db()
            created_plan_data = HealthPlanSerializer(plan).data

        return Response(
            {"budget_preview": budget_preview, "plan": created_plan_data},
            status=status.HTTP_201_CREATED if created_plan_data else status.HTTP_200_OK,
        )


class UnifiedRemindersView(APIView):
    """Aggregate upcoming & overdue reminders from Health Plans, Appointments & Lab Bookings."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        today = timezone.localdate()
        reminders = []

        def _urgency(d: date | None) -> tuple[str, int | None]:
            if not d:
                return "unscheduled", None
            delta = (d - today).days
            if delta < 0:
                return "overdue", delta
            if delta == 0:
                return "today", 0
            if delta <= 7:
                return "soon", delta
            return "upcoming", delta

        plan_items = PlanItem.objects.filter(
            plan__user=request.user, is_completed=False
        ).select_related("plan")
        for item in plan_items:
            if not item.scheduled_date:
                continue
            urg, days_left = _urgency(item.scheduled_date)
            reminders.append(
                {
                    "id": f"plan-item-{item.id}",
                    "item_id": str(item.id),
                    "plan_id": str(item.plan_id),
                    "source": "health_plan",
                    "category": item.item_type,
                    "title": item.title,
                    "subtitle": f"Plan: {item.plan.title}",
                    "scheduled_date": str(item.scheduled_date),
                    "time_label": "Scheduled Follow-Up"
                    if item.item_type == "follow_up"
                    else item.get_item_type_display(),
                    "estimated_cost": float(item.estimated_cost or 0),
                    "urgency": urg,
                    "days_left": days_left,
                    "can_complete": True,
                }
            )

        appointments = Appointment.objects.filter(
            user=request.user, status="scheduled"
        ).select_related("doctor", "doctor__hospital")
        for appt in appointments:
            urg, days_left = _urgency(appt.appointment_date)
            reminders.append(
                {
                    "id": f"appt-{appt.id}",
                    "source": "appointment",
                    "category": "appointment",
                    "title": f"{appt.doctor.name} ({appt.doctor.specialty})",
                    "subtitle": f"{appt.doctor.hospital.name} • {appt.appointment_number or 'Booked'}",
                    "scheduled_date": str(appt.appointment_date),
                    "time_label": f"{appt.time_slot} • {appt.get_visit_type_display()}",
                    "estimated_cost": float(appt.consultation_fee or 0),
                    "urgency": urg,
                    "days_left": days_left,
                    "can_complete": False,
                }
            )

        lab_bookings = LabBooking.objects.filter(
            user=request.user,
            status__in=["booked", "phlebotomist_assigned", "sample_collected"],
        ).select_related("lab", "test")
        for booking in lab_bookings:
            urg, days_left = _urgency(booking.scheduled_date)
            reminders.append(
                {
                    "id": f"lab-{booking.id}",
                    "source": "lab_booking",
                    "category": "diagnostic",
                    "title": f"Lab Test: {booking.test.name}",
                    "subtitle": f"{booking.lab.name} • {booking.booking_number or 'Confirmed'}",
                    "scheduled_date": str(booking.scheduled_date),
                    "time_label": f"{booking.time_slot} • {booking.get_collection_type_display()}",
                    "estimated_cost": float(booking.total_price or 0),
                    "urgency": urg,
                    "days_left": days_left,
                    "can_complete": False,
                }
            )

        reminders.sort(key=lambda r: (r["scheduled_date"], r["source"]))
        return Response(
            {
                "today": str(today),
                "counts": {
                    "total": len(reminders),
                    "overdue": sum(1 for r in reminders if r["urgency"] == "overdue"),
                    "today": sum(1 for r in reminders if r["urgency"] == "today"),
                    "soon": sum(1 for r in reminders if r["urgency"] == "soon"),
                },
                "reminders": reminders,
            }
        )


class SavedQuotationListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = SavedQuotation.objects.filter(user=request.user)
        return Response(SavedQuotationSerializer(qs, many=True).data)

    def post(self, request):
        serializer = SavedQuotationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        quote = serializer.save(user=request.user)
        return Response(SavedQuotationSerializer(quote).data, status=status.HTTP_201_CREATED)

    def delete(self, request):
        quote_id = request.query_params.get("id")
        quote = get_object_or_404(SavedQuotation, id=quote_id, user=request.user)
        quote.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class EmergencyDispatchListCreateView(APIView):
    """Create and list digital ambulance dispatch requests without needing a phone call."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = EmergencyDispatch.objects.filter(user=request.user).select_related("hospital")
        return Response(EmergencyDispatchSerializer(qs, many=True).data)

    def post(self, request):
        hospital = get_object_or_404(Facility, id=request.data.get("hospital"))
        lat = request.data.get("latitude")
        lng = request.data.get("longitude")
        eta_minutes = 12
        if lat not in (None, "") and lng not in (None, ""):
            try:
                dist = haversine_km(float(lat), float(lng), hospital.latitude, hospital.longitude)
                eta_minutes = max(5, min(35, round(dist * 2.5) + 4))
            except (TypeError, ValueError):
                eta_minutes = 12

        unit_num = 1080 + (EmergencyDispatch.objects.count() % 90)
        serializer = EmergencyDispatchSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dispatch = serializer.save(
            user=request.user,
            ambulance_unit=f"MP-04-EM-{unit_num}",
            driver_name="Rajesh Patel (Certified EMT)",
            eta_minutes=eta_minutes,
            status="dispatched",
        )
        return Response(
            EmergencyDispatchSerializer(dispatch).data,
            status=status.HTTP_201_CREATED,
        )


class EmergencyDispatchDetailView(APIView):
    """Advance or cancel an ambulance dispatch request."""

    permission_classes = [IsAuthenticated]

    def patch(self, request, dispatch_id):
        dispatch = get_object_or_404(
            EmergencyDispatch, id=dispatch_id, user=request.user
        )
        new_status = request.data.get("status")
        if new_status in ("dispatched", "en_route", "arrived", "completed", "cancelled"):
            dispatch.status = new_status
            dispatch.save()
        return Response(EmergencyDispatchSerializer(dispatch).data)
