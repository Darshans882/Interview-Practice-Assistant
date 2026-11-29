"""FastAPI entrypoint for the Interview Practice Assistant backend."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.database import init_db
from app.routers import analytics, auth, interviews
from app.services.llm_service import LLMServiceError


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(LLMServiceError)
    async def llm_exception_handler(_request: Request, exc: LLMServiceError):
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.message},
        )

    @app.get("/api/health")
    def health_check():
        current = get_settings()
        return {
            "status": "ok",
            "llm_configured": bool(current.llm_api_key),
            "llm_model": current.llm_model,
            "llm_base_url": current.llm_base_url,
        }

    app.include_router(auth.router)
    app.include_router(interviews.router)
    app.include_router(analytics.router)
    return app


app = create_app()
