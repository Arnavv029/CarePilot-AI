from datetime import date
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from navigator.models import Doctor, Facility, LabTestCatalog

User = get_user_model()


class CarehubWorkflowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="careuser@example.com",
            email="careuser@example.com",
            password="CarePassword123!",
        )
        token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")

        self.facility = Facility.objects.create(
            name="Test Care Lab & Hospital",
            facility_type="lab",
            category="Standalone Diagnostic / Lab",
            city="Bengaluru",
            area="Indiranagar",
            address="100 Feet Road",
            latitude=12.978,
            longitude=77.64,
            home_sample_collection=True,
            home_collection_fee=50,
        )
        self.doctor = Doctor.objects.create(
            name="Dr. Test Sharma",
            specialty="General Medicine",
            qualification="MBBS, MD",
            hospital=self.facility,
            city="Bengaluru",
            in_clinic_fee=600,
            video_fee=450,
        )
        self.lab_test = LabTestCatalog.objects.create(
            name="CBC Test",
            category="General Blood Panel",
            base_price=399,
            description="Complete Blood Count",
            parameters_included=["Hemoglobin", "Platelet Count"],
        )

    def test_appointment_and_doctor_chat(self):
        appt_res = self.client.post(
            reverse("carehub-appointments"),
            {
                "doctor": self.doctor.id,
                "visit_type": "video",
                "appointment_date": str(date.today()),
                "time_slot": "4:30 PM",
                "reason": "Fever & sore throat",
            },
            format="json",
        )
        self.assertEqual(appt_res.status_code, 201)
        self.assertEqual(float(appt_res.data["consultation_fee"]), 450.0)

        chat_res = self.client.post(
            reverse("carehub-doctor-chat", kwargs={"doctor_id": self.doctor.id}),
            {"message": "नमस्ते डॉक्टर, मुझे हल्का बुखार है।"},
            format="json",
        )
        self.assertEqual(chat_res.status_code, 201)
        self.assertEqual(chat_res.data["doctor_message"]["sender"], "doctor")

    @override_settings(RAZORPAY_KEY_ID="", RAZORPAY_KEY_SECRET="")
    def test_razorpay_demo_order_verify_and_receipt(self):
        order_res = self.client.post(
            reverse("carehub-appointment-create-order"),
            {
                "doctor": self.doctor.id,
                "visit_type": "in_clinic",
                "appointment_date": str(date.today()),
                "time_slot": "04:30 PM",
                "patient_name": "Aarav Verma",
                "patient_phone": "9876543210",
                "reason": "Knee pain checkup",
            },
            format="json",
        )
        self.assertEqual(order_res.status_code, 201)
        self.assertEqual(order_res.data["mode"], "demo_razorpay")
        self.assertEqual(order_res.data["amount_paise"], 60000)
        appt = order_res.data["appointment"]
        self.assertTrue(appt["appointment_number"].startswith("APT-BPL-"))
        self.assertEqual(appt["payment_status"], "pending")

        verify_res = self.client.post(
            reverse("carehub-appointment-verify-payment", kwargs={"appointment_id": appt["id"]}),
            {
                "razorpay_order_id": order_res.data["order_id"],
                "payment_channel": "UPI",
            },
            format="json",
        )
        self.assertEqual(verify_res.status_code, 200)
        self.assertTrue(verify_res.data["verified"])
        confirmed = verify_res.data["appointment"]
        self.assertEqual(confirmed["payment_status"], "paid")
        self.assertEqual(confirmed["status"], "scheduled")
        self.assertTrue(confirmed["razorpay_payment_id"].startswith("pay_demo_"))

    def test_home_lab_booking_and_report_upload(self):
        book_res = self.client.post(
            reverse("carehub-lab-bookings"),
            {
                "lab": self.facility.id,
                "test": self.lab_test.id,
                "collection_type": "home",
                "address": "123 MG Road, Bengaluru",
                "scheduled_date": str(date.today()),
                "time_slot": "07:00 AM - 08:00 AM",
            },
            format="json",
        )
        self.assertEqual(book_res.status_code, 201)
        self.assertEqual(float(book_res.data["total_price"]), 449.0)
        booking_id = book_res.data["id"]

        adv_res = self.client.post(
            reverse("carehub-lab-advance", kwargs={"booking_id": booking_id}),
            {"status": "report_ready"},
            format="json",
        )
        self.assertEqual(adv_res.status_code, 200)
        self.assertEqual(adv_res.data["status"], "report_ready")
        self.assertGreaterEqual(len(adv_res.data["report_metrics"]), 2)

    @override_settings(RAZORPAY_KEY_ID="", RAZORPAY_KEY_SECRET="")
    def test_lab_razorpay_order_verify_and_receipt(self):
        test2 = LabTestCatalog.objects.create(
            name="Thyroid Profile",
            category="Hormone Panel",
            base_price=450,
            description="T3, T4, TSH",
            parameters_included=["TSH"],
        )
        order_res = self.client.post(
            reverse("carehub-lab-create-order"),
            {
                "lab": self.facility.id,
                "test_ids": [self.lab_test.id, test2.id],
                "collection_type": "home",
                "patient_name": "Riya Verma",
                "patient_phone": "9876543210",
                "address": "Arera Colony, Bhopal",
                "latitude": 23.2118,
                "longitude": 77.4375,
                "scheduled_date": str(date.today()),
                "time_slot": "07:30 AM - 08:30 AM",
            },
            format="json",
        )
        self.assertEqual(order_res.status_code, 201)
        # 399 + 450 tests + 50 home pickup = 899
        self.assertEqual(float(order_res.data["booking"]["total_price"]), 899.0)
        self.assertTrue(order_res.data["booking"]["booking_number"].startswith("LAB-BPL-"))

        verify_res = self.client.post(
            reverse(
                "carehub-lab-verify-payment",
                kwargs={"booking_id": order_res.data["booking"]["id"]},
            ),
            {"razorpay_order_id": order_res.data["order_id"], "payment_channel": "UPI"},
            format="json",
        )
        self.assertEqual(verify_res.status_code, 200)
        self.assertTrue(verify_res.data["verified"])
        self.assertEqual(verify_res.data["booking"]["payment_status"], "paid")

    def test_health_plan_and_dashboard_summary(self):
        plan_res = self.client.post(
            reverse("carehub-health-plans"),
            {
                "title": "Knee Recovery Plan",
                "condition_or_goal": "Post-MRI orthopedic care",
                "estimated_budget": "15000.00",
            },
            format="json",
        )
        self.assertEqual(plan_res.status_code, 201)
        plan_id = plan_res.data["id"]

        item_res = self.client.post(
            reverse("carehub-plan-item-create", kwargs={"plan_id": plan_id}),
            {
                "item_type": "diagnostic",
                "title": "3T Knee MRI",
                "estimated_cost": "3200.00",
            },
            format="json",
        )
        self.assertEqual(item_res.status_code, 201)

        dash_res = self.client.get(reverse("carehub-dashboard"))
        self.assertEqual(dash_res.status_code, 200)
        self.assertEqual(dash_res.data["stats"]["active_health_plans"], 1)

    def test_emergency_ambulance_dispatch_without_call(self):
        res = self.client.post(
            reverse("carehub-emergency-dispatch"),
            {
                "hospital": self.facility.id,
                "patient_name": "Rohan Sharma",
                "contact_number": "9876543210",
                "pickup_address": "MP Nagar Zone 2, Bhopal",
                "latitude": 23.2313,
                "longitude": 77.4337,
                "emergency_type": "Cardiac / Chest Pain",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["status"], "dispatched")
        self.assertTrue(res.data["ambulance_unit"].startswith("MP-04-EM-"))

        dispatch_id = res.data["id"]
        patch_res = self.client.patch(
            reverse("carehub-emergency-dispatch-detail", kwargs={"dispatch_id": dispatch_id}),
            {"status": "en_route"},
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.data["status"], "en_route")

    def test_personalized_planning_budget_expenses_reminders_and_consent_profile(self):
        # 1. Generate estimated treatment budget & auto-create plan
        budget_res = self.client.post(
            reverse("carehub-health-plan-generate-budget"),
            {
                "treatment_name": "Total Knee Replacement",
                "hospital_city": "Bhopal",
                "hospital_type": "Private",
                "room_category": "Semi-Private",
                "create_plan": True,
                "start_date": str(timezone.localdate()),
            },
            format="json",
        )
        self.assertEqual(budget_res.status_code, 201)
        self.assertIn("budget_preview", budget_res.data)
        self.assertGreater(budget_res.data["budget_preview"]["estimated_budget"], 0)
        plan = budget_res.data["plan"]
        self.assertEqual(len(plan["items"]), 5)

        # 2. Log actual medical expense on the first planned item
        first_item = plan["items"][0]
        item_patch = self.client.patch(
            reverse("carehub-plan-item-detail", kwargs={"item_id": first_item["id"]}),
            {"actual_cost": "1200.00"},
            format="json",
        )
        self.assertEqual(item_patch.status_code, 200)
        self.assertEqual(float(item_patch.data["actual_cost"]), 1200.0)

        # 3. Verify unified reminders aggregates follow-up items & due today urgency
        rem_res = self.client.get(reverse("carehub-reminders"))
        self.assertEqual(rem_res.status_code, 200)
        self.assertGreaterEqual(rem_res.data["counts"]["total"], 5)
        self.assertGreaterEqual(rem_res.data["counts"]["today"], 1)

        # 4. Update consent-controlled basic health profile
        profile_res = self.client.patch(
            reverse("auth-me"),
            {
                "age": 42,
                "blood_group": "O+",
                "allergies": "Penicillin",
                "chronic_conditions": "Hypertension",
                "emergency_contact": "Priya Verma - 9876543210",
                "health_data_consent": True,
            },
            format="json",
        )
        self.assertEqual(profile_res.status_code, 200)
        self.assertTrue(profile_res.data["profile"]["health_data_consent"])
        self.assertEqual(profile_res.data["profile"]["blood_group"], "O+")
