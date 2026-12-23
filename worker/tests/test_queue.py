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
from app.services.storage import WORKER_MUTABLE_DOC_STATUSES, SupabaseWorkerRepository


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
    extractions: list[dict[str, Any]] = field(default_factory=list)
    now: datetime = field(default_factory=lambda: datetime(2026, 12, 23, 12, 0, 0, tzinfo=timezone.utc))
    lease_extensions: list[tuple[str, str, int, int]] = field(default_factory=list)

    def get_document(self, document_id: str) -> dict[str, Any] | None:
        doc = self.documents.get(document_id)
        return dict(doc) if doc is not None else None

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

    def extend_job_lease(
        self, job_id: str, worker_id: str, lease_seconds: int, attempts: int
    ) -> bool:
        for job in self.jobs:
            if (
                job["id"] == job_id
                and job["status"] == "running"
                and job["leased_by"] == worker_id
                and job["attempts"] == attempts
            ):
                job["lease_expires_at"] = (self.now + timedelta(seconds=lease_seconds)).isoformat()
                self.lease_extensions.append((job_id, worker_id, lease_seconds, attempts))
                return True
        return False

    def complete_processing_job(self, job_id: str, worker_id: str, attempts: int) -> bool:
        for job in self.jobs:
            if (
                job["id"] == job_id
                and job["status"] == "running"
                and job["leased_by"] == worker_id
                and job["attempts"] == attempts
            ):
                job["status"] = "succeeded"
                job["leased_by"] = None
                job["lease_expires_at"] = None
                job["last_error"] = None
                return True
        return False

    def fail_processing_job(
        self,
        job_id: str,
        worker_id: str,
        status: str,
        last_error: str,
        attempts: int,
        run_after_iso: str | None = None,
    ) -> bool:
        for job in self.jobs:
            if (
                job["id"] == job_id
                and job["status"] == "running"
                and job["leased_by"] == worker_id
                and job["attempts"] == attempts
            ):
                job["status"] = status
                job["leased_by"] = None
                job["lease_expires_at"] = None
                job["last_error"] = last_error
                if run_after_iso is not None:
                    job["run_after"] = run_after_iso
                return True
        return False

    def update_document(self, document_id: str, fields: dict[str, Any]) -> bool:
        doc = self.documents.setdefault(document_id, {"id": document_id, "status": "queued"})
        if "status" in fields and doc.get("status") not in WORKER_MUTABLE_DOC_STATUSES:
            return False
        doc.update(fields)
        return True

    def save_extraction(self, record: dict[str, Any]) -> str:
        self.extractions.append(dict(record))
        return f"ext-{len(self.extractions)}"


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
    assert job["last_error"] == "extraction_failed: RuntimeError"
    assert "transient network failure" not in str(job["last_error"])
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
    assert repo.lease_extensions[0] == ("job-stale", "live-worker", 120, 2)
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


