from django.urls import path
from .views import (
    SendMessageView,
    SendVoiceMessageView,
    SessionDetailView,
    SessionListCreateView,
)

urlpatterns = [
    path("sessions/", SessionListCreateView.as_view(), name="chat-session-list"),
    path("sessions/<uuid:session_id>/", SessionDetailView.as_view(), name="chat-session-detail"),
    path(
        "sessions/<uuid:session_id>/messages/",
        SendMessageView.as_view(),
        name="chat-send-message",
    ),
    path(
        "sessions/<uuid:session_id>/voice/",
        SendVoiceMessageView.as_view(),
        name="chat-send-voice",
    ),
]
