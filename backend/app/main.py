from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import authors, courses, generation, help, progress, reports, shelf

settings = get_settings()

app = FastAPI(title="Course Builder API")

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


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
