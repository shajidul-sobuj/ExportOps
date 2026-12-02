"""PDF/image validation and JPEG page rendering ported from reference/bakeoff_runner.py."""

from __future__ import annotations

import io
from dataclasses import dataclass

from PIL import Image, ImageOps

MAX_FILE_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_PAGES = 10
DEFAULT_DPI = 170
MAX_PAGE_JPEG_BYTES = 950_000

ALLOWED_MIME_TYPES = frozenset(
    {
        "application/pdf",
        "image/jpeg",
        "image/png",
        "image/webp",
    }
)


@dataclass(frozen=True)
class RenderedPage:
    page_num: int
    jpeg_bytes: bytes
    width: int
    height: int


class DocumentValidationError(ValueError):
    """Raised when an uploaded document violates type, size, or page limits."""


def detect_mime_from_magic(data: bytes) -> str | None:
    """Inspect leading magic bytes to determine real file type."""
    if len(data) < 4:
        return None
    if data[:5] == b"%PDF-":
        return "application/pdf"
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def validate_document_bytes(data: bytes, declared_mime: str | None = None) -> str:
    """Validate size and magic bytes; return detected MIME type."""
    if not data:
        raise DocumentValidationError("Uploaded file is empty.")
    if len(data) > MAX_FILE_BYTES:
        raise DocumentValidationError("File exceeds the 10 MB size limit.")

    detected = detect_mime_from_magic(data)
    if detected is None or detected not in ALLOWED_MIME_TYPES:
        raise DocumentValidationError(
            "Unsupported or corrupted file type. Upload a PDF, JPEG, PNG, or WebP file."
        )
    if declared_mime and declared_mime not in ALLOWED_MIME_TYPES:
        raise DocumentValidationError(f"Unsupported MIME type: {declared_mime}")
    return detected


def _compress_to_jpeg(img: Image.Image, max_bytes: int = MAX_PAGE_JPEG_BYTES) -> tuple[bytes, int, int]:
    quality, scale = 85, 1.0
    rgb = img.convert("RGB")
    while True:
        buf = io.BytesIO()
        im = rgb if scale == 1.0 else rgb.resize((max(1, int(rgb.width * scale)), max(1, int(rgb.height * scale))))
        im.save(buf, "JPEG", quality=quality)
        if buf.tell() <= max_bytes or (quality <= 45 and scale <= 0.5):
            return buf.getvalue(), im.width, im.height
        if quality > 45:
            quality -= 10
        else:
            scale *= 0.8


def render_document_pages(
    data: bytes,
    declared_mime: str | None = None,
    dpi: int = DEFAULT_DPI,
    max_bytes: int = MAX_PAGE_JPEG_BYTES,
) -> tuple[str, list[RenderedPage]]:
    """Validate and render PDF or image bytes into EXIF-oriented JPEGs under max_bytes."""
    detected_mime = validate_document_bytes(data, declared_mime=declared_mime)
    pil_pages: list[Image.Image] = []

    if detected_mime == "application/pdf":
        import pymupdf

        try:
            doc = pymupdf.open(stream=data, filetype="pdf")
        except Exception as exc:
            raise DocumentValidationError("Could not open PDF file (corrupted or unreadable).") from exc

        try:
            if doc.is_encrypted:
                raise DocumentValidationError(
                    "Password-protected PDFs are not supported. Remove the password and re-upload."
                )
            if len(doc) == 0:
                raise DocumentValidationError("PDF has no pages.")
            if len(doc) > MAX_PAGES:
                raise DocumentValidationError(
                    f"PDF has {len(doc)} pages, exceeding the {MAX_PAGES}-page limit."
                )
            for page in doc:
                pix = page.get_pixmap(dpi=dpi)
                pil_pages.append(Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB"))
        finally:
            doc.close()
    else:
        try:
            img = Image.open(io.BytesIO(data))
            img = ImageOps.exif_transpose(img)
            pil_pages.append(img.convert("RGB"))
        except Exception as exc:
            raise DocumentValidationError("Could not decode image file.") from exc

    rendered: list[RenderedPage] = []
    for idx, img in enumerate(pil_pages, start=1):
        jpeg_bytes, width, height = _compress_to_jpeg(img, max_bytes=max_bytes)
        rendered.append(RenderedPage(page_num=idx, jpeg_bytes=jpeg_bytes, width=width, height=height))

    return detected_mime, rendered
