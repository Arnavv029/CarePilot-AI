from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

User = get_user_model()


class AccountsAuthTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_register_login_me_and_logout_flow(self):
        # Register
        reg_res = self.client.post(
            reverse("auth-register"),
            {
                "full_name": "Alex Rivera",
                "email": "alex@example.com",
                "password": "StrongCarePassword123!",
                "insurance_plan_type": "PPO",
            },
            format="json",
        )
        self.assertEqual(reg_res.status_code, 201)
        self.assertIn("token", reg_res.data)
        self.assertEqual(reg_res.data["user"]["email"], "alex@example.com")
        self.assertEqual(reg_res.data["user"]["profile"]["insurance_plan_type"], "PPO")

        # Login
        login_res = self.client.post(
            reverse("auth-login"),
            {
                "email": "alex@example.com",
                "password": "StrongCarePassword123!",
            },
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)
        token = login_res.data["token"]

        # Me endpoint (authenticated)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token}")
        me_res = self.client.get(reverse("auth-me"))
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.data["profile"]["full_name"], "Alex Rivera")

        # Update profile
        patch_res = self.client.patch(
            reverse("auth-me"),
            {"deductible_remaining": "650.00", "coinsurance_rate": 20},
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(
            patch_res.data["profile"]["deductible_remaining"], "650.00"
        )

        # Logout invalidates token
        logout_res = self.client.post(reverse("auth-logout"))
        self.assertEqual(logout_res.status_code, 200)
        me_after_logout = self.client.get(reverse("auth-me"))
        self.assertEqual(me_after_logout.status_code, 401)