def test_no_raw_exception_or_outcome_detail_leaked_to_tenants_or_logs(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level("WARNING", logger="exportops.worker.queue")
    repo = FakeQueueRepo(
        documents={
            "doc-exc": {"id": "doc-exc", "status": "queued", "error_message": None},
            "doc-retry": {"id": "doc-retry", "status": "queued", "error_message": None},
            "doc-term": {"id": "doc-term", "status": "queued", "error_message": None},
        }
    )
    repo.enqueue_processing_job("doc-exc", "comp-1", max_attempts=1)
    repo.enqueue_processing_job("doc-retry", "comp-1", max_attempts=1)
    repo.enqueue_processing_job("doc-term", "comp-1", max_attempts=3)
    settings = _make_settings()

    def runner(doc_id: str, _comp: str, _s: Settings, _r: Any) -> ProcessOutcome:
        if doc_id == "doc-exc":
            raise RuntimeError("postgres://admin:supersecret_pw@10.0.0.5/db")
        if doc_id == "doc-retry":
            return ProcessOutcome(
                status="failed",
                error_message="extraction_failed: KeyError('secret_token_xyz')",
            )
        return ProcessOutcome(
            status="failed",
            error_message="unsupported_mime: application/x-internal-secret",
        )

    worker = DocumentQueueWorker(settings=settings, repo=repo, runner=runner, clock=lambda: repo.now)
    assert asyncio.run(worker.process_one()) is True
    assert asyncio.run(worker.process_one()) is True
    assert asyncio.run(worker.process_one()) is True

    # 1) Unhandled exception uses _safe_error_summary(exc) with zero raw message text
    assert repo.jobs[0]["status"] == "dead"
    assert repo.jobs[0]["last_error"] == "extraction_failed: RuntimeError"
    assert repo.documents["doc-exc"]["error_message"] == "extraction_failed: RuntimeError"
    assert "supersecret_pw" not in str(repo.jobs[0]["last_error"])
    assert "supersecret_pw" not in str(repo.documents["doc-exc"]["error_message"])

    # 2) Retryable outcome strips detail after ':'
    assert repo.jobs[1]["status"] == "dead"
    assert repo.jobs[1]["last_error"] == "extraction_failed"
    assert repo.documents["doc-retry"]["error_message"] == "extraction_failed"

    # 3) Terminal outcome strips detail after ':'
    assert repo.jobs[2]["status"] == "failed"
    assert repo.jobs[2]["last_error"] == "unsupported_mime"

    # 4) Logs never contain raw exception / detail strings
    combined_logs = "\n".join(rec.getMessage() for rec in caplog.records)
    assert "supersecret_pw" not in combined_logs
    assert "secret_token_xyz" not in combined_logs
    assert "internal-secret" not in combined_logs


def test_supabase_repo_lease_fencing_and_conditional_doc_updates() -> None:
    class _FakeResp:
        def __init__(self, data: Any) -> None:
            self.data = data

    class _QuerySpy:
        def __init__(self, table: str, return_data: Any) -> None:
            self.table = table
            self.return_data = return_data
            self.payload: dict[str, Any] | None = None
            self.eqs: list[tuple[str, Any]] = []
            self.ins: list[tuple[str, Any]] = []

        def update(self, payload: dict[str, Any]) -> _QuerySpy:
            self.payload = payload
            return self

        def eq(self, col: str, val: Any) -> _QuerySpy:
            self.eqs.append((col, val))
            return self

        def in_(self, col: str, vals: Any) -> _QuerySpy:
            self.ins.append((col, vals))
            return self

        def execute(self) -> _FakeResp:
            return _FakeResp(self.return_data)

    class _ClientSpy:
        def __init__(self) -> None:
            self.queries: list[_QuerySpy] = []
            self.next_data: Any = [{"id": "row-1"}]

        def table(self, name: str) -> _QuerySpy:
            q = _QuerySpy(name, self.next_data)
            self.queries.append(q)
            return q

    repo = SupabaseWorkerRepository.__new__(SupabaseWorkerRepository)
    client = _ClientSpy()
    repo.client = client

    assert repo.extend_job_lease("j1", "w1", 120, attempts=2) is True
    assert client.queries[-1].eqs == [
        ("id", "j1"),
        ("leased_by", "w1"),
        ("status", "running"),
        ("attempts", 2),
    ]

    assert repo.complete_processing_job("j1", "w1", attempts=2) is True
    assert client.queries[-1].eqs == [
        ("id", "j1"),
        ("leased_by", "w1"),
        ("status", "running"),
        ("attempts", 2),
    ]

    client.next_data = []
    assert repo.fail_processing_job("j1", "w1", "dead", "extraction_failed", attempts=2) is False
    assert client.queries[-1].eqs == [
        ("id", "j1"),
        ("leased_by", "w1"),
        ("status", "running"),
        ("attempts", 2),
    ]

    # Document status updates are conditional on ('queued','processing','failed')
    client.next_data = [{"id": "doc-1"}]
    assert repo.update_document("doc-1", {"status": "failed", "error_message": "err"}) is True
    assert client.queries[-1].eqs == [("id", "doc-1")]
    assert client.queries[-1].ins == [("status", ["queued", "processing", "failed"])]

    # Non-status metadata updates do not add a status filter
    assert repo.update_document("doc-1", {"page_count": 3}) is True
    assert client.queries[-1].ins == []


def test_lost_lease_skips_document_updates() -> None:
    repo = FakeQueueRepo(
        documents={"doc-1": {"id": "doc-1", "status": "processing", "error_message": None}}
    )
    repo.enqueue_processing_job("doc-1", "comp-1", max_attempts=1)
    settings = _make_settings(worker_id="worker-1")

    def stolen_lease_runner(doc_id: str, _comp: str, _s: Settings, _r: Any) -> ProcessOutcome:
        # Simulate another worker reclaiming the expired lease mid-flight
        repo.jobs[0]["leased_by"] = "worker-2"
        repo.jobs[0]["attempts"] = 2
        raise RuntimeError("slow failure after lease expired")

    worker = DocumentQueueWorker(
        settings=settings,
        repo=repo,
        runner=stolen_lease_runner,
        clock=lambda: repo.now,
    )
    claimed = repo.claim_processing_job("worker-1", 300)
    assert claimed is not None
    result = asyncio.run(worker.execute_claimed_job(claimed))

    assert result == "lease_lost"
    # Job still owned by worker-2, and document was NOT clobbered to 'failed'
    assert repo.jobs[0]["leased_by"] == "worker-2"
    assert repo.jobs[0]["status"] == "running"
    assert repo.documents["doc-1"]["status"] == "processing"
    assert repo.documents["doc-1"]["error_message"] is None


def test_heartbeat_lease_loss_cancels_runner_and_stops_writes() -> None:
    repo = FakeQueueRepo(
        documents={"doc-1": {"id": "doc-1", "status": "processing", "error_message": None}}
    )
    repo.enqueue_processing_job("doc-1", "comp-1", max_attempts=3)
    settings = _make_settings(worker_id="worker-1")
    claimed = repo.claim_processing_job("worker-1", 300)
    assert claimed is not None

    # Another worker takes over the lease before worker-1's first heartbeat fires
    repo.jobs[0]["leased_by"] = "worker-2"
    repo.jobs[0]["attempts"] = 2

    write_blocked = False
    thread_done = asyncio.Event()

    def slow_writing_runner(doc_id: str, comp_id: str, _s: Settings, fenced_repo: Any) -> ProcessOutcome:
        nonlocal write_blocked
        time.sleep(0.08)
        try:
            fenced_repo.save_extraction({"document_id": doc_id, "company_id": comp_id})
            fenced_repo.update_document(doc_id, {"status": "needs_review"})
        except Exception:
            write_blocked = True
            raise
        return ProcessOutcome(status="needs_review", extraction_id="ext-stale")

    async def _run() -> str:
        worker = DocumentQueueWorker(
            settings=settings,
            repo=repo,
            runner=slow_writing_runner,
            clock=lambda: repo.now,
            heartbeat_interval_seconds=0.015,
        )
        res = await worker.execute_claimed_job(claimed)
        # Wait long enough for background thread to attempt its write and hit the fence
        await asyncio.sleep(0.12)
        thread_done.set()
        return res

    result = asyncio.run(_run())
    assert result == "lease_lost"
    assert write_blocked is True
    assert repo.extractions == []
    assert repo.documents["doc-1"]["status"] == "processing"
    assert repo.jobs[0]["leased_by"] == "worker-2"
    assert repo.jobs[0]["status"] == "running"


def test_confirmed_document_is_noop_before_run_and_before_requeue_or_dead() -> None:
    # 1) Already confirmed before job starts -> runner never runs, job succeeds, doc untouched
    repo1 = FakeQueueRepo(
        documents={"doc-1": {"id": "doc-1", "status": "confirmed", "error_message": None}}
    )
    repo1.enqueue_processing_job("doc-1", "comp-1", max_attempts=3)
    runner_called = False

    def spy_runner(doc_id: str, _c: str, _s: Settings, _r: Any) -> ProcessOutcome:
        nonlocal runner_called
        runner_called = True
        return ProcessOutcome(status="needs_review")

    worker1 = DocumentQueueWorker(
        settings=_make_settings(), repo=repo1, runner=spy_runner, clock=lambda: repo1.now
    )
    assert asyncio.run(worker1.process_one()) is True
    assert runner_called is False
    assert repo1.jobs[0]["status"] == "succeeded"
    assert repo1.documents["doc-1"]["status"] == "confirmed"

    # 2) Confirmed mid-run before retryable requeue -> job succeeds (no-op), doc untouched
    repo2 = FakeQueueRepo(
        documents={"doc-2": {"id": "doc-2", "status": "queued", "error_message": None}}
    )
    repo2.enqueue_processing_job("doc-2", "comp-1", max_attempts=3)

    def confirm_then_fail_runner(doc_id: str, _c: str, _s: Settings, _r: Any) -> ProcessOutcome:
        repo2.documents[doc_id]["status"] = "confirmed"
        raise RuntimeError("transient error after human confirmed")

    worker2 = DocumentQueueWorker(
        settings=_make_settings(),
        repo=repo2,
        runner=confirm_then_fail_runner,
        clock=lambda: repo2.now,
    )
    assert asyncio.run(worker2.process_one()) is True
    assert repo2.jobs[0]["status"] == "succeeded"
    assert repo2.documents["doc-2"]["status"] == "confirmed"
    assert repo2.documents["doc-2"]["error_message"] is None

    # 3) Confirmed mid-run on final attempt (would have dead-lettered) -> job succeeds, doc untouched
    repo3 = FakeQueueRepo(
        documents={"doc-3": {"id": "doc-3", "status": "queued", "error_message": None}}
    )
    repo3.enqueue_processing_job("doc-3", "comp-1", max_attempts=1)

    def confirm_then_dead_runner(doc_id: str, _c: str, _s: Settings, _r: Any) -> ProcessOutcome:
        repo3.documents[doc_id]["status"] = "confirmed"
        return ProcessOutcome(status="failed", error_message="extraction_failed: timeout")

    worker3 = DocumentQueueWorker(
        settings=_make_settings(),
        repo=repo3,
        runner=confirm_then_dead_runner,
        clock=lambda: repo3.now,
    )
    assert asyncio.run(worker3.process_one()) is True
    assert repo3.jobs[0]["status"] == "succeeded"
    assert repo3.documents["doc-3"]["status"] == "confirmed"
    assert repo3.documents["doc-3"]["error_message"] is None


def test_save_extraction_refuses_confirmed_doc_and_confirmed_extraction() -> None:
    class _FakeResp:
        def __init__(self, data: Any) -> None:
            self.data = data

    class _TableSpy:
        def __init__(self, name: str, client: _ClientSpy) -> None:
            self.name = name
            self.client = client
            self.op = ""
            self.payload: dict[str, Any] | None = None

        def select(self, *_args: Any) -> _TableSpy:
            self.op = "select"
            return self

        def update(self, payload: dict[str, Any]) -> _TableSpy:
            self.op = "update"
            self.payload = payload
            return self

        def insert(self, payload: dict[str, Any]) -> _TableSpy:
            self.op = "insert"
            self.payload = payload
            return self

        def eq(self, *_args: Any) -> _TableSpy:
            return self

        def order(self, *_args: Any, **_kwargs: Any) -> _TableSpy:
            return self

        def maybe_single(self) -> _TableSpy:
            return self

        def execute(self) -> _FakeResp:
            if self.name == "documents" and self.op == "select":
                return _FakeResp(self.client.doc)
            if self.name == "extractions" and self.op == "select":
                return _FakeResp(self.client.extractions)
            if self.name == "extractions" and self.op == "update":
                self.client.updates.append(self.payload)
                return _FakeResp([])
            if self.name == "extractions" and self.op == "insert":
                self.client.inserts.append(self.payload)
                return _FakeResp([{"id": "ext-new"}])
            return _FakeResp(None)

    class _ClientSpy:
        def __init__(self, doc: dict[str, Any], extractions: list[dict[str, Any]]) -> None:
            self.doc = doc
            self.extractions = extractions
            self.updates: list[Any] = []
            self.inserts: list[Any] = []

        def table(self, name: str) -> _TableSpy:
            return _TableSpy(name, self)

    # 1) Refuses when document status is 'confirmed'
    repo = SupabaseWorkerRepository.__new__(SupabaseWorkerRepository)
    c1 = _ClientSpy({"id": "doc-1", "status": "confirmed"}, [])
    repo.client = c1
    assert repo.save_extraction({"document_id": "doc-1", "company_id": "comp-1"}) is False
    assert c1.updates == []
    assert c1.inserts == []

    # 2) Refuses when existing current extraction has confirmed_at set (even if doc status != confirmed)
    c2 = _ClientSpy(
        {"id": "doc-2", "status": "processing"},
        [{"version": 1, "is_current": True, "confirmed_at": "2026-12-23T12:00:00Z"}],
    )
    repo.client = c2
    assert repo.save_extraction({"document_id": "doc-2", "company_id": "comp-1"}) is False
    assert c2.updates == []
    assert c2.inserts == []

    # 3) Proceeds normally when doc is 'processing' and existing extraction has confirmed_at=None
    c3 = _ClientSpy(
        {"id": "doc-3", "status": "processing"},
        [{"version": 1, "is_current": True, "confirmed_at": None}],
    )
    repo.client = c3
    saved_id = repo.save_extraction({"document_id": "doc-3", "company_id": "comp-1"})
    assert saved_id == "ext-new"
    assert c3.updates == [{"is_current": False}]
    assert len(c3.inserts) == 1
    assert c3.inserts[0]["version"] == 2
    assert c3.inserts[0]["is_current"] is True


def test_queue_treats_skipped_extraction_as_noop_success() -> None:
    repo = FakeQueueRepo(
        documents={"doc-1": {"id": "doc-1", "status": "processing", "error_message": None}}
    )
    repo.enqueue_processing_job("doc-1", "comp-1", max_attempts=3)

    def skipped_runner(doc_id: str, _c: str, _s: Settings, _r: Any) -> ProcessOutcome:
        return ProcessOutcome(status="skipped")

    worker = DocumentQueueWorker(
        settings=_make_settings(),
        repo=repo,
        runner=skipped_runner,
        clock=lambda: repo.now,
    )
    assert asyncio.run(worker.process_one()) is True
    assert repo.jobs[0]["status"] == "succeeded"
    assert repo.jobs[0]["last_error"] is None
    assert repo.documents["doc-1"]["status"] == "processing"
