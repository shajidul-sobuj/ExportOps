"""Tests for M4 durable DB-leased document-processing queue."""

from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.config import Settings, load_settings
from app.main import create_app
from app.routers import health as health_router
from app.services.pipeline import ProcessOutcome
from app.services.queue import DocumentQueueWorker, backoff_seconds
from app.services.storage import SupabaseWorkerRepository


def _make_settings(**overrides: Any) -> Settings:
    base: dict[str, Any] = {
        "version": "1.0.0",
        "supabase_url": "",
        "supabase_service_role_key": "",
        "worker_secret": "test-secret-1234567890",
        "gemini_api_key": "test-gemini-key",
        "gemini_model": "gemini-3.6-flash",
        "gemini_price_in_per_m": 0.5,
        "gemini_price_out_per_m": 1.5,
        "extraction_pipeline": "P1",
        "ocr_mode": "none",
        "ocr_for_boxes": False,
        "ocr_space_api_key": "",
        "tess_lang": "eng+ben",
        "sentry_dsn": "",
        "paid_tier": False,
        "worker_id": "worker-test-1",
        "queue_poll_seconds": 0.05,
        "queue_lease_seconds": 300,
        "queue_concurrency": 2,
    }
    base.update(overrides)
    return Settings(**base)


@dataclass
class FakeQueueRepo:
    """In-memory mock DB simulating processing_jobs + claim_processing_job lease semantics."""

    jobs: list[dict[str, Any]] = field(default_factory=list)
    documents: dict[str, dict[str, Any]] = field(default_factory=dict)
    now: datetime = field(default_factory=lambda: datetime(2026, 12, 23, 12, 0, 0, tzinfo=timezone.utc))
    lease_extensions: list[tuple[str, str, int]] = field(default_factory=list)

    def enqueue_processing_job(
        self, document_id: str, company_id: str, max_attempts: int = 3
    ) -> dict[str, Any]:
        for job in self.jobs:
            if job["document_id"] == document_id and job["status"] in ("queued", "running"):
                return dict(job)
        job = {
            "id": f"job-{len(self.jobs) + 1}",
            "company_id": company_id,
            "document_id": document_id,
            "status": "queued",
            "attempts": 0,
            "max_attempts": max_attempts,
            "run_after": self.now.isoformat(),
            "leased_by": None,
            "lease_expires_at": None,
            "last_error": None,
        }
        self.jobs.append(job)
        return dict(job)

    def claim_processing_job(self, worker_id: str, lease_seconds: int) -> dict[str, Any] | None:
        for job in self.jobs:
            run_after = datetime.fromisoformat(job["run_after"])
            lease_exp = (
                datetime.fromisoformat(job["lease_expires_at"])
                if job.get("lease_expires_at")
                else None
            )
            ready_queued = job["status"] == "queued" and run_after <= self.now
            expired_running = job["status"] == "running" and lease_exp is not None and lease_exp < self.now
            if ready_queued or expired_running:
                job["status"] = "running"
                job["attempts"] = int(job["attempts"]) + 1
                job["leased_by"] = worker_id
                job["lease_expires_at"] = (self.now + timedelta(seconds=lease_seconds)).isoformat()
                return dict(job)
        return None

    def extend_job_lease(self, job_id: str, worker_id: str, lease_seconds: int) -> bool:
        for job in self.jobs:
            if job["id"] == job_id and job["status"] == "running" and job["leased_by"] == worker_id:
                job["lease_expires_at"] = (self.now + timedelta(seconds=lease_seconds)).isoformat()
                self.lease_extensions.append((job_id, worker_id, lease_seconds))
                return True
        return False

    def complete_processing_job(self, job_id: str, worker_id: str) -> None:
        for job in self.jobs:
            if job["id"] == job_id and job["leased_by"] == worker_id:
                job["status"] = "succeeded"
                job["leased_by"] = None
                job["lease_expires_at"] = None
                job["last_error"] = None

    def fail_processing_job(
        self,
        job_id: str,
        worker_id: str,
        status: str,
        last_error: str,
        run_after_iso: str | None = None,
    ) -> None:
        for job in self.jobs:
            if job["id"] == job_id and job["leased_by"] == worker_id:
                job["status"] = status
                job["leased_by"] = None
                job["lease_expires_at"] = None
                job["last_error"] = last_error
                if run_after_iso is not None:
                    job["run_after"] = run_after_iso

    def update_document(self, document_id: str, fields: dict[str, Any]) -> None:
        self.documents.setdefault(document_id, {"id": document_id}).update(fields)


