from backend.database.init_db import initialize_database
from pathlib import Path
from fastapi.staticfiles import StaticFiles
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.routes import prediction
from backend.routes import capacity
from backend.routes import whatif
from backend.routes import history
from backend.routes import monitoring
from backend.routes import analytics
from backend.routes import weather

app = FastAPI(
    title="Pedalpredtic API",
    description="Smart Mobility Demand Forecasting and Capacity Allocation",
    version="1.0.0"
)
@app.on_event("startup")
def startup_event():
    initialize_database()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routes
app.include_router(prediction.router)
app.include_router(capacity.router)
app.include_router(whatif.router)
app.include_router(history.router)
app.include_router(monitoring.router)
app.include_router(analytics.router)
app.include_router(weather.router)

# Health check
@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "project": "Pedalpredtic"
    }

# Frontend configuration
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"

# Serve frontend files (keep this at the very end)
app.mount(
    "/",
    StaticFiles(directory=FRONTEND_DIR, html=True),
    name="frontend"
)
