"""POST /v1/locate endpoint to recompute field_boxes from stored OCR words."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.config import Settings
from app.deps import get_settings, verify_worker_secret
from app.services.locate import locate_field_boxes
from app.services.storage import SupabaseWorkerRepository

router = APIRouter(prefix="/v1", dependencies=[Depends(verify_worker_secret)])


class LocateRequest(BaseModel):
    extraction_id: str = Field(..., min_length=1)


@router.post("/locate")
def recompute_field_boxes(
    payload: LocateRequest,
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    repo = SupabaseWorkerRepository(settings)
    res = (
        repo.client.table("extractions")
        .select("id, reviewed_json, raw_json, ocr_pages")
        .eq("id", payload.extraction_id)
        .maybe_single()
        .execute()
    )
    row = res.data if res else None
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Extraction not found")

    data = row.get("reviewed_json") or row.get("raw_json") or {}
    ocr_pages = row.get("ocr_pages") or []
    boxes = locate_field_boxes(data, ocr_pages)

    repo.client.table("extractions").update({"field_boxes": boxes}).eq(
        "id", payload.extraction_id
    ).execute()

    return {"extraction_id": payload.extraction_id, "field_boxes": boxes}
