from rest_framework import serializers
from .models import ChatMessage, ChatSession


class ChatMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatMessage
        fields = ["id", "session", "role", "content", "metadata", "created_at"]
        read_only_fields = fields


class ChatSessionSerializer(serializers.ModelSerializer):
    message_count = serializers.IntegerField(read_only=True, default=0)
    last_message = serializers.SerializerMethodField()

    class Meta:
        model = ChatSession
        fields = [
            "id",
            "title",
            "context_summary",
            "message_count",
            "last_message",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at", "message_count", "last_message"]

    def get_last_message(self, obj: ChatSession) -> str:
        prefetched = getattr(obj, "_prefetched_objects_cache", {})
        if "messages" in prefetched:
            msgs = list(prefetched["messages"])
            last = msgs[-1] if msgs else None
        else:
            last = obj.messages.order_by("-created_at").first()
        if not last:
            return ""
        text = " ".join(last.content.split())
        return text[:90] + ("..." if len(text) > 90 else "")


class ChatSessionDetailSerializer(ChatSessionSerializer):
    messages = ChatMessageSerializer(many=True, read_only=True)

    class Meta(ChatSessionSerializer.Meta):
        fields = ChatSessionSerializer.Meta.fields + ["messages"]


class SendMessageSerializer(serializers.Serializer):
    message = serializers.CharField(max_length=8000, trim_whitespace=True)
    context = serializers.DictField(required=False, allow_null=True)
    language = serializers.ChoiceField(
        choices=["auto", "en", "hi"],
        required=False,
        default="auto",
    )

    def validate_message(self, value: str) -> str:
        if not value.strip():
            raise serializers.ValidationError("Message cannot be empty.")
        return value.strip()
