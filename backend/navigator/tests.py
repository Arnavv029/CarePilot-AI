from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from navigator.models import (
    Doctor,
    Facility,
    MedicalProcedure,
    MedicationOption,
    TreatmentCostDataset,
)
from navigator.services.cost_calculator import calculate_out_of_pocket


class NavigatorApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        MedicalProcedure.objects.create(
            name="Knee MRI",
            category="Imaging",
            cpt_code="73721",
            description="MRI of knee",
            hospital_avg_cost=8500,
            outpatient_center_avg_cost=3200,
        )
        MedicationOption.objects.create(
            brand_name="Atorva",
            generic_name="Atorvastatin",
            drug_class="Statin",
            common_uses="Cholesterol",
            brand_monthly_cost=600,
            generic_monthly_cost=95,
            savings_tip="Use generic tier.",
        )
        self.f1 = Facility.objects.create(
            name="Trust Hospital",
            facility_type="hospital",
            category="Government / Trust",
            city="Bhopal",
            area="Saket Nagar",
            address="Main Rd",
            latitude=23.2089,
            longitude=77.4596,
            rating=4.4,
            base_cost_multiplier=0.72,
            specialties=["Orthopedics"],
        )
        self.f2 = Facility.objects.create(
            name="Corporate Hospital",
            facility_type="hospital",
            category="Multi-Specialty",
            city="Bhopal",
            area="Shahpura",
            address="C-Sector",
            latitude=23.2036,
            longitude=77.4207,
            rating=4.9,
            base_cost_multiplier=1.32,
            specialties=["Orthopedics"],
        )
        Doctor.objects.create(
            name="Dr. Ortho",
            specialty="Orthopedics",
            qualification="MS",
            hospital=self.f1,
            city="Bhopal",
            in_clinic_fee=600,
            video_fee=450,
        )
        self.treatment = TreatmentCostDataset.objects.create(
            name="Knee Arthroscopy",
            category="Surgery",
            code="ORTH-29881",
            description="Knee repair",
            base_consultation_fee=900,
            base_procedure_cost=68000,
            base_diagnostics_cost=6500,
            base_medicines_cost=3200,
            base_followup_cost=1500,
            typical_stay_days=1,
            data_source="NABH Tariff Benchmark",
            confidence_level="High",
            additional_expense_notes=["Physiotherapy sessions"],
        )

    def test_health_check(self):
        res = self.client.get(reverse("api-health"))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["status"], "ok")
        self.assertIn("gemini_configured", res.data)

    def test_cost_calculator_in_network(self):
        result = calculate_out_of_pocket(
            procedure_cost=2000,
            deductible_remaining=500,
            coinsurance_rate=20,
            copay=50,
            oop_max_remaining=4000,
            is_in_network=True,
        )
        self.assertEqual(result["estimated_patient_responsibility"], 840.0)
        self.assertEqual(result["estimated_plan_paid"], 1160.0)

    def test_procedures_and_medications_search(self):
        proc_res = self.client.get(reverse("navigator-procedures"), {"q": "MRI"})
        self.assertEqual(proc_res.status_code, 200)
        self.assertEqual(len(proc_res.data), 1)

        med_res = self.client.get(reverse("navigator-medications"), {"q": "Atorvastatin"})
        self.assertEqual(med_res.status_code, 200)
        self.assertEqual(len(med_res.data), 1)

    def test_itemized_quotation_and_hospital_comparison(self):
        q_res = self.client.post(
            reverse("navigator-quotation"),
            {
                "treatment_id": self.treatment.id,
                "city": "Bengaluru",
                "hospital_category": "Mid-Tier Private",
                "room_category": "Semi-Private",
                "has_insurance": True,
                "insurance_coverage_pct": 80,
            },
            format="json",
        )
        self.assertEqual(q_res.status_code, 200)
        self.assertEqual(len(q_res.data["breakdown"]), 6)
        self.assertEqual(q_res.data["confidence"]["level"], "High")

        cmp_res = self.client.post(
            reverse("navigator-compare"),
            {
                "facility_ids": [self.f1.id, self.f2.id],
                "disease_id": "knee_arthritis",
                "treatment_id": self.treatment.id,
                "patient_budget_inr": 60000,
                "preferred_location": "All Bhopal",
                "preferred_hospital_type": "Any",
                "city": "Bhopal",
            },
            format="json",
        )
        self.assertEqual(cmp_res.status_code, 200)
        self.assertEqual(len(cmp_res.data["results"]), 2)
        self.assertTrue(cmp_res.data["results"][0]["is_recommended"])
        self.assertIn("estimated_treatment_cost", cmp_res.data["results"][0])
        self.assertIn("rating", cmp_res.data["results"][0])

    def test_ml_cost_estimator_catalog_and_prediction(self):
        cat_res = self.client.get(reverse("navigator-ml-cost-estimator"))
        self.assertEqual(cat_res.status_code, 200)
        self.assertEqual(len(cat_res.data["treatments"]), 20)

        pred_res = self.client.post(
            reverse("navigator-ml-cost-estimator"),
            {
                "treatment_name": "Total Knee Replacement",
                "hospital_city": "Bhopal",
                "hospital_type": "Private",
                "room_category": "Semi-Private",
                "hospital_accreditation": "NABH",
                "case_complexity": "Moderate",
                "patient_age": 55,
                "gender": "Female",
                "comorbidity_count": 1,
                "has_insurance": True,
                "insurance_coverage_pct": 75,
            },
            format="json",
        )
        self.assertEqual(pred_res.status_code, 200)
        self.assertGreater(pred_res.data["summary"]["typical_total"], 10000)
        self.assertEqual(len(pred_res.data["breakdown"]), 7)
        self.assertIn(pred_res.data["confidence"]["level"], ("High", "Medium", "Estimated"))

    def test_icu_charges_zero_for_government_and_applied_for_private_and_trust(self):
        base_payload = {
            "treatment_name": "Total Knee Replacement",
            "hospital_city": "Bhopal",
            "room_category": "General Ward",
            "expected_icu_days": 2,
        }
        gov_res = self.client.post(
            reverse("navigator-ml-cost-estimator"),
            {**base_payload, "hospital_type": "Government"},
            format="json",
        )
        pri_res = self.client.post(
            reverse("navigator-ml-cost-estimator"),
            {**base_payload, "hospital_type": "Private"},
            format="json",
        )
        trust_res = self.client.post(
            reverse("navigator-ml-cost-estimator"),
            {**base_payload, "hospital_type": "Trust"},
            format="json",
        )

        self.assertEqual(gov_res.status_code, 200)
        self.assertEqual(pri_res.status_code, 200)
        self.assertEqual(trust_res.status_code, 200)

        gov_icu = next(r for r in gov_res.data["breakdown"] if "ICU Charges" in r["item"])
        pri_icu = next(r for r in pri_res.data["breakdown"] if "ICU Charges" in r["item"])
        trust_icu = next(r for r in trust_res.data["breakdown"] if "ICU Charges" in r["item"])

        self.assertEqual(gov_icu["typical"], 0.0)
        self.assertGreater(pri_icu["typical"], 10000.0)
        self.assertGreater(trust_icu["typical"], 8000.0)

    def test_doctor_discovery_by_city_and_gps(self):
        res = self.client.get(
            reverse("navigator-doctors"),
            {"city": "Bhopal", "lat": "23.2599", "lng": "77.4126"},
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(res.data), 1)
        self.assertIn("distance_km", res.data[0])
