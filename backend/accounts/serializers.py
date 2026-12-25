from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Q
from rest_framework import serializers

from .models import UserProfile

User = get_user_model()


class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = [
            "full_name",
            "city",
            "preferred_language",
            "insurance_plan_type",
            "deductible_remaining",
            "coinsurance_rate",
            "oop_max_remaining",
            "preferred_network",
            "age",
            "blood_group",
            "allergies",
            "chronic_conditions",
            "emergency_contact",
            "health_data_consent",
            "updated_at",
        ]
        read_only_fields = ["updated_at"]


class UserSerializer(serializers.ModelSerializer):
    profile = UserProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "profile"]


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150, trim_whitespace=True)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=6, max_length=128)
    insurance_plan_type = serializers.CharField(
        max_length=80, required=False, allow_blank=True, default=""
    )
    preferred_network = serializers.CharField(
        max_length=60, required=False, allow_blank=True, default=""
    )

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        if User.objects.filter(
            Q(email__iexact=normalized) | Q(username__iexact=normalized)
        ).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return normalized

    def validate_password(self, value: str) -> str:
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages))
        return value

    def create(self, validated_data):
        full_name = validated_data["full_name"].strip()
        email = validated_data["email"]
        parts = full_name.split(maxsplit=1)
        first_name = parts[0] if parts else ""
        last_name = parts[1] if len(parts) > 1 else ""

        user = User.objects.create_user(
            username=email[:150],
            email=email,
            password=validated_data["password"],
            first_name=first_name,
            last_name=last_name,
        )
        UserProfile.objects.create(
            user=user,
            full_name=full_name,
            insurance_plan_type=validated_data.get("insurance_plan_type", "").strip(),
            preferred_network=validated_data.get("preferred_network", "").strip(),
        )
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        email = attrs.get("email", "").strip().lower()
        password = attrs.get("password", "")

        user_obj = User.objects.filter(
            Q(email__iexact=email) | Q(username__iexact=email)
        ).first()
        username = user_obj.username if user_obj else email[:150]
        user = authenticate(username=username, password=password)
        if not user:
            raise serializers.ValidationError(
                {"non_field_errors": ["Invalid email or password."]}
            )
        if not user.is_active:
            raise serializers.ValidationError(
                {"non_field_errors": ["This account is disabled."]}
            )
        attrs["user"] = user
        return attrs
