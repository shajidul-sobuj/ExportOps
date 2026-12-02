"""Plan document limits and daily abuse cap enforcement (Sections 11 & 15.3)."""

from __future__ import annotations

from datetime import date, datetime, timezone

PLAN_DOC_LIMITS: dict[str, int | None] = {
    "pilot": 100,
    "starter": 500,
    "growth": 2500,
    "enterprise": None,
}

DAILY_ABUSE_CAP = 200


def first_day_of_month(ref: date | None = None) -> str:
    d = ref or date.today()
    return d.replace(day=1).isoformat()


def check_document_quota(
    plan: str,
    plan_expires_at: str | None,
    docs_processed_this_month: int,
    docs_processed_today: int,
    now: datetime | None = None,
) -> tuple[bool, str | None]:
    """Return (allowed, error_code) for processing one more document."""
    ref_now = now or datetime.now(timezone.utc)

    if plan == "pilot" and plan_expires_at:
        try:
            exp = datetime.fromisoformat(plan_expires_at.replace("Z", "+00:00"))
            if exp.tzinfo is None:
                exp = exp.replace(tzinfo=timezone.utc)
            if exp < ref_now:
                return False, "pilot_expired"
        except ValueError:
            pass

    if docs_processed_today >= DAILY_ABUSE_CAP:
        return False, "daily_limit"

    monthly_limit = PLAN_DOC_LIMITS.get(plan, PLAN_DOC_LIMITS["pilot"])
    if monthly_limit is not None and docs_processed_this_month >= monthly_limit:
        return False, "plan_limit"

    return True, None
