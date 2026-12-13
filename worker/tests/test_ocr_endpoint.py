"""Tests for POST /v1/ocr standalone Tesseract English + Bengali ('ben') REST endpoint."""

from __future__ import annotations

import io
from typing import Any

from fastapi.testclient import TestClient
from PIL import Image

from app.main import create_app


def _make_sample_png() -> bytes:
    img = Image.new("RGB", (200, 80), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_ocr_requires_worker_secret(monkeypatch: Any) -> None:
    monkeypatch.setenv("WORKER_SECRET", "test-secret")
    client = TestClient(create_app())
    resp = client.post(
        "/v1/ocr",
        files={"file": ("doc.png", _make_sample_png(), "image/png")},
        data={"lang": "eng+ben"},
    )
    assert resp.status_code == 401


def test_ocr_rejects_invalid_language(monkeypatch: Any) -> None:
    monkeypatch.setenv("WORKER_SECRET", "test-secret")
    client = TestClient(create_app())
    resp = client.post(
        "/v1/ocr",
        headers={"X-Worker-Secret": "test-secret"},
        files={"file": ("doc.png", _make_sample_png(), "image/png")},
        data={"lang": "invalid_lang"},
    )
    assert resp.status_code == 400
    assert "Unsupported language" in resp.json()["detail"]


def test_ocr_rejects_spoofed_magic_bytes(monkeypatch: Any) -> None:
    monkeypatch.setenv("WORKER_SECRET", "test-secret")
    client = TestClient(create_app())
    resp = client.post(
        "/v1/ocr",
        headers={"X-Worker-Secret": "test-secret"},
        files={"file": ("fake.png", b"not-a-real-image", "image/png")},
        data={"lang": "ben"},
    )
    assert resp.status_code == 400


def test_ocr_returns_bengali_and_english_utf8_text(monkeypatch: Any) -> None:
    monkeypatch.setenv("WORKER_SECRET", "test-secret")

    def fake_tesseract(pages: list[Any], language: str = "eng+ben") -> list[dict[str, Any]]:
        assert language == "eng+ben"
        assert len(pages) == 1
        return [
            {
                "text": "শ্যামলী গার্মেন্টস লিমিটেড\nCommercial Invoice INV-2026/045",
                "words": [
                    {"text": "শ্যামলী", "left": 10, "top": 12, "width": 50, "height": 18, "conf": 95},
                    {"text": "INV-2026/045", "left": 70, "top": 40, "width": 90, "height": 18, "conf": 98},
                ],
                "width": pages[0].width,
                "height": pages[0].height,
            }
        ]

    monkeypatch.setattr("app.routers.ocr.ocr_tesseract", fake_tesseract)
    client = TestClient(create_app())
    resp = client.post(
        "/v1/ocr",
        headers={"X-Worker-Secret": "test-secret"},
        files={"file": ("invoice.png", _make_sample_png(), "image/png")},
        data={"lang": "eng+ben"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    assert body["engine"] == "tesseract"
    assert body["language"] == "eng+ben"
    assert body["page_count"] == 1
    assert "শ্যামলী গার্মেন্টস লিমিটেড" in body["text"]
    assert body["pages"][0]["word_count"] == 2


def test_tesseract_preprocess_and_single_pass_extraction() -> None:
    from app.services.ocr import _extract_words_and_text, _preprocess_for_tesseract

    small = Image.new("RGB", (800, 400), color=(235, 235, 235))
    proc, scale = _preprocess_for_tesseract(small)
    assert proc.mode == "L"
    assert scale == 2.0
    assert proc.width == 1600
    assert proc.height == 800

    text, words = _extract_words_and_text(
        {
            "text": ["Invoice", "INV-01", "শ্যামলী"],
            "left": [20, 120, 20],
            "top": [40, 40, 100],
            "width": [80, 90, 100],
            "height": [24, 24, 26],
            "conf": [96, 94, 91],
            "block_num": [1, 1, 1],
            "par_num": [1, 1, 1],
            "line_num": [1, 1, 2],
        },
        scale=2.0,
    )
    assert text == "Invoice INV-01\nশ্যামলী"
    assert len(words) == 3
    assert words[0]["left"] == 10 and words[0]["top"] == 20
    assert words[2]["text"] == "শ্যামলী" and words[2]["top"] == 50
