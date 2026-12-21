from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from schemes.management.commands.seed_schemes import ensure_verified_schemes_seeded
from schemes.models import SavedScheme, Scheme

User = get_user_model()


class GovernmentSchemesModuleTests(TestCase):
    def setUp(self):
        ensure_verified_schemes_seeded()
        self.user_a = User.objects.create_user(
            username="scheme_user_a@example.com",
            email="scheme_user_a@example.com",
            password="Password123!",
        )
        self.user_b = User.objects.create_user(
            username="scheme_user_b@example.com",
            email="scheme_user_b@example.com",
            password="Password123!",
        )
        self.token_a = Token.objects.create(user=self.user_a)
        self.token_b = Token.objects.create(user=self.user_b)

        self.client_anon = APIClient()
        self.client_a = APIClient()
        self.client_a.credentials(HTTP_AUTHORIZATION=f"Token {self.token_a.key}")
        self.client_b = APIClient()
        self.client_b.credentials(HTTP_AUTHORIZATION=f"Token {self.token_b.key}")

    def test_browse_search_and_filters(self):
        res_all = self.client_anon.get(reverse("schemes-list"))
        self.assertEqual(res_all.status_code, 200)
        self.assertGreaterEqual(res_all.data["total_count"], 12)

        # Search by keyword / benefit
        res_search = self.client_anon.get(reverse("schemes-search"), {"q": "Ayushman"})
        self.assertEqual(res_search.status_code, 200)
        names = [s["name"] for s in res_search.data["schemes"]]
        self.assertTrue(any("Ayushman" in n for n in names))

        # Category filter
        res_cat = self.client_anon.get(
            reverse("schemes-list"), {"category": "Senior Citizen Healthcare"}
        )
        self.assertEqual(res_cat.status_code, 200)
        self.assertGreaterEqual(res_cat.data["total_count"], 1)
        for s in res_cat.data["schemes"]:
            self.assertEqual(s["category"], "Senior Citizen Healthcare")

        # State filter (Madhya Pradesh state schemes)
        res_mp = self.client_anon.get(
            reverse("schemes-list"), {"state": "Madhya Pradesh", "government_level": "State"}
        )
        self.assertEqual(res_mp.status_code, 200)
        self.assertGreaterEqual(res_mp.data["total_count"], 3)

        # Categories & states metadata endpoints
        self.assertEqual(self.client_anon.get(reverse("schemes-categories")).status_code, 200)
        self.assertEqual(self.client_anon.get(reverse("schemes-states")).status_code, 200)

    def test_scheme_details_contains_official_application_instructions(self):
        res = self.client_anon.get(
            reverse("schemes-detail", kwargs={"identifier": "ayushman-bharat-pm-jay"})
        )
        self.assertEqual(res.status_code, 200)
        self.assertIn("application_process", res.data)
        self.assertGreaterEqual(len(res.data["application_process"]), 3)
        self.assertTrue(res.data["application_url"].startswith("https://"))
        self.assertTrue(res.data["official_source_url"].startswith("https://"))
        self.assertTrue(res.data["logo_url"].startswith("/scheme-logos/"))
        self.assertIsNotNone(res.data["last_verified_at"])

    def test_rule_based_eligibility_matches_insufficient_and_exclusions(self):
        # 1. Senior citizen (age 72, Madhya Pradesh)
        senior_res = self.client_a.post(
            reverse("schemes-check-eligibility"),
            {
                "age": 72,
                "gender": "Male",
                "state": "Madhya Pradesh",
                "annual_income": 300000,
                "disability_status": "no",
                "seeking_senior_citizen": True,
                "consent_given": True,
            },
            format="json",
        )
        self.assertEqual(senior_res.status_code, 200)
        self.assertIn("disclaimer", senior_res.data)
        by_slug = {r["slug"]: r for r in senior_res.data["results"]}

        # Eligible for 70+ Vay Vandana Card
        self.assertEqual(
            by_slug["ayushman-vay-vandana-70-plus"]["status"], "Potentially Eligible"
        )
        # Not eligible for maternity or child/adolescent or RAN (> 1.25L income)
        self.assertEqual(
            by_slug["janani-suraksha-yojana"]["status"],
            "Not Eligible Based on Provided Information",
        )
        self.assertEqual(
            by_slug["rashtriya-arogya-nidhi"]["status"],
            "Not Eligible Based on Provided Information",
        )
        self.assertEqual(
            by_slug["rashtriya-bal-swasthya-karyakram"]["status"],
            "Not Eligible Based on Provided Information",
        )

        # 2. Missing age / income / disability -> must return Insufficient Information (never Eligible!)
        sparse_res = self.client_anon.post(
            reverse("schemes-check-eligibility"),
            {"state": "Madhya Pradesh", "consent_given": False},
            format="json",
        )
        self.assertEqual(sparse_res.status_code, 200)
        sparse_by_slug = {r["slug"]: r for r in sparse_res.data["results"]}
        self.assertEqual(
            sparse_by_slug["ayushman-vay-vandana-70-plus"]["status"],
            "Insufficient Information",
        )
        self.assertEqual(
            sparse_by_slug["niramaya-national-trust-disability"]["status"],
            "Insufficient Information",
        )

    def test_rejects_sensitive_aadhaar_or_bank_fields(self):
        bad_res = self.client_a.post(
            reverse("schemes-check-eligibility"),
            {"age": 30, "aadhaar_number": "123456789012"},
            format="json",
        )
        self.assertEqual(bad_res.status_code, 400)

    def test_saved_schemes_persistence_and_user_isolation(self):
        scheme = Scheme.objects.get(slug="ayushman-bharat-pm-jay")

        # Unauthenticated save blocked
        unauth = self.client_anon.post(
            reverse("schemes-saved"), {"scheme_id": str(scheme.id)}, format="json"
        )
        self.assertEqual(unauth.status_code, 401)

        # User A saves scheme
        save_res = self.client_a.post(
            reverse("schemes-saved"), {"scheme_id": str(scheme.id)}, format="json"
        )
        self.assertEqual(save_res.status_code, 201)
        saved_id = save_res.data["saved_scheme"]["id"]

        # Duplicate save prevented
        dup_res = self.client_a.post(
            reverse("schemes-saved"), {"scheme_id": str(scheme.id)}, format="json"
        )
        self.assertEqual(dup_res.status_code, 200)
        self.assertFalse(dup_res.data["created"])
        self.assertEqual(SavedScheme.objects.filter(user=self.user_a).count(), 1)

        # User B cannot see or delete User A's saved scheme
        list_b = self.client_b.get(reverse("schemes-saved"))
        self.assertEqual(list_b.status_code, 200)
        self.assertEqual(len(list_b.data), 0)

        del_b = self.client_b.delete(
            reverse("schemes-saved-delete", kwargs={"item_id": saved_id})
        )
        self.assertEqual(del_b.status_code, 404)
        self.assertEqual(SavedScheme.objects.filter(user=self.user_a).count(), 1)

        # User A can delete own saved scheme
        del_a = self.client_a.delete(
            reverse("schemes-saved-delete", kwargs={"item_id": saved_id})
        )
        self.assertEqual(del_a.status_code, 204)
        self.assertEqual(SavedScheme.objects.filter(user=self.user_a).count(), 0)
