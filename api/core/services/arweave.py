"""
Arweave document storage service.

Architecture (confirmed by Opus, June 2026):
  - Real upload: POST https://upload.ardrive.io/v1/tx (ArDrive Turbo)
  - Auth: ANS-104 signed data item using wallet JWK — NOT a simple API key.
    Python cannot cleanly produce ANS-104 signed data items, so real upload
    lives in the Node.js sidecar (services/chain/) using @ardrive/turbo-sdk.
  - Response field: `id` contains the Arweave tx_id.
  - Gateway URL: https://arweave.net/{tx_id}

Django role:
  - When ARWEAVE_SIDECAR_URL is set: POST {sidecar}/upload with
    { document_id, encrypted_bytes_b64 }, receive { tx_id, gateway_url }.
  - When ARWEAVE_SIDECAR_URL is absent: mock mode — MOCK-{uuid} tx_id,
    no HTTP call, full audit log with mock=True.

Setting names:
  ARWEAVE_SIDECAR_URL  — URL of the chain sidecar (e.g. http://localhost:4000)
  ARWEAVE_WALLET_JWK   — used by the sidecar, NOT by Django directly
  ARWEAVE_GATEWAY_URL  — default https://arweave.net
"""

import base64
import logging
import os
import uuid as _uuid

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

_DEFAULT_GATEWAY = "https://arweave.net"


def _gateway_url() -> str:
    return getattr(settings, "ARWEAVE_GATEWAY_URL", os.environ.get("ARWEAVE_GATEWAY_URL", _DEFAULT_GATEWAY)).rstrip("/")


def upload_document(document_id: str, encrypted_bytes: bytes) -> dict:
    """
    Upload encrypted document bytes to Arweave via the chain sidecar.

    Returns dict with keys: tx_id (str), gateway_url (str), mock (bool).

    Mock mode: ARWEAVE_SIDECAR_URL absent → returns MOCK-{uuid}, no HTTP call.
    Real mode: POST {sidecar_url}/upload → receives { tx_id, gateway_url }.

    On sidecar failure: raises RuntimeError — caller handles.
    """
    sidecar_url = os.environ.get("ARWEAVE_SIDECAR_URL") or getattr(settings, "ARWEAVE_SIDECAR_URL", None)

    if not sidecar_url:
        tx_id = f"MOCK-{_uuid.uuid4()}"
        gw = f"{_gateway_url()}/{tx_id}"
        logger.info(
            "Arweave mock upload — document_id=%s tx_id=%s. "
            "Set ARWEAVE_SIDECAR_URL to enable real upload.",
            document_id,
            tx_id,
        )
        return {"tx_id": tx_id, "gateway_url": gw, "mock": True}

    payload = {
        "document_id": str(document_id),
        "encrypted_bytes_b64": base64.b64encode(encrypted_bytes).decode("ascii"),
    }
    _auth = os.environ.get("CHAIN_SIDECAR_AUTH_TOKEN", "")
    _headers = {"X-Internal-Auth": _auth} if _auth else {}
    try:
        resp = requests.post(
            f"{sidecar_url.rstrip('/')}/upload",
            json=payload,
            timeout=30,
            headers=_headers,
        )
        resp.raise_for_status()
        data = resp.json()
        tx_id = data["tx_id"]
        gateway_url = data.get("gateway_url", f"{_gateway_url()}/{tx_id}")
        logger.info("Arweave upload — document_id=%s tx_id=%s", document_id, tx_id)
        return {"tx_id": tx_id, "gateway_url": gateway_url, "mock": False}
    except Exception as exc:
        logger.error(
            "Arweave sidecar upload failed — document_id=%s sidecar=%s: %s",
            document_id,
            sidecar_url,
            exc,
        )
        raise RuntimeError(f"Arweave upload failed: {exc}") from exc
