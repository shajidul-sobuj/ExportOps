"""Durable DB-leased document-processing queue worker (M4)."""

from __future__ import annotations

import asyncio
import contextlib
import logging
import threading
from datetime import datetime, timedelta, timezone
from typing import Any, Callable

from app.config import Settings
from app.services.pipeline import ProcessOutcome, _safe_error_summary, process_document_job
from app.services.storage import JobQueueRepository, LeaseLostError, WorkerRepository

logger = logging.getLogger("exportops.worker.queue")

JobRunner = Callable[[str, str, Settings, Any], ProcessOutcome]
Clock = Callable[[], datetime]

POST_REVIEW_DOC_STATUSES = frozenset({"confirmed"})


def backoff_seconds(attempts: int) -> int:
    """Return exponential retry delay in seconds: 30s * 2^attempts."""
    return 30 * (2 ** max(0, attempts))


def _is_retryable_outcome_error(error_message: str | None) -> bool:
    """Return True when a pipeline 'failed' outcome reflects a transient runtime exception."""
    if not error_message:
        return False
    return error_message == "extraction_failed" or error_message.startswith("extraction_failed:")


def _sanitize_error_code(error_message: str | None, fallback: str = "extraction_failed") -> str:
    """Strip any detail after ':' from an error code so raw text never reaches tenants."""
    if not error_message:
        return fallback
    code = error_message.split(":", 1)[0].strip()
    return code[:200] if code else fallback


class _LeaseFencedRepo:
    """Repo proxy that blocks writes as soon as the job's lease is known to be lost."""

    _WRITE_METHODS = frozenset(
        {
            "update_document",
            "upload_page_image",
            "save_extraction",
            "increment_docs_processed",
            "write_audit_log",
            "emit_alert",
        }
    )

    def __init__(self, repo: Any, lease_lost: threading.Event) -> None:
        self._repo = repo
        self._lease_lost = lease_lost

    def __getattr__(self, name: str) -> Any:
        attr = getattr(self._repo, name)
        if name in self._WRITE_METHODS and callable(attr):
            def _guarded(*args: Any, **kwargs: Any) -> Any:
                if self._lease_lost.is_set():
                    raise LeaseLostError("Processing job lease lost")
                return attr(*args, **kwargs)

            return _guarded
        return attr


