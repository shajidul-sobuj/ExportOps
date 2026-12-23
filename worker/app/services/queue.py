"""Durable DB-leased document-processing queue worker (M4)."""

from __future__ import annotations

import asyncio
import contextlib
import logging
from datetime import datetime, timedelta, timezone
from typing import Any, Callable

from app.config import Settings
from app.services.pipeline import ProcessOutcome, process_document_job
from app.services.storage import JobQueueRepository, WorkerRepository

logger = logging.getLogger("exportops.worker.queue")

JobRunner = Callable[[str, str, Settings, Any], ProcessOutcome]
Clock = Callable[[], datetime]


def backoff_seconds(attempts: int) -> int:
    """Return exponential retry delay in seconds: 30s * 2^attempts."""
    return 30 * (2 ** max(0, attempts))


def _is_retryable_outcome_error(error_message: str | None) -> bool:
    """Return True when a pipeline 'failed' outcome reflects a transient runtime exception."""
    if not error_message:
        return False
    return error_message.startswith("extraction_failed:")


def _format_exception_error(exc: Exception) -> str:
    msg = str(exc).strip()
    summary = f"{type(exc).__name__}: {msg}" if msg else type(exc).__name__
    return summary[:500]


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
            logger.exception(
                "Unhandled error while executing job_id=%s: %s",
                job.get("id"),
                type(exc).__name__,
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

        # Safeguard when a previously crashed worker's lease expired after its final attempt.
        if attempts > max_attempts:
            last_error = str(job.get("last_error") or "max_attempts_exceeded: worker lease expired")
            await self._mark_dead(job_id, document_id, worker_id, last_error)
            return "dead"

        heartbeat_task = asyncio.create_task(self._heartbeat_loop(job_id, worker_id))
        try:
            outcome = await asyncio.to_thread(
                self._runner,
                document_id,
                company_id,
                self.settings,
                self.repo,
            )
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001
            last_error = _format_exception_error(exc)
            return await self._handle_retryable_failure(
                job_id=job_id,
                document_id=document_id,
                worker_id=worker_id,
                attempts=attempts,
                max_attempts=max_attempts,
                last_error=last_error,
            )
        finally:
            heartbeat_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await heartbeat_task

        if outcome.status in ("needs_review", "confirmed"):
            await asyncio.to_thread(self.repo.complete_processing_job, job_id, worker_id)
            return "succeeded"

        if outcome.status == "failed" and _is_retryable_outcome_error(outcome.error_message):
            return await self._handle_retryable_failure(
                job_id=job_id,
                document_id=document_id,
                worker_id=worker_id,
                attempts=attempts,
                max_attempts=max_attempts,
                last_error=outcome.error_message or "extraction_failed",
            )

        # Terminal non-retryable outcome (e.g. plan_limit, validation error, not_found, rejected).
        terminal_err = outcome.error_message or outcome.status
        await asyncio.to_thread(
            self.repo.fail_processing_job,
            job_id,
            worker_id,
            "failed",
            terminal_err,
            None,
        )
        return "failed"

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
        if attempts >= max_attempts:
            await self._mark_dead(job_id, document_id, worker_id, last_error)
            return "dead"

        delay = backoff_seconds(attempts)
        run_after_iso = (self._clock() + timedelta(seconds=delay)).isoformat()
        await asyncio.to_thread(
            self.repo.fail_processing_job,
            job_id,
            worker_id,
            "queued",
            last_error,
            run_after_iso,
        )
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
        last_error: str,
    ) -> None:
        await asyncio.to_thread(
            self.repo.fail_processing_job,
            job_id,
            worker_id,
            "dead",
            last_error,
            None,
        )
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

    async def _heartbeat_loop(self, job_id: str, worker_id: str) -> None:
        while True:
            await asyncio.sleep(self._heartbeat_interval)
            try:
                await asyncio.to_thread(
                    self.repo.extend_job_lease,
                    job_id,
                    worker_id,
                    self.settings.queue_lease_seconds,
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
