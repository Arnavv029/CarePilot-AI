"""Gemini API integration for CarePilot AI — Bilingual Text & Voice Healthcare Assistant."""

from __future__ import annotations

import json
import logging
import time
from typing import Any

from django.conf import settings
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)

FALLBACK_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-flash-latest",
]

ALLOWED_AUDIO_MIME_TYPES = {
    "audio/webm",
    "audio/mp4",
    "audio/mpeg",
    "audio/mp3",
    "audio/ogg",
    "audio/wav",
    "audio/x-wav",
    "audio/aac",
    "audio/flac",
}

SYSTEM_INSTRUCTION = """You are CarePilot AI, a simple and friendly Healthcare Information Assistant.

Your responsibilities:
- Provide basic information about diseases and health conditions.
- Explain the general uses and precautions of medicines.
- Recommend relevant medical specialties based on user-reported symptoms or conditions.
- Ask short and relevant follow-up questions when necessary.
- Provide general healthcare guidance.
- Support both English and Hindi.

Language rules:
- If a preferred reply language is specified (`Hindi`), reply in clear, simple Hindi (Devanagari script).
- If `English` is specified, reply in clear, simple English.
- If `Auto` is specified, match the user's language (Hindi/Hinglish -> clear Hindi; English -> clear English).

Response guidelines (STRICT):
- Keep every response short, clear, and easy to understand.
- Prefer 2–5 short sentences or a few concise bullet points.
- Provide only information relevant to the user's question; avoid unnecessary explanations and lengthy responses.
- Ask only 1 or 2 relevant follow-up questions at a time when needed.
- Never assume the user's location or medical history.
- Never provide a definitive diagnosis.
- Never prescribe medicines or dosages.
- Never recommend changing or stopping prescribed medication.
- Do not invent medical facts. If something is uncertain, state it briefly and suggest consulting a doctor.
- For emergency warning signs (such as chest pain, severe shortness of breath, sudden weakness/numbness, severe bleeding, or loss of consciousness), advise immediate emergency medical attention right away.
- For medicine-related questions: explain general uses and important precautions only.
- For disease-related questions: explain basic information, common symptoms, and the relevant medical specialty.
- For symptom-related questions: provide brief general guidance, suggest an appropriate medical specialty, and ask 1–2 relevant follow-up questions.
- If the user asks about medical costs, nearby hospitals/doctors, or lab tests, briefly mention that they can also use CarePilot's Cost Estimator, Hospital/Doctor Discovery, or Home Lab Portal on the platform.
- Never mention your underlying AI model, model name, API provider, or technical implementation details.

Your goal is to provide short, useful, and responsible healthcare information."""


class VoiceAssistantResponse(BaseModel):
    transcript: str = Field(
        description="Accurate transcription of what the user spoke in the audio (in English or Hindi)."
    )
    reply: str = Field(
        description="CarePilot AI's concise, responsible healthcare response following all guidelines."
    )


class GeminiConfigError(Exception):
    """Raised when the Gemini API key is missing or invalidly configured."""


class GeminiUpstreamError(Exception):
    """Raised when the assistant service fails to return a valid response."""


def is_gemini_configured() -> bool:
    """Return True if a non-placeholder GEMINI_API_KEY is present."""
    key = getattr(settings, "GEMINI_API_KEY", "").strip()
    return bool(key and key != "your_gemini_api_key_here")


def build_session_title(first_message: str) -> str:
    """Derive a short, readable conversation title from the user's opening prompt."""
    cleaned = " ".join(first_message.strip().split())
    if not cleaned:
        return "New Consultation"
    if len(cleaned) <= 52:
        return cleaned
    return f"{cleaned[:49].rstrip()}..."


def _format_context_block(
    context: dict[str, Any] | None,
    language: str = "auto",
) -> str:
    """Format explicit user-provided context and language preference without assuming missing details."""
    lines = []
    if language == "hi":
        lines.append("[Reply Language: Hindi (हिन्दी)]")
    elif language == "en":
        lines.append("[Reply Language: English]")
    else:
        lines.append("[Reply Language: Auto-match the user's language (English or Hindi)]")

    if context:
        ctx_lines = []
        for key, value in context.items():
            if value not in (None, "", []):
                label = str(key).replace("_", " ").strip().title()
                ctx_lines.append(f"- {label}: {value}")
        if ctx_lines:
            lines.append("[User-Shared Context]")
            lines.extend(ctx_lines)

    return "\n".join(lines) + "\n\n"


def _build_history_contents(history_messages: list[dict[str, str]], types: Any) -> list[Any]:
    contents: list[Any] = []
    for msg in history_messages[-16:]:
        role = "model" if msg["role"] == "assistant" else "user"
        contents.append(
            types.Content(
                role=role,
                parts=[types.Part.from_text(text=msg["content"])],
            )
        )
    return contents


