"""Unit tests for plan expiry, paid-tier grace period, and document quota gating."""

from __future__ import annotations

from datetime import datetime, timezone

import pytest

from app.services.usage import (
    DAILY_ABUSE_CAP,
    check_document_quota,
    is_pilot_expired,
    is_plan_expired,
    is_plan_in_grace_period,
)

NOW = datetime(2026, 12, 15, 6, 0, 0, tzinfo=timezone.utc)


def test_pilot_expiry_has_no_grace_period() -> None:
    assert is_plan_expired({"plan": "pilot", "plan_expires_at": "2026-12-15T05:59:59Z"}, now=NOW) is True
    assert is_plan_in_grace_period({"plan": "pilot", "plan_expires_at": "2026-12-15T05:59:59Z"}, now=NOW) is False
    assert is_plan_expired({"plan": "pilot", "plan_expires_at": "2026-12-15T06:00:00Z"}, now=NOW) is False
    assert is_pilot_expired("pilot", "2026-12-01T00:00:00Z", now=NOW) is True
    assert is_pilot_expired("starter", "2026-12-01T00:00:00Z", now=NOW) is False


@pytest.mark.parametrize("plan", ["starter", "growth"])
def test_paid_tiers_get_seven_day_grace_period(plan: str) -> None:
    # 3 days past expiry -> in grace, not hard-expired
    within_grace = {"plan": plan, "plan_expires_at": "2026-12-12T06:00:00Z"}
    assert is_plan_expired(within_grace, now=NOW) is False
    assert is_plan_in_grace_period(within_grace, now=NOW) is True

    # Exactly 7 days past expiry -> still at end of grace
    grace_boundary = {"plan": plan, "plan_expires_at": "2026-12-08T06:00:00Z"}
    assert is_plan_expired(grace_boundary, now=NOW) is False
    assert is_plan_in_grace_period(grace_boundary, now=NOW) is True

    # 7 days + 1 second past expiry -> hard-expired
    past_grace = {"plan": plan, "plan_expires_at": "2026-12-08T05:59:59Z"}
    assert is_plan_expired(past_grace, now=NOW) is True
    assert is_plan_in_grace_period(past_grace, now=NOW) is False


def test_enterprise_null_expiry_never_expires_but_explicit_expiry_does() -> None:
    assert is_plan_expired({"plan": "enterprise", "plan_expires_at": None}, now=NOW) is False
    assert is_plan_in_grace_period({"plan": "enterprise", "plan_expires_at": None}, now=NOW) is False
    assert is_plan_expired({"plan": "enterprise", "plan_expires_at": "2026-12-14T00:00:00Z"}, now=NOW) is True


def test_check_document_quota_enforces_paid_plan_expiry_and_grace() -> None:
    # Expired pilot -> pilot_expired
    assert check_document_quota("pilot", "2026-12-01T00:00:00Z", 0, 0, now=NOW) == (False, "pilot_expired")

    # Starter within 7-day grace -> allowed
    assert check_document_quota("starter", "2026-12-10T00:00:00Z", 10, 1, now=NOW) == (True, None)

    # Starter past 7-day grace -> plan_expired
    assert check_document_quota("starter", "2026-12-01T00:00:00Z", 10, 1, now=NOW) == (False, "plan_expired")

    # Growth past 7-day grace -> plan_expired
    assert check_document_quota("growth", "2026-12-07T00:00:00Z", 10, 1, now=NOW) == (False, "plan_expired")

    # Enterprise null expiry -> allowed even with high monthly usage (below daily cap)
    assert check_document_quota("enterprise", None, 99999, 10, now=NOW) == (True, None)

    # Enterprise explicit past expiry -> plan_expired
    assert check_document_quota("enterprise", "2026-12-14T00:00:00Z", 0, 0, now=NOW) == (False, "plan_expired")

    # Daily abuse cap still applies
    assert check_document_quota("enterprise", None, 10, DAILY_ABUSE_CAP, now=NOW) == (False, "daily_limit")
