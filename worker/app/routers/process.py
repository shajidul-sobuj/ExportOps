"""POST /v1/process endpoint triggering asynchronous document extraction."""

from __future__ import annotations

from fastapi import APIRouter, BackgroundTasks, Depends, status
from pydantic import BaseModel, Field

from app.config import Settings
from app.deps import get_settings, verify_worker_secret
from app.services.pipeline import process_document_job
from app.services.storage import SupabaseWorkerRepository

router = APIRouter(prefix="/v1", dependencies=[Depends(verify_worker_secret)])


class ProcessRequest(BaseModel):
    document_id: str = Field(..., min_length=1)
    company_id: str = Field(..., min_length=1)


def _run_background_job(document_id: str, company_id: str, settings: Settings) -> None:
    repo = SupabaseWorkerRepository(settings)
    process_document_job(
        document_id=document_id,
        company_id=company_id,
        settings=settings,
        repo=repo,
    )


@router.post("/process", status_code=status.HTTP_202_ACCEPTED)
def process_document(
    payload: ProcessRequest,
    background_tasks: BackgroundTasks,
    settings: Settings = Depends(get_settings),
) -> dict[str, bool]:
    background_tasks.add_task(
        _run_background_job,
        payload.document_id,
        payload.company_id,
        settings,
    )
    return {"accepted": True}
