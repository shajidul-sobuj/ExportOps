"""Shared FastAPI dependencies (worker secret verification)."""

from __future__ import annotations

import hmac
from typing import Annotated

from fastapi import Depends, Header, HTTPException, status

from app.config import Settings, load_settings


def get_settings() -> Settings:
    return load_settings()


def verify_worker_secret(
    x_worker_secret: Annotated[str | None, Header(alias="X-Worker-Secret")] = None,
    settings: Settings = Depends(get_settings),
) -> None:
    """Validate X-Worker-Secret using constant-time comparison."""
    expected = settings.worker_secret
    if not expected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Worker secret is not configured",
        )
    if not x_worker_secret or not hmac.compare_digest(x_worker_secret, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid worker secret",
        )
