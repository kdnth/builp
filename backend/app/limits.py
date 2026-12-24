"""Limits for things people can do without an account.

Counts are kept in memory: the API runs as one process, and a restart only
resets them.
"""

import time
from collections import defaultdict, deque

from fastapi import Request

from app.auth import AuthenticatedUser


def sender_key(request: Request, user: AuthenticatedUser | None) -> str:
    if user is not None:
        return f"user:{user.id}"
    # Railway's proxy sets X-Real-IP.
    address = request.headers.get("x-real-ip") or (
        request.client.host if request.client else "unknown"
    )
    return f"ip:{address}"


class RollingLimit:
    """At most `limit` uses per key in any `window_seconds`."""

    def __init__(self, limit: int, window_seconds: float):
        self.limit = limit
        self.window_seconds = window_seconds
        self._used_at: defaultdict[str, deque[float]] = defaultdict(deque)

    def _forget_old(self) -> None:
        cutoff = time.monotonic() - self.window_seconds
        for key, used in list(self._used_at.items()):
            while used and used[0] < cutoff:
                used.popleft()
            if not used:
                self._used_at.pop(key, None)

    def reached(self, key: str) -> bool:
        self._forget_old()
        return len(self._used_at.get(key, ())) >= self.limit

    def record(self, key: str) -> None:
        self._used_at[key].append(time.monotonic())

    def clear(self) -> None:
        self._used_at.clear()
