"""POST /v1/validate-shipment endpoint running the deterministic R01-R23 rule engine."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.config import Settings
from app.deps import get_settings, verify_worker_secret
from app.rules.engine import sync_discrepancies_for_shipment
from app.services.storage import SupabaseWorkerRepository

router = APIRouter(prefix="/v1", dependencies=[Depends(verify_worker_secret)])


class ValidateShipmentRequest(BaseModel):
    shipment_id: str = Field(..., min_length=1)
    company_id: str = Field(..., min_length=1)


@router.post("/validate-shipment")
def validate_shipment(
    payload: ValidateShipmentRequest,
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    repo = SupabaseWorkerRepository(settings)
    try:
        result = sync_discrepancies_for_shipment(
            supabase_client=repo.client,
            shipment_id=payload.shipment_id,
            company_id=payload.company_id,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    return result
