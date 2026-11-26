from __future__ import annotations

import os
import secrets
from typing import Literal

from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from . import vision
from .hotspots import Pt, cluster
from .triage import triage

MAX_IMAGE_BYTES = int(os.getenv("MAX_IMAGE_MB", "10")) * 1024 * 1024

Category = Literal["THEFT", "ROBBERY", "VIOLENCE", "FRAUD", "VANDALISM", "FIRE", "MEDICAL", "NATURAL_DISASTER", "OTHER"]


def require_key(x_api_key: str | None = Header(default=None)) -> None:
    """If AI_SERVICE_KEY is set, callers must send it as X-API-Key. Read per request so tests/ops can change it."""
    expected = os.getenv("AI_SERVICE_KEY")
    if expected and not (x_api_key and secrets.compare_digest(x_api_key, expected)):
        raise HTTPException(status_code=401, detail="Invalid or missing API key")


app = FastAPI(title="Safe Report AI service", version="1.0.0")


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "vision_enabled": bool(os.getenv("GEMINI_API_KEY"))}


# ---------------------------------------------------------------- triage
class TriageRequest(BaseModel):
    type: Literal["EMERGENCY", "NON_EMERGENCY"]
    category: Category
    title: str = Field(max_length=300)
    description: str = Field(max_length=6000)


class TriageResponse(BaseModel):
    score: int
    priority: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    reasons: list[str]
    suggested_category: Category | None


@app.post("/triage", response_model=TriageResponse, dependencies=[Depends(require_key)])
def triage_endpoint(req: TriageRequest) -> TriageResponse:
    r = triage(req.type, req.category, req.title, req.description)
    return TriageResponse(score=r.score, priority=r.priority, reasons=r.reasons, suggested_category=r.suggested_category)


# ---------------------------------------------------------------- hotspots
class PointIn(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    weight: float = Field(default=1.0, ge=0, le=100)
    category: str | None = Field(default=None, max_length=40)
    type: str | None = Field(default=None, max_length=20)


class HotspotRequest(BaseModel):
    points: list[PointIn] = Field(max_length=5000)
    eps_m: float = Field(default=500, ge=50, le=5000)
    min_points: int = Field(default=3, ge=2, le=50)


@app.post("/hotspots", dependencies=[Depends(require_key)])
def hotspots_endpoint(req: HotspotRequest) -> dict:
    pts = [Pt(p.lat, p.lng, p.weight, p.category, p.type) for p in req.points]
    return {"clusters": cluster(pts, req.eps_m, req.min_points)}


# ---------------------------------------------------------------- photo analysis
def _sniff_mime(data: bytes) -> str | None:
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


@app.post("/analyze-image", dependencies=[Depends(require_key)])
async def analyze_image(image: UploadFile = File(...)) -> dict:
    data = await image.read(MAX_IMAGE_BYTES + 1)
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image too large")
    mime = _sniff_mime(data)  # trust the bytes, not the client's Content-Type
    if mime is None:
        raise HTTPException(status_code=415, detail="Only JPEG, PNG or WebP images are supported")
    try:
        return await run_in_threadpool(vision.analyze, data, mime)
    except vision.VisionUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except vision.VisionError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
