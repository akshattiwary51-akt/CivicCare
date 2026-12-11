import logging
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from app.api.routes import router
from app.core.config import settings
from app.core.rate_limit import FixedWindowRateLimitMiddleware

app = FastAPI(title=settings.app_name, version="0.1.0", description="Multi-college CivicCare REST API")
app.add_middleware(CORSMiddleware, allow_origins=settings.origins, allow_credentials=True, allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"], allow_headers=["Authorization", "Content-Type"])
app.add_middleware(FixedWindowRateLimitMiddleware)
app.include_router(router, prefix="/api/v1")

logger = logging.getLogger("civiccare.api")

@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)")
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")
    return response

@app.exception_handler(HTTPException)
async def http_error_handler(request: Request, exc: HTTPException):
    message = exc.detail if isinstance(exc.detail, str) else "Request could not be completed"
    code = {400: "bad_request", 401: "unauthorized", 403: "forbidden", 404: "not_found", 409: "conflict", 413: "payload_too_large", 415: "unsupported_media_type", 422: "validation_error", 429: "rate_limited"}.get(exc.status_code, "request_error")
    return JSONResponse(status_code=exc.status_code, headers=exc.headers, content={"detail": exc.detail, "error": {"code": code, "message": message}})

@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: ValidationError):
    return JSONResponse(status_code=422, content={"detail": "Request validation failed", "error": {"code": "validation_error", "message": "Request validation failed", "fields": exc.errors(include_url=False)}})

@app.exception_handler(Exception)
async def unexpected_error_handler(request: Request, exc: Exception):
    logger.error("Unhandled request error", exc_info=(type(exc), exc, exc.__traceback__))
    return JSONResponse(status_code=500, content={"detail": "Internal server error", "error": {"code": "internal_error", "message": "Internal server error"}})

@app.get("/health", tags=["health"])
def health():
    return {"status": "ok"}

@app.get("/health/ready", tags=["health"])
def readiness():
    from app.database.session import SessionLocal
    with SessionLocal() as db:
        db.execute(text("SELECT 1"))
    return {"status": "ready", "database": "ok"}

