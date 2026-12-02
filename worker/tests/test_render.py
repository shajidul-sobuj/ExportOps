"""Unit tests for file validation (magic bytes, size, page count) and page rendering."""

from __future__ import annotations

import io

import pymupdf
import pytest
from PIL import Image

from app.services.render import (
    MAX_FILE_BYTES,
    DocumentValidationError,
    detect_mime_from_magic,
    render_document_pages,
)


def _make_png_bytes(width: int = 200, height: int = 120) -> bytes:
    img = Image.new("RGB", (width, height), color=(240, 244, 248))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_pdf_bytes(num_pages: int = 1) -> bytes:
    doc = pymupdf.open()
    for i in range(num_pages):
        page = doc.new_page(width=400, height=500)
        page.insert_text((50, 72), f"Commercial Invoice Page {i + 1}")
    data = doc.tobytes()
    doc.close()
    return data


def test_detect_mime_from_magic_and_reject_spoofed_pdf() -> None:
    png = _make_png_bytes()
    pdf = _make_pdf_bytes(1)
    assert detect_mime_from_magic(png) == "image/png"
    assert detect_mime_from_magic(pdf) == "application/pdf"
    assert detect_mime_from_magic(b"not a real file") is None

    with pytest.raises(DocumentValidationError, match="Unsupported or corrupted"):
        render_document_pages(b"<html>fake pdf</html>", declared_mime="application/pdf")


def test_rejects_oversized_file() -> None:
    huge = b"%PDF-" + (b"0" * MAX_FILE_BYTES)
    with pytest.raises(DocumentValidationError, match="10 MB"):
        render_document_pages(huge, declared_mime="application/pdf")


def test_renders_multi_page_pdf_and_rejects_over_10_pages() -> None:
    pdf_2 = _make_pdf_bytes(2)
    mime, pages = render_document_pages(pdf_2, declared_mime="application/pdf")
    assert mime == "application/pdf"
    assert len(pages) == 2
    assert pages[0].page_num == 1
    assert pages[0].width > 0 and pages[0].height > 0
    assert pages[0].jpeg_bytes[:3] == b"\xff\xd8\xff"

    pdf_11 = _make_pdf_bytes(11)
    with pytest.raises(DocumentValidationError, match="10-page limit"):
        render_document_pages(pdf_11, declared_mime="application/pdf")


def test_renders_phone_photo_image_to_jpeg() -> None:
    png = _make_png_bytes(640, 480)
    mime, pages = render_document_pages(png, declared_mime="image/png")
    assert mime == "image/png"
    assert len(pages) == 1
    assert pages[0].width == 640
    assert pages[0].height == 480
    assert pages[0].jpeg_bytes[:3] == b"\xff\xd8\xff"