def test_backoff_seconds_formula() -> None:
    assert backoff_seconds(1) == 60
    assert backoff_seconds(2) == 120
    assert backoff_seconds(3) == 240


def test_load_settings_queue_env_defaults_and_overrides(monkeypatch: pytest.MonkeyPatch) -> None:
    for key in ("WORKER_ID", "QUEUE_POLL_SECONDS", "QUEUE_LEASE_SECONDS", "QUEUE_CONCURRENCY"):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("EXTRACTION_PIPELINE", "P1")
    monkeypatch.setenv("OCR_MODE", "none")

    defaults = load_settings()
    assert defaults.worker_id
    assert defaults.queue_poll_seconds == 2.0
    assert defaults.queue_lease_seconds == 300
    assert defaults.queue_concurrency == 2

    monkeypatch.setenv("WORKER_ID", "aca-rev-42")
    monkeypatch.setenv("QUEUE_POLL_SECONDS", "5")
    monkeypatch.setenv("QUEUE_LEASE_SECONDS", "180")
    monkeypatch.setenv("QUEUE_CONCURRENCY", "4")

    custom = load_settings()
    assert custom.worker_id == "aca-rev-42"
    assert custom.queue_poll_seconds == 5.0
    assert custom.queue_lease_seconds == 180
    assert custom.queue_concurrency == 4


def test_claim_and_succeed_clears_lease() -> None:
    repo = FakeQueueRepo(documents={"doc-1": {"id": "doc-1", "status": "queued"}})
    repo.enqueue_processing_job("doc-1", "comp-1")
    settings = _make_settings()

    def ok_runner(doc_id: str, comp_id: str, _settings: Settings, _repo: Any) -> ProcessOutcome:
        return ProcessOutcome(status="needs_review", extraction_id="ext-1")

    worker = DocumentQueueWorker(settings=settings, repo=repo, runner=ok_runner, clock=lambda: repo.now)
    processed = asyncio.run(worker.process_one())

    assert processed is True
    assert repo.jobs[0]["status"] == "succeeded"
    assert repo.jobs[0]["attempts"] == 1
    assert repo.jobs[0]["leased_by"] is None
    assert repo.jobs[0]["lease_expires_at"] is None
    assert repo.jobs[0]["last_error"] is None


def test_exponential_backoff_and_dead_letter_on_exceptions() -> None:
    repo = FakeQueueRepo(documents={"doc-1": {"id": "doc-1", "status": "queued"}})
    repo.enqueue_processing_job("doc-1", "comp-1", max_attempts=3)
    settings = _make_settings()

    def boom_runner(doc_id: str, comp_id: str, _settings: Settings, _repo: Any) -> ProcessOutcome:
        raise RuntimeError("transient network failure")

    worker = DocumentQueueWorker(settings=settings, repo=repo, runner=boom_runner, clock=lambda: repo.now)

    # Attempt 1 fails -> queued with 30 * 2^1 = 60s backoff
    assert asyncio.run(worker.process_one()) is True
    job = repo.jobs[0]
    assert job["status"] == "queued"
    assert job["attempts"] == 1
    assert "transient network failure" in str(job["last_error"])
    assert datetime.fromisoformat(job["run_after"]) == repo.now + timedelta(seconds=60)
    assert repo.documents["doc-1"]["status"] == "queued"

    # Not claimable before run_after
    assert asyncio.run(worker.process_one()) is False

    # Advance past 60s -> Attempt 2 fails -> queued with 30 * 2^2 = 120s backoff
    repo.now += timedelta(seconds=61)
    assert asyncio.run(worker.process_one()) is True
    assert job["status"] == "queued"
    assert job["attempts"] == 2
    assert datetime.fromisoformat(job["run_after"]) == repo.now + timedelta(seconds=120)

    # Advance past 120s -> Attempt 3 reaches max_attempts -> dead + document marked failed with last_error
    repo.now += timedelta(seconds=121)
    assert asyncio.run(worker.process_one()) is True
    assert job["status"] == "dead"
    assert job["attempts"] == 3
    assert job["leased_by"] is None
    assert repo.documents["doc-1"]["status"] == "failed"
    assert repo.documents["doc-1"]["error_message"] == job["last_error"]


