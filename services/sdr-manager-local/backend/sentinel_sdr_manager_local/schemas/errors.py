"""The uniform error envelope used by every endpoint (Sentry architecture §7).

All SDR Manager errors use `{"detail": {"code": ..., "message": ..., ...context}}`
so a client has exactly one shape to parse regardless of status code. Routers
raise `fastapi.HTTPException(status_code=..., detail=error_detail(...))`.
"""

from __future__ import annotations


def error_detail(code: str, message: str, **context: object) -> dict[str, object]:
    """Build the uniform `{"code", "message", ...context}` dict for `HTTPException(detail=...)`."""
    return {"code": code, "message": message, **context}
