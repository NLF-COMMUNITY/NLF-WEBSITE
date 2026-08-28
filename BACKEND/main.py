# Import all the necessary modules
import logging
import time
import uuid
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from config import settings
from database import init_db
from routers import router

# Logging Setup
logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S"
)
logger = logging.getLogger("nlf.app")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Runs during application startup and shutdown."""
    logger.info("Initializing NLF Community Platform API...")
    logger.info(f"Environment: {settings.ENVIRONMENT} | Debug: {settings.DEBUG}")

    try:
        init_db()
        logger.info("Database initialized successfully.")
    except Exception as e:
        logger.critical(f"Database initialization failed: {e}", exc_info=True)

    yield

    logger.info("Shutting down NLF Community Platform API...")


# FastAPI Application Configuration
app = FastAPI(
    title="NLF Community Platform API",
    description="Production-ready REST API for New Life Fellowship (NLF) Community Management, RSVPs, and Schedules.",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if settings.DEBUG or settings.ENVIRONMENT != "production" else None,
    redoc_url="/redoc" if settings.DEBUG or settings.ENVIRONMENT != "production" else None
)

# Middlewares
# 1. GZip Compression
app.add_middleware(GZipMiddleware, minimum_size=1000)

# 2. CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["X-Process-Time", "X-Request-ID"]
)


# 3. Security Headers & Performance Middleware
@app.middleware("http")
async def security_and_timing_middleware(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    request.state.request_id = request_id
    start_time = time.time()

    try:
        response = await call_next(request)
    except Exception as exc:
        logger.error(
            f"[{request_id}] Unhandled error processing {request.method} {request.url.path}: {exc}",
            exc_info=True
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "status": "error",
                "code": "INTERNAL_SERVER_ERROR",
                "detail": "An unexpected server error occurred. Please quote this Request ID to support.",
                "request_id": request_id,
                "path": request.url.path
            },
            headers={"X-Request-ID": request_id}
        )

    process_time = (time.time() - start_time) * 1000

    # Custom security & diagnostic headers
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Process-Time"] = f"{process_time:.2f}ms"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"

    if settings.ENVIRONMENT == "production":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

    return response


# Global Exception Handlers for Production Tracing
from pymysql.err import OperationalError as PyMySQLOperationalError, IntegrityError as PyMySQLIntegrityError, MySQLError as PyMySQLError


@app.exception_handler(PyMySQLOperationalError)
async def mysql_operational_exception_handler(request: Request, exc: PyMySQLOperationalError):
    req_id = getattr(request.state, "request_id", str(uuid.uuid4()))
    logger.error(f"[{req_id}] MySQL Operational Error on {request.method} {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={
            "status": "error",
            "code": "DATABASE_UNAVAILABLE",
            "detail": "Database service is temporarily unavailable. Please retry shortly.",
            "request_id": req_id,
            "path": request.url.path
        },
        headers={"X-Request-ID": req_id}
    )


@app.exception_handler(PyMySQLIntegrityError)
async def mysql_integrity_exception_handler(request: Request, exc: PyMySQLIntegrityError):
    req_id = getattr(request.state, "request_id", str(uuid.uuid4()))
    err_msg = str(exc).lower()
    logger.warning(f"[{req_id}] Database integrity constraint violated on {request.method} {request.url.path}: {exc}")

    detail = "A record with these details already exists."
    if "email" in err_msg:
        detail = "This email address is already registered."
    elif "contact" in err_msg or "phone" in err_msg:
        detail = "This mobile number is already registered."

    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={
            "status": "error",
            "code": "DUPLICATE_ENTRY",
            "detail": detail,
            "request_id": req_id,
            "path": request.url.path
        },
        headers={"X-Request-ID": req_id}
    )


@app.exception_handler(PyMySQLError)
async def mysql_generic_exception_handler(request: Request, exc: PyMySQLError):
    req_id = getattr(request.state, "request_id", str(uuid.uuid4()))
    logger.error(f"[{req_id}] MySQL Error on {request.method} {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "status": "error",
            "code": "DATABASE_ERROR",
            "detail": "A database operation error occurred.",
            "request_id": req_id,
            "path": request.url.path
        },
        headers={"X-Request-ID": req_id}
    )


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    req_id = getattr(request.state, "request_id", str(uuid.uuid4()))
    if exc.status_code >= 500:
        logger.error(f"[{req_id}] HTTP {exc.status_code} on {request.method} {request.url.path}: {exc.detail}")
    elif exc.status_code == 401 or exc.status_code == 403:
        logger.warning(f"[{req_id}] Auth {exc.status_code} on {request.method} {request.url.path}: {exc.detail}")

    return JSONResponse(
        status_code=exc.status_code,
        content={
            "status": "error",
            "code": f"HTTP_{exc.status_code}",
            "detail": exc.detail,
            "request_id": req_id,
            "path": request.url.path
        },
        headers={"X-Request-ID": req_id}
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    req_id = getattr(request.state, "request_id", str(uuid.uuid4()))
    errors = []
    for err in exc.errors():
        field = " -> ".join(str(loc) for loc in err.get("loc", []))
        errors.append(f"{field}: {err.get('msg')}")

    logger.warning(f"[{req_id}] Validation failure on {request.method} {request.url.path}: {errors}")

    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "status": "error",
            "code": "VALIDATION_ERROR",
            "detail": "; ".join(errors) if errors else "Invalid request data.",
            "errors": exc.errors(),
            "request_id": req_id,
            "path": request.url.path
        },
        headers={"X-Request-ID": req_id}
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    req_id = getattr(request.state, "request_id", str(uuid.uuid4()))
    logger.error(f"[{req_id}] Unhandled server exception on {request.method} {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "status": "error",
            "code": "INTERNAL_SERVER_ERROR",
            "detail": "An internal server error occurred. Please quote this Request ID to support.",
            "request_id": req_id,
            "path": request.url.path
        },
        headers={"X-Request-ID": req_id}
    )


# Routers
app.include_router(router, prefix="/api")


@app.get("/")
def read_root():
    return {
        "app": "NLF Community API",
        "version": "1.0.0",
        "status": "running",
        "health_check": "/api/health"
    }


# Server Runner
if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        access_log=True
    )

