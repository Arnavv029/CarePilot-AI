from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from .models import ChatMessage, ChatSession
from .services.gemini_service import GeminiConfigError, generate_navigator_reply

User = get_user_model()


class ChatApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="patient@example.com",
            email="patient@example.com",
            password="CarePassword123!",
        )
        self.token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")

    def test_requires_authentication(self):
        anon = APIClient()
        res = anon.get(reverse("chat-session-list"))
        self.assertEqual(res.status_code, 401)

    def test_create_and_list_sessions(self):
        create_res = self.client.post(
            reverse("chat-session-list"),
            {"title": "MRI Cost Question"},
            format="json",
        )
        self.assertEqual(create_res.status_code, 201)
        session_id = create_res.data["id"]

        list_res = self.client.get(reverse("chat-session-list"))
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(len(list_res.data), 1)
        self.assertEqual(list_res.data[0]["id"], session_id)

    @patch("chat.views.generate_navigator_reply")
    def test_send_message_persists_turn_and_updates_title(self, mock_reply):
        mock_reply.return_value = {
            "content": "Consider an accredited standalone imaging center to save 40-60%.",
            "metadata": {"model": "gemini-3.5-flash-lite"},
        }
        session = ChatSession.objects.create(user=self.user)
        res = self.client.post(
            reverse("chat-send-message", kwargs={"session_id": session.id}),
            {"message": "How can I lower the cost of a knee MRI?"},
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(ChatMessage.objects.filter(session=session).count(), 2)
        session.refresh_from_db()
        self.assertIn("knee MRI", session.title)
        self.assertEqual(
            res.data["assistant_message"]["content"],
            "Consider an accredited standalone imaging center to save 40-60%.",
        )

    @patch(
        "chat.views.generate_navigator_reply",
        side_effect=GeminiConfigError("Missing key"),
    )
    def test_missing_api_key_returns_503_without_saving_orphan_messages(self, _mock):
        session = ChatSession.objects.create(user=self.user)
        res = self.client.post(
            reverse("chat-send-message", kwargs={"session_id": session.id}),
            {"message": "Hello"},
            format="json",
        )
        self.assertEqual(res.status_code, 503)
        self.assertEqual(res.data["code"], "GEMINI_API_KEY_MISSING")
        self.assertEqual(ChatMessage.objects.filter(session=session).count(), 0)

    @override_settings(GEMINI_API_KEY="test-key", GEMINI_MODEL="gemini-3.5-flash-lite")
    @patch("chat.services.gemini_service.time.sleep")
    @patch("google.genai.Client")
    def test_transient_503_falls_back_cleanly(self, mock_client_cls, _mock_sleep):
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = [
            Exception("503 UNAVAILABLE"),
            Exception("503 UNAVAILABLE"),
            SimpleNamespace(text="Please consult a general physician.", usage_metadata=None),
        ]
        mock_client_cls.return_value = mock_client

        result = generate_navigator_reply([], "I have a fever.", None, "en")
        self.assertEqual(result["content"], "Please consult a general physician.")
        self.assertGreaterEqual(mock_client.models.generate_content.call_count, 3)

    @patch("chat.views.generate_voice_navigator_reply")
    def test_send_voice_message_persists_transcript_and_reply(self, mock_voice):
        mock_voice.return_value = {
            "transcript": "मुझे दो दिन से हल्का बुखार है",
            "content": "हल्के बुखार के लिए आराम करें और पर्याप्त पानी पिएं। कृपया किसी जनरल फिजिशियन से सलाह लें।",
            "metadata": {"language": "auto", "input_mode": "voice"},
        }
        session = ChatSession.objects.create(user=self.user)
        audio = SimpleUploadedFile("voice.webm", b"fake-audio-bytes", content_type="audio/webm")
        res = self.client.post(
            reverse("chat-send-voice", kwargs={"session_id": session.id}),
            {"audio": audio, "language": "auto"},
            format="multipart",
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["user_message"]["metadata"]["input_mode"], "voice")
        self.assertIn("बुखार", res.data["user_message"]["content"])
        self.assertEqual(ChatMessage.objects.filter(session=session).count(), 2)
