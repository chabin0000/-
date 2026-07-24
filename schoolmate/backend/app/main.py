import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.assignments import router as assignments_router
from app.api.classmap_transfers import router as classmap_transfers_router
from app.api.documents import router as documents_router
from app.api.events import router as events_router
from app.api.uploads import router as uploads_router
from app.core.config import BACKEND_DIR, ENV_FILE_PATH, get_settings, reload_settings
from app.db.session import Base, engine
from app.models import Assignment, Document, Event  # noqa: F401 - register models with SQLAlchemy
from app.services.errors import ServiceError

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)
# Provider request URLs must never appear in application logs.
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)
settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    global settings
    settings = reload_settings()
    logger.info("Backend directory: %s", BACKEND_DIR)
    logger.info("Env file path: %s", ENV_FILE_PATH)
    logger.info("Env file exists: %s", ENV_FILE_PATH.is_file())
    logger.info("AI provider: %s", settings.ai_provider)
    logger.info("Mock enabled: %s", settings.enable_mock_ai)
    logger.info("Gemini key loaded: %s", bool(settings.gemini_api_key))
    logger.info("Gemini key length: %s", len(settings.gemini_api_key or ""))
    logger.info("Gemini model: %s", settings.gemini_model)
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title=settings.app_name, version="0.2.1", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(documents_router, prefix="/api")
app.include_router(events_router, prefix="/api")
app.include_router(assignments_router, prefix="/api")
app.include_router(uploads_router, prefix="/api")
app.include_router(classmap_transfers_router, prefix="/api")


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": settings.app_name,
        "ai_provider": settings.ai_provider,
        "ocr_provider": settings.ocr_provider,
        "enable_mock_ai": settings.enable_mock_ai,
        "analysis_provider": "mock" if settings.enable_mock_ai else settings.ai_provider,
    }


@app.exception_handler(ServiceError)
async def service_error(request: Request, exc: ServiceError):
    # Tracebacks remain in the server terminal; clients receive only safe details.
    logger.exception("API service error code=%s path=%s", exc.code, request.url.path, exc_info=exc)
    return JSONResponse(
        content={"error": {"code": exc.code, "message": exc.message}},
        status_code=exc.status_code,
    )


@app.exception_handler(Exception)
async def unexpected_error(request: Request, exc: Exception):
    logger.exception("Unhandled API error at %s", request.url.path, exc_info=exc)
    return JSONResponse(
        content={"error": {"code": "INTERNAL_ERROR", "message": "서버에서 문제가 발생했습니다. 잠시 후 다시 시도해 주세요."}},
        status_code=500,
    )
