import json
from django.db import transaction
from django.db.models import Count
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ChatMessage, ChatSession
from .serializers import (
    ChatMessageSerializer,
    ChatSessionDetailSerializer,
    ChatSessionSerializer,
    SendMessageSerializer,
)
from .services.gemini_service import (
    GeminiConfigError,
    GeminiUpstreamError,
    build_session_title,
    generate_navigator_reply,
    generate_voice_navigator_reply,
)


class SessionListCreateView(APIView):
    """List existing chat sessions or create a new consultation session."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        sessions = (
            ChatSession.objects.filter(user=request.user)
            .annotate(message_count=Count("messages"))
            .prefetch_related("messages")
            .order_by("-updated_at")
        )
        serializer = ChatSessionSerializer(sessions, many=True)
        return Response(serializer.data)

    def post(self, request):
        title = (request.data.get("title") or "").strip() or "New Consultation"
        context_summary = (request.data.get("context_summary") or "").strip()
        session = ChatSession.objects.create(
            user=request.user,
            title=title[:160],
            context_summary=context_summary,
        )
        serializer = ChatSessionDetailSerializer(session)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class SessionDetailView(APIView):
    """Retrieve, update, or delete a specific chat session."""

    permission_classes = [IsAuthenticated]

    def get(self, request, session_id):
        session = get_object_or_404(
            ChatSession.objects.filter(user=request.user)
            .annotate(message_count=Count("messages"))
            .prefetch_related("messages"),
            id=session_id,
        )
        serializer = ChatSessionDetailSerializer(session)
        return Response(serializer.data)

    def patch(self, request, session_id):
        session = get_object_or_404(ChatSession, id=session_id, user=request.user)
        if "title" in request.data:
            new_title = (request.data.get("title") or "").strip()
            if new_title:
                session.title = new_title[:160]
        if "context_summary" in request.data:
            session.context_summary = (request.data.get("context_summary") or "").strip()
        session.save()
        session = (
            ChatSession.objects.annotate(message_count=Count("messages"))
            .prefetch_related("messages")
            .get(id=session.id)
        )
        return Response(ChatSessionDetailSerializer(session).data)

    def delete(self, request, session_id):
        session = get_object_or_404(ChatSession, id=session_id, user=request.user)
        session.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SendMessageView(APIView):
    """Send a user message in a session and receive a Gemini AI response."""

    permission_classes = [IsAuthenticated]

    def post(self, request, session_id):
        session = get_object_or_404(ChatSession, id=session_id, user=request.user)
        serializer = SendMessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user_text = serializer.validated_data["message"]
        context = serializer.validated_data.get("context")
        language = serializer.validated_data.get("language", "auto")

        history = list(
            session.messages.order_by("created_at").values("role", "content")
        )

        try:
            ai_result = generate_navigator_reply(
                history_messages=history,
                user_message=user_text,
                context=context,
                language=language,
            )
        except GeminiConfigError as exc:
            return Response(
                {"error": str(exc), "code": "GEMINI_API_KEY_MISSING"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except GeminiUpstreamError as exc:
            return Response(
                {"error": str(exc), "code": "GEMINI_UPSTREAM_ERROR"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        with transaction.atomic():
            user_msg = ChatMessage.objects.create(
                session=session,
                role=ChatMessage.ROLE_USER,
                content=user_text,
                metadata={"context": context} if context else {},
            )
            assistant_msg = ChatMessage.objects.create(
                session=session,
                role=ChatMessage.ROLE_ASSISTANT,
                content=ai_result["content"],
                metadata=ai_result.get("metadata", {}),
            )
            if session.title == "New Consultation":
                session.title = build_session_title(user_text)
            session.save()

        refreshed_session = (
            ChatSession.objects.annotate(message_count=Count("messages"))
            .prefetch_related("messages")
            .get(id=session.id)
        )
        return Response(
            {
                "session": ChatSessionSerializer(refreshed_session).data,
                "user_message": ChatMessageSerializer(user_msg).data,
                "assistant_message": ChatMessageSerializer(assistant_msg).data,
            },
            status=status.HTTP_201_CREATED,
        )


class SendVoiceMessageView(APIView):
    """Receive spoken audio, process with Gemini multimodal understanding, and persist turn."""

    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, session_id):
        session = get_object_or_404(ChatSession, id=session_id, user=request.user)
        audio_file = request.FILES.get("audio")
        if not audio_file:
            return Response(
                {"error": "Audio recording file is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if audio_file.size > 15 * 1024 * 1024:
            return Response(
                {"error": "Audio recording is too large (max 15 MB)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        language = (request.data.get("language") or "auto").strip()
        if language not in ("auto", "en", "hi"):
            language = "auto"

        transcript_hint = (request.data.get("transcript_hint") or "").strip()
        raw_context = request.data.get("context")
        context = None
        if raw_context:
            try:
                parsed_ctx = json.loads(raw_context) if isinstance(raw_context, str) else raw_context
                if isinstance(parsed_ctx, dict):
                    context = parsed_ctx
            except (ValueError, TypeError):
                context = None

        history = list(session.messages.order_by("created_at").values("role", "content"))
        audio_bytes = audio_file.read()
        mime_type = getattr(audio_file, "content_type", "audio/webm") or "audio/webm"

        try:
            ai_result = generate_voice_navigator_reply(
                history_messages=history,
                audio_bytes=audio_bytes,
                mime_type=mime_type,
                context=context,
                language=language,
                transcript_hint=transcript_hint,
            )
        except GeminiConfigError as exc:
            return Response(
                {"error": str(exc), "code": "GEMINI_API_KEY_MISSING"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except GeminiUpstreamError as exc:
            return Response(
                {"error": str(exc), "code": "GEMINI_UPSTREAM_ERROR"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        user_transcript = ai_result["transcript"]
        with transaction.atomic():
            user_meta = {"input_mode": "voice"}
            if context:
                user_meta["context"] = context
            user_msg = ChatMessage.objects.create(
                session=session,
                role=ChatMessage.ROLE_USER,
                content=user_transcript,
                metadata=user_meta,
            )
            assistant_msg = ChatMessage.objects.create(
                session=session,
                role=ChatMessage.ROLE_ASSISTANT,
                content=ai_result["content"],
                metadata=ai_result.get("metadata", {"input_mode": "voice"}),
            )
            if session.title == "New Consultation":
                session.title = build_session_title(user_transcript)
            session.save()

        refreshed_session = (
            ChatSession.objects.annotate(message_count=Count("messages"))
            .prefetch_related("messages")
            .get(id=session.id)
        )
        return Response(
            {
                "session": ChatSessionSerializer(refreshed_session).data,
                "user_message": ChatMessageSerializer(user_msg).data,
                "assistant_message": ChatMessageSerializer(assistant_msg).data,
            },
            status=status.HTTP_201_CREATED,
        )