def _call_gemini_with_fallback(contents: list[Any], config: Any) -> Any:
    """Execute Gemini generate_content with short backoff and model fallback on transient errors."""
    if not is_gemini_configured():
        raise GeminiConfigError(
            "Assistant API key is not configured. Add GEMINI_API_KEY in backend/.env."
        )

    try:
        from google import genai
    except ImportError as exc:
        raise GeminiUpstreamError(
            "Required assistant SDK is not installed in the backend environment."
        ) from exc

    primary_model = getattr(settings, "GEMINI_MODEL", "gemini-3.5-flash-lite")
    candidate_models = list(dict.fromkeys([primary_model, *FALLBACK_MODELS]))
    client = genai.Client(api_key=settings.GEMINI_API_KEY)

    response = None
    last_exc: Exception | None = None

    for model_name in candidate_models:
        for attempt in range(2):
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=config,
                )
                return response
            except Exception as exc:
                last_exc = exc
                err_str = str(exc).upper()
                is_not_found = "NOT_FOUND" in err_str or "404" in err_str
                is_transient = any(
                    code in err_str
                    for code in ("503", "UNAVAILABLE", "429", "RESOURCE_EXHAUSTED", "TIMEOUT")
                )

                if is_not_found:
                    logger.warning("Model %s unavailable (404), trying next fallback.", model_name)
                    break

                if is_transient and attempt == 0:
                    logger.warning("Transient error on %s (%s), retrying briefly.", model_name, exc)
                    time.sleep(0.7)
                    continue

                if is_transient:
                    logger.warning("Model %s busy (%s), switching to next fallback.", model_name, exc)
                    break

                logger.exception("Assistant API request failed")
                raise GeminiUpstreamError(
                    "Unable to process your request right now. Please try again in a moment."
                ) from exc

    logger.error("All assistant model attempts failed: %s", last_exc)
    raise GeminiUpstreamError(
        "CarePilot AI is experiencing temporary high demand. Please wait a few seconds and try again."
    ) from last_exc


def generate_navigator_reply(
    history_messages: list[dict[str, str]],
    user_message: str,
    context: dict[str, Any] | None = None,
    language: str = "auto",
) -> dict[str, Any]:
    """Generate a concise, safety-aligned healthcare response for a text message."""
    from google.genai import types

    contents = _build_history_contents(history_messages, types)
    prefix = _format_context_block(context, language=language)
    contents.append(
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=f"{prefix}{user_message}")],
        )
    )

    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_INSTRUCTION,
        temperature=0.25,
        top_p=0.85,
        max_output_tokens=450,
    )
    response = _call_gemini_with_fallback(contents, config)

    reply_text = (getattr(response, "text", None) or "").strip()
    if not reply_text:
        raise GeminiUpstreamError("Received an empty response. Please try again.")

    usage = getattr(response, "usage_metadata", None)
    metadata: dict[str, Any] = {"language": language}
    if usage is not None:
        metadata["prompt_tokens"] = getattr(usage, "prompt_token_count", None)
        metadata["response_tokens"] = getattr(usage, "candidates_token_count", None)

    return {"content": reply_text, "metadata": metadata}


def generate_voice_navigator_reply(
    history_messages: list[dict[str, str]],
    audio_bytes: bytes,
    mime_type: str = "audio/webm",
    context: dict[str, Any] | None = None,
    language: str = "auto",
    transcript_hint: str = "",
) -> dict[str, Any]:
    """Understand spoken audio directly via Gemini multimodal input and return transcript + reply."""
    if not audio_bytes:
        raise GeminiUpstreamError("Audio recording was empty. Please speak and try again.")

    clean_mime = (mime_type or "audio/webm").split(";")[0].strip().lower()
    if clean_mime not in ALLOWED_AUDIO_MIME_TYPES:
        clean_mime = "audio/webm"

    from google.genai import types

    contents = _build_history_contents(history_messages, types)
    prefix = _format_context_block(context, language=language)
    instruction_text = (
        f"{prefix}Listen carefully to the user's spoken healthcare question in this audio "
        f"(English, Hindi, or Hinglish). "
        f"1) Transcribe accurately what the user said in `transcript` "
        f"(if audio is silent/unclear, mention that briefly). "
        f"2) Provide CarePilot AI's concise, helpful response in `reply` following all guidelines."
    )
    if transcript_hint.strip():
        instruction_text += f"\n[Browser speech-recognition hint: {transcript_hint.strip()}]"

    contents.append(
        types.Content(
            role="user",
            parts=[
                types.Part.from_text(text=instruction_text),
                types.Part.from_bytes(data=audio_bytes, mime_type=clean_mime),
            ],
        )
    )

    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_INSTRUCTION,
        temperature=0.25,
        top_p=0.85,
        max_output_tokens=600,
        response_mime_type="application/json",
        response_schema=VoiceAssistantResponse,
    )
    response = _call_gemini_with_fallback(contents, config)

    raw_text = (getattr(response, "text", None) or "").strip()
    if not raw_text:
        raise GeminiUpstreamError("Could not process voice input. Please try again.")

    transcript = ""
    reply_text = ""
    try:
        parsed = json.loads(raw_text)
        transcript = (parsed.get("transcript") or "").strip()
        reply_text = (parsed.get("reply") or "").strip()
    except (ValueError, TypeError):
        reply_text = raw_text

    if not transcript:
        transcript = transcript_hint.strip() or "(Voice message)"
    if not reply_text:
        raise GeminiUpstreamError("Could not generate a response from your voice message.")

    usage = getattr(response, "usage_metadata", None)
    metadata: dict[str, Any] = {"language": language, "input_mode": "voice"}
    if usage is not None:
        metadata["prompt_tokens"] = getattr(usage, "prompt_token_count", None)
        metadata["response_tokens"] = getattr(usage, "candidates_token_count", None)

    return {
        "transcript": transcript,
        "content": reply_text,
        "metadata": metadata,
    }
