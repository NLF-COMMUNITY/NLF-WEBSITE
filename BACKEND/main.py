# main.py

import uvicorn
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import settings
from database import init_db
from routers import router


# ============================================================
# Application Lifespan
# ============================================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Runs during application startup and shutdown.
    """

    # -------------------------
    # Startup
    # -------------------------
    print("Starting NLF Community API...")

    try:
        init_db()
        print("Database initialized successfully.")
    except Exception as e:
        print(f"Database initialization failed: {e}")
        raise

    yield

    # -------------------------
    # Shutdown
    # -------------------------
    print("Shutting down NLF Community API...")


# ============================================================
# FastAPI Application
# ============================================================

app = FastAPI(
    title="NLF Community Registration API",
    version="0.1.0",
    lifespan=lifespan
)


# ============================================================
# CORS Configuration
# ============================================================

app.add_middleware(
    CORSMiddleware,

    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://nlf-chennai.vercel.app",
        "https://nlf-website-frontend.vercel.app"
    ],

    allow_credentials=True,

    allow_methods=["*"],

    allow_headers=["*"],
)


# ============================================================
# API Routers
# ============================================================

app.include_router(
    router,
    prefix="/api"
)


# ============================================================
# Root Endpoint
# ============================================================

@app.get("/")
def read_root():
    return {
        "message": "Welcome to the NLF Community Registration API"
    }


# ============================================================
# Run Application
# ============================================================

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=int(settings.PORT),
        reload=True
    )