def test_terminal_non_retryable_outcome_does_not_retry() -> None:
    repo = FakeQueueRepo(documents={"doc-1": {"id": "doc-1", "status": "queued"}})
    repo.enqueue_processing_job("doc-1", "comp-1", max_attempts=3)
    settings = _make_settings()

    def limit_runner(doc_id: str, comp_id: str, _settings: Settings, _repo: Any) -> ProcessOutcome:
        repo.update_document(doc_id, {"status": "failed", "error_message": "plan_limit"})
        return ProcessOutcome(status="failed", error_message="plan_limit")

    worker = DocumentQueueWorker(settings=settings, repo=repo, runner=limit_runner, clock=lambda: repo.now)
    assert asyncio.run(worker.process_one()) is True

    assert repo.jobs[0]["status"] == "failed"
    assert repo.jobs[0]["attempts"] == 1
    assert repo.jobs[0]["last_error"] == "plan_limit"
    assert repo.documents["doc-1"]["status"] == "failed"


def test_expired_lease_reclaimed_and_heartbeat_extends_lease() -> None:
    repo = FakeQueueRepo(documents={"doc-1": {"id": "doc-1", "status": "processing"}})
    repo.jobs.append(
        {
            "id": "job-stale",
            "company_id": "comp-1",
            "document_id": "doc-1",
            "status": "running",
            "attempts": 1,
            "max_attempts": 3,
            "run_after": (repo.now - timedelta(minutes=10)).isoformat(),
            "leased_by": "dead-worker",
            "lease_expires_at": (repo.now - timedelta(seconds=5)).isoformat(),
            "last_error": None,
        }
    )

    settings = _make_settings(worker_id="live-worker", queue_lease_seconds=120)

    def slow_runner(doc_id: str, comp_id: str, _settings: Settings, _repo: Any) -> ProcessOutcome:
        time.sleep(0.08)
        return ProcessOutcome(status="needs_review", extraction_id="ext-2")

    worker = DocumentQueueWorker(
        settings=settings,
        repo=repo,
        runner=slow_runner,
        clock=lambda: repo.now,
        heartbeat_interval_seconds=0.02,
    )
    assert asyncio.run(worker.process_one()) is True

    assert len(repo.lease_extensions) >= 1
    assert repo.lease_extensions[0] == ("job-stale", "live-worker", 120)
    assert repo.jobs[0]["status"] == "succeeded"
    assert repo.jobs[0]["attempts"] == 2


def test_polling_loop_wakes_on_kick_and_respects_concurrency() -> None:
    repo = FakeQueueRepo()
    for i in range(3):
        repo.enqueue_processing_job(f"doc-{i}", "comp-1")

    active = 0
    max_active = 0
    done_docs: list[str] = []

    def concurrent_runner(doc_id: str, comp_id: str, _settings: Settings, _repo: Any) -> ProcessOutcome:
        nonlocal active, max_active
        active += 1
        max_active = max(max_active, active)
        time.sleep(0.04)
        active -= 1
        done_docs.append(doc_id)
        return ProcessOutcome(status="needs_review", extraction_id=f"ext-{doc_id}")

    async def _run() -> None:
        worker = DocumentQueueWorker(
            settings=_make_settings(queue_poll_seconds=30.0, queue_concurrency=2),
            repo=repo,
            runner=concurrent_runner,
            clock=lambda: repo.now,
        )
        worker.start()
        worker.kick()
        deadline = time.monotonic() + 2.0
        while len(done_docs) < 3 and time.monotonic() < deadline:
            await asyncio.sleep(0.01)
        await worker.stop()

    asyncio.run(_run())
    assert sorted(done_docs) == ["doc-0", "doc-1", "doc-2"]
    assert max_active <= 2
    assert all(j["status"] == "succeeded" for j in repo.jobs)


