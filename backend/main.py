import os
import json
import math
from typing import Any
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.responses import JSONResponse

from backend.app.core.config import settings
from backend.app.core.database import engine, Base
from backend.app.api import (
    auth, projects, datasets, preprocessing, eda, automl, xai, predictions, decision_support, reports, dashboard,
    powerbi, chatbot
)

class SafeJSONResponse(JSONResponse):
    """Guarantees full JSON spec compliance by sanitizing out-of-range floats (nan, inf, -inf) into null."""
    def render(self, content: Any) -> bytes:
        def _sanitize(obj):
            if isinstance(obj, float):
                if math.isnan(obj) or math.isinf(obj):
                    return None
                return obj
            elif isinstance(obj, dict):
                return {k: _sanitize(v) for k, v in obj.items()}
            elif isinstance(obj, (list, tuple)):
                return [_sanitize(x) for x in obj]
            return obj

        return json.dumps(
            _sanitize(content),
            ensure_ascii=False,
            allow_nan=False,
            indent=None,
            separators=(",", ":"),
        ).encode("utf-8")

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Explainable AI-Powered Intelligent Data Analytics Framework with Automated Machine Learning and Decision Support",
    default_response_class=SafeJSONResponse
)

# Enable CORS for React Vite frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(projects.router, prefix=settings.API_V1_STR)
app.include_router(datasets.router, prefix=settings.API_V1_STR)
app.include_router(preprocessing.router, prefix=settings.API_V1_STR)
app.include_router(eda.router, prefix=settings.API_V1_STR)
app.include_router(automl.router, prefix=settings.API_V1_STR)
app.include_router(xai.router, prefix=settings.API_V1_STR)
app.include_router(predictions.router, prefix=settings.API_V1_STR)
app.include_router(decision_support.router, prefix=settings.API_V1_STR)
app.include_router(reports.router, prefix=settings.API_V1_STR)
app.include_router(dashboard.router, prefix=settings.API_V1_STR)
app.include_router(powerbi.router, prefix=settings.API_V1_STR)
app.include_router(chatbot.router, prefix=settings.API_V1_STR)

@app.get("/")
def root():
    return {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "docs_url": "/docs",
        "endpoints": {
            "auth": f"{settings.API_V1_STR}/auth",
            "datasets": f"{settings.API_V1_STR}/datasets",
            "preprocessing": f"{settings.API_V1_STR}/preprocessing",
            "eda": f"{settings.API_V1_STR}/eda",
            "automl": f"{settings.API_V1_STR}/automl",
            "xai": f"{settings.API_V1_STR}/xai",
            "predictions": f"{settings.API_V1_STR}/predictions",
            "decision_support": f"{settings.API_V1_STR}/decision-support",
            "reports": f"{settings.API_V1_STR}/reports",
            "dashboard": f"{settings.API_V1_STR}/dashboard/stats"
        }
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8000, reload=True)
