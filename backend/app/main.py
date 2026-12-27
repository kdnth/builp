import logging
from collections.abc import Awaitable, Callable

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.routers import (
    admin,
    authors,
    courses,
    generation,
    help,
    progress,
    reports,
    shelf,
)

logger = logging.getLogger(__name__)

settings = get_settings()

app = FastAPI(title="Course Builder API")


@app.middleware("http")
async def answer_crashes(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    """Turn a crash into a response here, inside the CORS middleware. The
    framework's own 500 is made outside it, without CORS headers, so the
    browser hides it and reports a network error instead."""
    try:
        return await call_next(request)
    except Exception:
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse({"detail": "Internal Server Error"}, status_code=500)


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(courses.router)
app.include_router(authors.router)
app.include_router(progress.router)
app.include_router(generation.router)
app.include_router(reports.router)
app.include_router(shelf.router)
app.include_router(help.router)
app.include_router(admin.router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