def test_process_endpoint_enqueues_idempotently_and_kicks_worker(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("WORKER_SECRET", "top-secret-worker-key")
    monkeypatch.setenv("EXTRACTION_PIPELINE", "P1")
    monkeypatch.setenv("OCR_MODE", "none")
    monkeypatch.setenv("OCR_FOR_BOXES", "false")
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_SERVICE_ROLE_KEY", raising=False)
    monkeypatch.setattr(health_router, "get_tesseract_langs", lambda: [])

    repo = FakeQueueRepo()
    kicks: list[int] = []
    worker = DocumentQueueWorker(settings=_make_settings(), repo=repo)
    orig_kick = worker.kick

    def spy_kick() -> None:
        kicks.append(1)
        orig_kick()

    worker.kick = spy_kick  # type: ignore[method-assign]

    app = create_app()
    with TestClient(app) as client:
        app.state.queue_worker = worker
        headers = {"X-Worker-Secret": "top-secret-worker-key"}
        r1 = client.post("/v1/process", headers=headers, json={"document_id": "d1", "company_id": "c1"})
        r2 = client.post("/v1/process", headers=headers, json={"document_id": "d1", "company_id": "c1"})

    assert r1.status_code == 202
    assert r2.status_code == 202
    assert len(repo.jobs) == 1
    assert len(kicks) == 2


def test_supabase_repo_enqueue_handles_23505_and_claim_rpc() -> None:
    class _UniqueViolation(Exception):
        code = "23505"

    class _FakeResp:
        def __init__(self, data: Any) -> None:
            self.data = data

    class _FakeTable:
        def __init__(self, fail_insert: bool) -> None:
            self._fail_insert = fail_insert
            self._op = ""

        def insert(self, _payload: dict[str, Any]) -> _FakeTable:
            self._op = "insert"
            return self

        def select(self, *_args: Any) -> _FakeTable:
            self._op = "select"
            return self

        def eq(self, *_args: Any) -> _FakeTable:
            return self

        def in_(self, *_args: Any) -> _FakeTable:
            return self

        def limit(self, *_args: Any) -> _FakeTable:
            return self

        def execute(self) -> _FakeResp:
            if self._op == "insert" and self._fail_insert:
                raise _UniqueViolation("duplicate key value violates unique constraint")
            return _FakeResp([{"id": "job-existing", "document_id": "doc-1", "status": "queued"}])

    class _FakeClient:
        def __init__(self) -> None:
            self.rpc_calls: list[tuple[str, dict[str, Any]]] = []

        def table(self, _name: str) -> _FakeTable:
            return _FakeTable(fail_insert=True)

        def rpc(self, fn: str, params: dict[str, Any]) -> Any:
            self.rpc_calls.append((fn, params))

            class _Exec:
                def execute(self) -> _FakeResp:
                    return _FakeResp([{"id": "job-existing", "status": "running", "attempts": 1}])

            return _Exec()

    repo = SupabaseWorkerRepository.__new__(SupabaseWorkerRepository)
    fake_client = _FakeClient()
    repo.client = fake_client

    enqueued = repo.enqueue_processing_job("doc-1", "comp-1")
    assert enqueued["id"] == "job-existing"

    claimed = repo.claim_processing_job("worker-a", 180)
    assert claimed is not None
    assert claimed["id"] == "job-existing"
    assert fake_client.rpc_calls == [
        ("claim_processing_job", {"p_worker": "worker-a", "p_lease_seconds": 180})
    ]
