import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.router import build_api_router
from app.exception_handlers import register_exception_handlers

app = FastAPI(
    title="Quantum Wealth Financial Super-App API",
    description="Fiduciary Private Ledger & AI Diagnostic Service Engine",
    version="1.0.0",
)

register_exception_handlers(app)

frontend_url = os.getenv("FRONTEND_URL", "http://localhost:3000")
allowed_origins = [
    frontend_url,
    "http://localhost",
    "capacitor://localhost",
    "http://localhost:4200",
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex="https?://.*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup_event():
    import app.models  # noqa: F401 — register all models with SQLAlchemy metadata

    from app.database import engine

    async with engine.connect() as conn:
        await conn.execute(text("SELECT 1"))


api_router = build_api_router()
app.include_router(api_router, prefix="/api/v1")
app.include_router(api_router, prefix="/api")


@app.get("/")
def read_root():
    return {
        "status": "Online",
        "service": "Quantum Wealth Financial API Engine",
        "documentation": "/docs",
        "api_version": "v1",
    }
