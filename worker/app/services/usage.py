"""Plan document limits and daily abuse cap enforcement (Sections 11 & 15.3)."""

from __future__ import annotations

from collections.abc import Mapping
from datetime import date, datetime, timedelta, timezone
from typing import Any

PLAN_DOC_LIMITS: dict[str, int | None] = {
    "pilot": 100,
    "starter": 500,
    "growth": 2500,
    "enterprise": None,
}

DAILY_ABUSE_CAP = 200
PAID_GRACE_PERIOD_DAYS = 7
GRACE_PLANS: frozenset[str] = frozenset({"starter", "growth"})


def first_day_of_month(ref: date | None = None) -> str:
    d = ref or date.today()
    return d.replace(day=1).isoformat()


def _parse_utc(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _normalize_now(now: datetime | None) -> datetime:
    ref = now or datetime.now(timezone.utc)
    if ref.tzinfo is None:
        return ref.replace(tzinfo=timezone.utc)
    return ref


def is_plan_expired(company: Mapping[str, Any], now: datetime | None = None) -> bool:
    """Return True when the company's plan is past expiry (with 7-day grace for starter/growth)."""
    plan_expires_at = company.get("plan_expires_at")
    exp = _parse_utc(str(plan_expires_at)) if plan_expires_at is not None else None
    if exp is None:
        return False

    plan = str(company.get("plan") or "pilot")
    ref_now = _normalize_now(now)
    grace = timedelta(days=PAID_GRACE_PERIOD_DAYS) if plan in GRACE_PLANS else timedelta(0)
    return (exp + grace) < ref_now


def is_plan_in_grace_period(company: Mapping[str, Any], now: datetime | None = None) -> bool:
    """Return True when a paid tier (starter/growth) is past plan_expires_at but within its 7-day grace."""
    plan = str(company.get("plan") or "pilot")
    if plan not in GRACE_PLANS:
        return False
    plan_expires_at = company.get("plan_expires_at")
    exp = _parse_utc(str(plan_expires_at)) if plan_expires_at is not None else None
    if exp is None:
        return False
    ref_now = _normalize_now(now)
    return exp < ref_now <= (exp + timedelta(days=PAID_GRACE_PERIOD_DAYS))


def is_pilot_expired(
    plan: str,
    plan_expires_at: str | None,
    now: datetime | None = None,
) -> bool:
    """Thin wrapper for callers checking pilot expiry specifically."""
    return plan == "pilot" and is_plan_expired(
        {"plan": plan, "plan_expires_at": plan_expires_at}, now=now
    )


def check_document_quota(
    plan: str,
    plan_expires_at: str | None,
    docs_processed_this_month: int,
    docs_processed_today: int,
    now: datetime | None = None,
) -> tuple[bool, str | None]:
    """Return (allowed, error_code) for processing one more document."""
    ref_now = _normalize_now(now)

    if is_plan_expired({"plan": plan, "plan_expires_at": plan_expires_at}, now=ref_now):
        return False, "pilot_expired" if plan == "pilot" else "plan_expired"

    if docs_processed_today >= DAILY_ABUSE_CAP:
        return False, "daily_limit"

    monthly_limit = PLAN_DOC_LIMITS.get(plan, PLAN_DOC_LIMITS["pilot"])
    if monthly_limit is not None and docs_processed_this_month >= monthly_limit:
        return False, "plan_limit"

    return True, None
