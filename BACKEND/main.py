# main.py
import time
import logging
import uvicorn
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from starlette.exceptions import HTTPException as StarletteHTTPException

from config import settings
from database import init_db
from routers import router

# ============================================================
# Structured Logging Setup
# ============================================================

logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S"
)
logger = logging.getLogger("nlf.app")


# ============================================================
# Application Lifespan
# ============================================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Runs during application startup and shutdown.
    """
    logger.info("Initializing NLF Community Platform API...")
    logger.info(f"Environment: {settings.ENVIRONMENT} | Debug: {settings.DEBUG}")

    try:
        init_db()
        logger.info("Database and indexes initialized successfully.")
    except Exception as e:
        # Never let a DB init hiccup crash the whole ASGI app/lambda on startup -
        # that takes down every route (even ones that don't touch the DB) until
        # the next deploy. Individual requests that need the DB already get a
        # clean 500 via the generic exception handler below.
        logger.critical(f"Database initialization failed: {e}", exc_info=True)

    yield

    logger.info("Shutting down NLF Community Platform API...")


# ============================================================
# FastAPI Application
# ============================================================

app = FastAPI(
    title="NLF Community Platform API",
    description="Production-ready REST API for New Life Fellowship (NLF) Community Management, RSVPs, and Schedules.",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if settings.DEBUG or settings.ENVIRONMENT != "production" else None,
    redoc_url="/redoc" if settings.DEBUG or settings.ENVIRONMENT != "production" else None
)


# ============================================================
# Middlewares
# ============================================================

# 1. GZip Compression
app.add_middleware(GZipMiddleware, minimum_size=1000)

# 2. CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["X-Process-Time"]
)

# 3. Security Headers & Performance Middleware
@app.middleware("http")
async def security_and_timing_middleware(request: Request, call_next):
    start_time = time.time()
    response = await call_next(request)
    process_time = (time.time() - start_time) * 1000
    
    # Custom headers
    response.headers["X-Process-Time"] = f"{process_time:.2f}ms"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    
    if settings.ENVIRONMENT == "production":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        
    return response


# ============================================================
# Global Exception Handlers
# ============================================================

@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "status": "error",
            "detail": exc.detail,
            "path": request.url.path
        }
    )

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = []
    for err in exc.errors():
        field = " -> ".join(str(loc) for loc in err.get("loc", []))
        errors.append(f"{field}: {err.get('msg')}")
    
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "status": "error",
            "detail": "; ".join(errors) if errors else "Invalid request data.",
            "errors": exc.errors(),
            "path": request.url.path
        }
    )

@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled server error on {request.method} {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "status": "error",
            "detail": "An internal server error occurred. Please try again later.",
            "path": request.url.path
        }
    )


# ============================================================
# Routers
# ============================================================

app.include_router(router, prefix="/api")


# ============================================================
# Root Endpoints
# ============================================================

@app.get("/")
def read_root():
    return {
        "app": "NLF Community API",
        "version": "1.0.0",
        "status": "running",
        "health_check": "/api/health"
    }


# ============================================================
# Server Runner
# ============================================================

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        access_log=True
    )
