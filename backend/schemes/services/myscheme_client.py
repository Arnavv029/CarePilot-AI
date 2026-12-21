"""Integration client for Government of India myScheme (API Setu) service APIs."""

from __future__ import annotations

import logging
from typing import Any

import requests
from django.conf import settings

logger = logging.getLogger(__name__)


def get_myscheme_integration_status() -> dict[str, Any]:
    """Return non-sensitive metadata indicating whether live API Setu credentials exist."""
    client_id = getattr(settings, "MYSCHEME_CLIENT_ID", "")
    api_key = getattr(settings, "MYSCHEME_API_KEY", "")
    configured = bool(client_id and api_key)
    return {
        "live_api_configured": configured,
        "provider": "API Setu - myScheme Collection",
        "portal_url": "https://www.myscheme.gov.in/",
        "docs_url": "https://directory.apisetu.gov.in/api-collection/myscheme",
        "mode": "live_api_plus_verified_db" if configured else "verified_government_catalogue",
        "note": (
            "Live API Setu myScheme credentials configured on backend."
            if configured
            else "Live API Setu subscription keys are not configured; serving verified records compiled from official government portals with source links and verification dates."
        ),
    }


def fetch_remote_myscheme_search(query: str = "", category: str = "") -> list[dict[str, Any]] | None:
    """Optional server-side call to API Setu myScheme endpoints when authorized credentials exist."""
    client_id = getattr(settings, "MYSCHEME_CLIENT_ID", "")
    api_key = getattr(settings, "MYSCHEME_API_KEY", "")
    base_url = getattr(settings, "MYSCHEME_API_BASE_URL", "").rstrip("/")
    if not (client_id and api_key and base_url):
        return None

    headers = {
        "X-APISETU-CLIENTID": client_id,
        "X-APISETU-APIKEY": api_key,
        "Accept": "application/json",
    }
    try:
        resp = requests.get(
            f"{base_url}/schemes",
            params={"q": query, "category": category},
            headers=headers,
            timeout=6,
        )
        if resp.status_code == 200:
            payload = resp.json()
            if isinstance(payload, list):
                return payload
            if isinstance(payload, dict) and isinstance(payload.get("schemes"), list):
                return payload["schemes"]
    except requests.RequestException as exc:
        logger.warning("myScheme API Setu request failed cleanly: %s", exc)
    return None
