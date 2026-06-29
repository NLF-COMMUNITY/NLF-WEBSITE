# Import Necessary Libraries
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from config import settings
from database import init_db
from routers import router


# Initialize FastAPI application
app = FastAPI(title="NLF Community Registration API", version="0.1.0")

# Enable CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL, "http://localhost:5173", "http://127.0.0.1:5173"],  
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(router, prefix="/api")

@app.get("/")
def read_root():
    return {"message": "Welcome to the NLF Community Registration API"}

@app.on_event("startup")
def on_startup():
    # Initialize Database and Tables
    init_db()
