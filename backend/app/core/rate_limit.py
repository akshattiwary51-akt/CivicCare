from collections import defaultdict
from threading import Lock
from time import monotonic
from starlette.responses import JSONResponse


class FixedWindowRateLimitMiddleware:
    """Small single-process limiter for sensitive routes; place a shared edge limit in front in multi-instance deployments."""
    def __init__(self, app, limits: dict[str, tuple[int, int]] | None = None):
        self.app = app
        self.limits = limits or {
            "/api/v1/auth/login": (30, 60),
            "/api/v1/auth/register-student": (5, 60),
            "/api/v1/auth/register-college": (5, 60),
            "/api/v1/uploads": (30, 60),
        }
        self.windows: dict[tuple[str, str], tuple[int, float]] = {}
        self.lock = Lock()

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        path = scope.get("path", "")
        limit = self.limits.get(path)
        if limit is None and path.startswith("/api/v1/certificates/verify/"):
            limit = (20, 60)
        if limit:
            max_requests, window_seconds = limit
            now = monotonic()
            client = scope.get("client")
            address = client[0] if client else "unknown"
            key = (address, path)
            with self.lock:
                count, start = self.windows.get(key, (0, now))
                if now - start >= window_seconds:
                    count, start = 0, now
                count += 1
                self.windows[key] = (count, start)
                blocked = count > max_requests
                retry_after = max(1, int(window_seconds - (now - start)))
                if len(self.windows) > 10000:
                    self.windows = {k: v for k, v in self.windows.items() if now - v[1] < window_seconds}
            if blocked:
                response = JSONResponse(status_code=429, content={"detail": "Too many requests. Try again shortly.", "error": {"code": "rate_limited", "message": "Too many requests. Try again shortly."}}, headers={"Retry-After": str(retry_after)})
                await response(scope, receive, send)
                return
        await self.app(scope, receive, send)
