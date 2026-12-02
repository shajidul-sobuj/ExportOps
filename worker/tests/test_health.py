"""Day 0 tests: /health endpoint, Tesseract startup check, and worker secret auth."""

from __future__ import annotations

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app.deps import verify_worker_secret
from app.main import create_app
from app.routers import health as health_router


def test_health_endpoint_succeeds_when_ben_is_available(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("EXTRACTION_PIPELINE", "P3")
    monkeypatch.setenv("OCR_MODE", "tesseract")
    monkeypatch.setattr(health_router, "get_tesseract_langs", lambda: ["ben", "eng"])

    app = create_app()
    with TestClient(app) as client:
        response = client.get("/health")

    assert response.status_code == 200
    body = response.json()
    assert body["ok"] is True
    assert body["version"] == "1.0.0"
    assert body["pipeline"] == "P3"
    assert body["ocr_mode"] == "tesseract"
    assert "ben" in body["tesseract_langs"]


def test_startup_fails_loudly_when_ben_missing_and_ocr_needs_tesseract(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("EXTRACTION_PIPELINE", "P3")
    monkeypatch.setenv("OCR_MODE", "tesseract")
    monkeypatch.setattr(health_router, "get_tesseract_langs", lambda: ["eng"])

    app = create_app()
    with pytest.raises(RuntimeError, match="ben"):
        with TestClient(app):
            pass


def test_startup_succeeds_when_p1_with_ocr_none_and_no_boxes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("EXTRACTION_PIPELINE", "P1")
    monkeypatch.setenv("OCR_MODE", "none")
    monkeypatch.setenv("OCR_FOR_BOXES", "false")
    monkeypatch.setattr(health_router, "get_tesseract_langs", lambda: [])

    app = create_app()
    with TestClient(app) as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["ok"] is True
    assert response.json()["pipeline"] == "P1"
    assert response.json()["ocr_mode"] == "none"


def test_worker_secret_verification(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("WORKER_SECRET", "super-secret-value-1234567890")

    protected = FastAPI()

    @protected.get("/protected", dependencies=[Depends(verify_worker_secret)])
    def _protected() -> dict[str, bool]:
        return {"ok": True}

    client = TestClient(protected)
    assert client.get("/protected").status_code == 401
    assert client.get("/protected", headers={"X-Worker-Secret": "wrong"}).status_code == 401
    assert (
        client.get(
            "/protected", headers={"X-Worker-Secret": "super-secret-value-1234567890"}
        ).status_code
        == 200
    )