class DocumentQueueWorker:
    """Async polling loop that claims DB-leased jobs, heartbeats leases, and retries with backoff."""

    def __init__(
        self,
        settings: Settings,
        repo: JobQueueRepository | WorkerRepository,
        runner: JobRunner = process_document_job,
        clock: Clock | None = None,
        heartbeat_interval_seconds: float | None = None,
    ) -> None:
        self.settings = settings
        self.repo: Any = repo
        self._runner = runner
        self._clock: Clock = clock or (lambda: datetime.now(timezone.utc))
        self._heartbeat_interval = (
            heartbeat_interval_seconds
            if heartbeat_interval_seconds is not None
            else max(1.0, settings.queue_lease_seconds / 3.0)
        )
        self._wake_event = asyncio.Event()
        self._stop_event = asyncio.Event()
        self._in_flight: set[asyncio.Task[None]] = set()
        self._loop_task: asyncio.Task[None] | None = None

    def kick(self) -> None:
        """Wake the polling loop immediately after a new job is enqueued."""
        self._wake_event.set()

    def start(self) -> None:
        if self._loop_task is not None and not self._loop_task.done():
            return
        self._stop_event.clear()
        self._loop_task = asyncio.create_task(self._poll_loop(), name="document-queue-poller")

    async def stop(self) -> None:
        self._stop_event.set()
        self._wake_event.set()
        if self._loop_task is not None:
            with contextlib.suppress(asyncio.CancelledError):
                await self._loop_task
            self._loop_task = None
        if self._in_flight:
            tasks = list(self._in_flight)
            for task in tasks:
                task.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)
            self._in_flight.clear()

    async def _poll_loop(self) -> None:
        logger.info(
            "Queue poller started worker_id=%s poll=%.2fs lease=%ds concurrency=%d",
            self.settings.worker_id,
            self.settings.queue_poll_seconds,
            self.settings.queue_lease_seconds,
            self.settings.queue_concurrency,
        )
        try:
            while not self._stop_event.is_set():
                self._wake_event.clear()
                while (
                    not self._stop_event.is_set()
                    and len(self._in_flight) < self.settings.queue_concurrency
                ):
                    try:
                        job = await asyncio.to_thread(
                            self.repo.claim_processing_job,
                            self.settings.worker_id,
                            self.settings.queue_lease_seconds,
                        )
                    except Exception as exc:  # noqa: BLE001
                        logger.warning(
                            "Queue claim failed worker_id=%s error=%s",
                            self.settings.worker_id,
                            type(exc).__name__,
                        )
                        break

                    if not job:
                        break

                    task = asyncio.create_task(self._run_claimed_job_safe(job))
                    self._in_flight.add(task)
                    task.add_done_callback(self._on_job_done)

                if self._stop_event.is_set():
                    break

                try:
                    await asyncio.wait_for(
                        self._wake_event.wait(),
                        timeout=self.settings.queue_poll_seconds,
                    )
                except asyncio.TimeoutError:
                    pass
        except asyncio.CancelledError:
            raise
        finally:
            logger.info("Queue poller stopped worker_id=%s", self.settings.worker_id)

    def _on_job_done(self, task: asyncio.Task[None]) -> None:
        self._in_flight.discard(task)
        self._wake_event.set()

    async def _run_claimed_job_safe(self, job: dict[str, Any]) -> None:
        try:
            await self.execute_claimed_job(job)
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001
            logger.error(
                "Unhandled error while executing job_id=%s error=%s",
                job.get("id"),
                _safe_error_summary(exc),
            )

    async def process_one(self) -> bool:
        """Claim and execute a single job if available. Returns True if a job was processed."""
        job = await asyncio.to_thread(
            self.repo.claim_processing_job,
            self.settings.worker_id,
            self.settings.queue_lease_seconds,
        )
        if not job:
            return False
        await self.execute_claimed_job(job)
        return True

    async def execute_claimed_job(self, job: dict[str, Any]) -> str:
        """Execute a claimed job with lease heartbeats and retry/dead-letter transitions."""
        job_id = str(job["id"])
        document_id = str(job["document_id"])
        company_id = str(job["company_id"])
        attempts = int(job.get("attempts") or 1)
        max_attempts = int(job.get("max_attempts") or 3)
        worker_id = self.settings.worker_id

        # Never clobber already-confirmed human work.
        if await self._is_post_review_document(document_id):
            return await self._complete_noop(job_id, document_id, worker_id, attempts)

        # Safeguard when a previously crashed worker's lease expired after its final attempt.
        if attempts > max_attempts:
            last_error = _sanitize_error_code(
                str(job["last_error"]) if job.get("last_error") else None,
                fallback="max_attempts_exceeded",
            )
            return await self._mark_dead(job_id, document_id, worker_id, attempts, last_error)

        lease_lost = threading.Event()
        fenced_repo = _LeaseFencedRepo(self.repo, lease_lost)
        runner_task: asyncio.Task[ProcessOutcome] = asyncio.create_task(
            asyncio.to_thread(
                self._runner,
                document_id,
                company_id,
                self.settings,
                fenced_repo,
            )
        )
        heartbeat_task = asyncio.create_task(
            self._heartbeat_loop(job_id, worker_id, attempts, lease_lost)
        )
        try:
            done, _pending = await asyncio.wait(
                {runner_task, heartbeat_task},
                return_when=asyncio.FIRST_COMPLETED,
            )

            if heartbeat_task in done and not runner_task.done():
                lease_lost.set()
                runner_task.cancel()
                with contextlib.suppress(asyncio.CancelledError, LeaseLostError, Exception):
                    await runner_task
                logger.warning(
                    "Aborted job_id=%s document_id=%s attempt=%d after lease loss",
                    job_id,
                    document_id,
                    attempts,
                )
                return "lease_lost"

            heartbeat_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await heartbeat_task

            if lease_lost.is_set():
                with contextlib.suppress(asyncio.CancelledError, LeaseLostError, Exception):
                    await runner_task
                return "lease_lost"

            outcome = await runner_task
        except asyncio.CancelledError:
            lease_lost.set()
            runner_task.cancel()
            heartbeat_task.cancel()
            with contextlib.suppress(asyncio.CancelledError, LeaseLostError, Exception):
                await runner_task
            with contextlib.suppress(asyncio.CancelledError):
                await heartbeat_task
            raise
        except LeaseLostError:
            return "lease_lost"
        except Exception as exc:  # noqa: BLE001
            if lease_lost.is_set():
                return "lease_lost"
            last_error = _safe_error_summary(exc)
            return await self._handle_retryable_failure(
                job_id=job_id,
                document_id=document_id,
                worker_id=worker_id,
                attempts=attempts,
                max_attempts=max_attempts,
                last_error=last_error,
            )
        finally:
            if not heartbeat_task.done():
                heartbeat_task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await heartbeat_task

        if outcome.status == "skipped":
            return await self._complete_noop(job_id, document_id, worker_id, attempts)

        if outcome.status in ("needs_review", "confirmed"):
            updated = await asyncio.to_thread(
                self.repo.complete_processing_job, job_id, worker_id, attempts
            )
            if not updated:
                logger.warning(
                    "Lost lease before completing job_id=%s document_id=%s attempt=%d",
                    job_id,
                    document_id,
                    attempts,
                )
                return "lease_lost"
            return "succeeded"

        if outcome.status == "failed" and _is_retryable_outcome_error(outcome.error_message):
            return await self._handle_retryable_failure(
                job_id=job_id,
                document_id=document_id,
                worker_id=worker_id,
                attempts=attempts,
                max_attempts=max_attempts,
                last_error=_sanitize_error_code(
                    outcome.error_message, fallback="extraction_failed"
                ),
            )

        if await self._is_post_review_document(document_id):
            return await self._complete_noop(job_id, document_id, worker_id, attempts)

        # Terminal non-retryable outcome (e.g. plan_limit, validation error, not_found, rejected).
        terminal_err = _sanitize_error_code(outcome.error_message, fallback=outcome.status)
        updated = await asyncio.to_thread(
            self.repo.fail_processing_job,
            job_id,
            worker_id,
            "failed",
            terminal_err,
            attempts,
            None,
        )
        if not updated:
            logger.warning(
                "Lost lease before failing job_id=%s document_id=%s attempt=%d",
                job_id,
                document_id,
                attempts,
            )
            return "lease_lost"
        return "failed"

    async def _is_post_review_document(self, document_id: str) -> bool:
        get_doc = getattr(self.repo, "get_document", None)
        if not callable(get_doc):
            return False
        doc = await asyncio.to_thread(get_doc, document_id)
        return bool(doc and doc.get("status") in POST_REVIEW_DOC_STATUSES)

    async def _complete_noop(
        self,
        job_id: str,
        document_id: str,
        worker_id: str,
        attempts: int,
    ) -> str:
        updated = await asyncio.to_thread(
            self.repo.complete_processing_job, job_id, worker_id, attempts
        )
        if not updated:
            logger.warning(
                "Lost lease before no-op completing job_id=%s document_id=%s attempt=%d",
                job_id,
                document_id,
                attempts,
            )
            return "lease_lost"
        logger.info(
            "Skipping job_id=%s document_id=%s already in post-review state",
            job_id,
            document_id,
        )
        return "succeeded"

    async def _handle_retryable_failure(
        self,
        *,
        job_id: str,
        document_id: str,
        worker_id: str,
        attempts: int,
        max_attempts: int,
        last_error: str,
    ) -> str:
        if await self._is_post_review_document(document_id):
            return await self._complete_noop(job_id, document_id, worker_id, attempts)

        if attempts >= max_attempts:
            return await self._mark_dead(job_id, document_id, worker_id, attempts, last_error)

        delay = backoff_seconds(attempts)
        run_after_iso = (self._clock() + timedelta(seconds=delay)).isoformat()
        updated = await asyncio.to_thread(
            self.repo.fail_processing_job,
            job_id,
            worker_id,
            "queued",
            last_error,
            attempts,
            run_after_iso,
        )
        if not updated:
            logger.warning(
                "Lost lease before re-queuing job_id=%s document_id=%s attempt=%d",
                job_id,
                document_id,
                attempts,
            )
            return "lease_lost"

        await asyncio.to_thread(
            self.repo.update_document,
            document_id,
            {"status": "queued", "error_message": None},
        )
        logger.warning(
            "Re-queued job_id=%s document_id=%s attempt=%d/%d run_after=%s error=%s",
            job_id,
            document_id,
            attempts,
            max_attempts,
            run_after_iso,
            last_error,
        )
        return "queued"

    async def _mark_dead(
        self,
        job_id: str,
        document_id: str,
        worker_id: str,
        attempts: int,
        last_error: str,
    ) -> str:
        if await self._is_post_review_document(document_id):
            return await self._complete_noop(job_id, document_id, worker_id, attempts)

        updated = await asyncio.to_thread(
            self.repo.fail_processing_job,
            job_id,
            worker_id,
            "dead",
            last_error,
            attempts,
            None,
        )
        if not updated:
            logger.warning(
                "Lost lease before dead-lettering job_id=%s document_id=%s attempt=%d",
                job_id,
                document_id,
                attempts,
            )
            return "lease_lost"

        await asyncio.to_thread(
            self.repo.update_document,
            document_id,
            {"status": "failed", "error_message": last_error},
        )
        logger.error(
            "Dead-lettered job_id=%s document_id=%s error=%s",
            job_id,
            document_id,
            last_error,
        )
        return "dead"

    async def _heartbeat_loop(
        self,
        job_id: str,
        worker_id: str,
        attempts: int,
        lease_lost: threading.Event,
    ) -> None:
        while True:
            await asyncio.sleep(self._heartbeat_interval)
            try:
                extended = await asyncio.to_thread(
                    self.repo.extend_job_lease,
                    job_id,
                    worker_id,
                    self.settings.queue_lease_seconds,
                    attempts,
                )
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # noqa: BLE001
                logger.warning(
                    "Lease heartbeat failed job_id=%s worker_id=%s error=%s",
                    job_id,
                    worker_id,
                    type(exc).__name__,
                )
                continue
            if not extended:
                lease_lost.set()
                logger.warning(
                    "Lease lost during heartbeat job_id=%s worker_id=%s attempt=%d",
                    job_id,
                    worker_id,
                    attempts,
                )
                return
