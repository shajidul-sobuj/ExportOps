"""POST /v1/process endpoint: idempotent enqueue + queue worker kick."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, status
from pydantic import BaseModel, Field

from app.config import Settings
from app.deps import get_settings, verify_worker_secret
from app.services.queue import DocumentQueueWorker
from app.services.storage import SupabaseWorkerRepository

router = APIRouter(prefix="/v1", dependencies=[Depends(verify_worker_secret)])


class ProcessRequest(BaseModel):
    document_id: str = Field(..., min_length=1)
    company_id: str = Field(..., min_length=1)


def _enqueue_and_kick(
    document_id: str,
    company_id: str,
    settings: Settings,
    queue_worker: DocumentQueueWorker | None,
) -> None:
    if queue_worker is not None:
        queue_worker.repo.enqueue_processing_job(document_id=document_id, company_id=company_id)
        queue_worker.kick()
        return
    repo = SupabaseWorkerRepository(settings)
    repo.enqueue_processing_job(document_id=document_id, company_id=company_id)


@router.post("/process", status_code=status.HTTP_202_ACCEPTED)
def process_document(
    payload: ProcessRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
) -> dict[str, bool]:
    queue_worker: DocumentQueueWorker | None = getattr(request.app.state, "queue_worker", None)
    _enqueue_and_kick(
        document_id=payload.document_id,
        company_id=payload.company_id,
        settings=settings,
        queue_worker=queue_worker,
    )
    return {"accepted": True}
