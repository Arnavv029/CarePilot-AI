from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from insurance.management.commands.seed_insurance import ensure_verified_insurance_seeded
from insurance.models import InsurancePlan
from navigator.models import Facility

User = get_user_model()


class HealthInsuranceSectionTests(TestCase):
    def setUp(self):
        ensure_verified_insurance_seeded()
        Facility.objects.create(
            name="Bhopal Test Multi-Specialty Hospital",
            facility_type="hospital",
            category="Multi-Specialty",
            city="Bhopal",
            area="Arera Colony",
            address="E-5 Arera Colony, Bhopal",
            latitude=23.21,
            longitude=77.43,
            accepts_cashless_insurance=True,
            has_24x7_emergency=True,
            has_icu=True,
        )
        self.client = APIClient()

    def test_browse_search_and_filter_insurance_plans(self):
        comp_res = self.client.get(reverse("insurance-companies"))
        self.assertEqual(comp_res.status_code, 200)
        self.assertGreaterEqual(len(comp_res.data), 4)

        plans_res = self.client.get(reverse("insurance-plans-list"))
        self.assertEqual(plans_res.status_code, 200)
        self.assertGreaterEqual(plans_res.data["total_count"], 6)
        self.assertIn("disclaimer", plans_res.data)

        search_res = self.client.get(reverse("insurance-plans-list"), {"q": "Optima"})
        self.assertEqual(search_res.status_code, 200)
        self.assertEqual(search_res.data["total_count"], 1)
        self.assertEqual(search_res.data["plans"][0]["slug"], "hdfc-ergo-optima-secure")

        senior_res = self.client.get(
            reverse("insurance-plans-list"), {"type": "Senior Citizen"}
        )
        self.assertEqual(senior_res.status_code, 200)
        self.assertGreaterEqual(senior_res.data["total_count"], 1)

        individual_res = self.client.get(
            reverse("insurance-plans-list"), {"type": "Individual"}
        )
        self.assertEqual(individual_res.status_code, 200)
        self.assertGreaterEqual(individual_res.data["total_count"], 6)

    def test_plan_details_and_network_hospital_integration(self):
        res = self.client.get(
            reverse("insurance-plan-detail", kwargs={"identifier": "hdfc-ergo-optima-secure"}),
            {"city": "Bhopal"},
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["company"]["logo_url"], "/insurance-logos/hdfc-ergo.png")
        self.assertTrue(res.data["purchase_url"].startswith("https://"))
        self.assertGreaterEqual(len(res.data["network_hospitals"]), 1)
        self.assertEqual(
            res.data["network_hospitals"][0]["name"],
            "Bhopal Test Multi-Specialty Hospital",
        )

    def test_find_insurance_matching_and_consent(self):
        # Requires consent when pre-existing medical conditions submitted
        no_consent = self.client.post(
            reverse("insurance-find"),
            {
                "age": 64,
                "who_needs_insurance": "parents",
                "has_pre_existing_conditions": "yes",
                "consent_given": False,
            },
            format="json",
        )
        self.assertEqual(no_consent.status_code, 400)

        # Senior parent aged 65 in Bhopal -> Red Carpet strong/good match with 12m PED reason
        senior_match = self.client.post(
            reverse("insurance-find"),
            {
                "age": 65,
                "state": "Madhya Pradesh",
                "city": "Bhopal",
                "family_members": 1,
                "who_needs_insurance": "parents",
                "annual_budget": 20000,
                "desired_coverage": 1000000,
                "has_existing_insurance": "no",
                "has_pre_existing_conditions": "yes",
                "pre_existing_details": "Mild Hypertension",
                "consent_given": True,
            },
            format="json",
        )
        self.assertEqual(senior_match.status_code, 200)
        self.assertIn("disclaimer", senior_match.data)
        self.assertGreater(senior_match.data["counts"]["total"], 0)

    def test_compare_up_to_three_plans(self):
        p1 = InsurancePlan.objects.get(slug="star-senior-citizens-red-carpet")
        p2 = InsurancePlan.objects.get(slug="hdfc-ergo-optima-secure")
        p3 = InsurancePlan.objects.get(slug="niva-bupa-reassure-2")

        res = self.client.post(
            reverse("insurance-compare"),
            {"plan_ids": [str(p1.id), str(p2.id), str(p3.id)]},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 3)
        self.assertGreaterEqual(len(res.data["key_differences"]), 1)
