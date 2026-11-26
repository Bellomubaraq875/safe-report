import io

import pytest
from fastapi.testclient import TestClient

from app import vision
from app.main import app

client = TestClient(app)

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 32
WEBP = b"RIFF\x00\x00\x00\x00WEBP" + b"\x00" * 32


@pytest.fixture(autouse=True)
def clean_env(monkeypatch):
    monkeypatch.delenv("AI_SERVICE_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)


def test_health_reports_vision_flag(monkeypatch):
    assert client.get("/health").json() == {"status": "ok", "vision_enabled": False}
    monkeypatch.setenv("GEMINI_API_KEY", "k")
    assert client.get("/health").json()["vision_enabled"] is True


def test_triage_contract():
    r = client.post("/triage", json={"type": "EMERGENCY", "category": "FIRE", "title": "Fire!", "description": "Children trapped, flames spreading right now"})
    assert r.status_code == 200
    body = r.json()
    assert set(body) == {"score", "priority", "reasons", "suggested_category"}
    assert body["priority"] == "CRITICAL"


def test_triage_validates_enums_and_lengths():
    assert client.post("/triage", json={"type": "MAYBE", "category": "FIRE", "title": "t", "description": "d"}).status_code == 422
    assert client.post("/triage", json={"type": "EMERGENCY", "category": "FIRE", "title": "t", "description": "d" * 7000}).status_code == 422


def test_api_key_is_enforced_when_configured(monkeypatch):
    monkeypatch.setenv("AI_SERVICE_KEY", "s3cret")
    body = {"type": "EMERGENCY", "category": "FIRE", "title": "t", "description": "d"}
    assert client.post("/triage", json=body).status_code == 401
    assert client.post("/triage", json=body, headers={"X-API-Key": "wrong"}).status_code == 401
    assert client.post("/triage", json=body, headers={"X-API-Key": "s3cret"}).status_code == 200
    assert client.get("/health").status_code == 200  # health stays open for orchestrators


def test_hotspots_contract_and_validation():
    pts = [{"lat": 6.5 + i * 0.0001, "lng": 3.3, "weight": 2, "category": "THEFT", "type": "NON_EMERGENCY"} for i in range(4)]
    r = client.post("/hotspots", json={"points": pts, "eps_m": 400, "min_points": 3})
    assert r.status_code == 200
    (c,) = r.json()["clusters"]
    assert c["count"] == 4 and c["weight"] == 8.0 and c["categories"] == {"THEFT": 4}
    assert client.post("/hotspots", json={"points": [{"lat": 99, "lng": 0}]}).status_code == 422
    assert client.post("/hotspots", json={"points": [], "eps_m": 1}).status_code == 422
    assert client.post("/hotspots", json={"points": [{"lat": 1, "lng": 1}] * 5001}).status_code == 422


def upload(data, name="p.png", ctype="image/png"):
    return client.post("/analyze-image", files={"image": (name, io.BytesIO(data), ctype)})


def test_analyze_image_is_503_when_disabled():
    r = upload(PNG)
    assert r.status_code == 503
    assert "not enabled" in r.json()["detail"]


def test_analyze_image_rejects_non_images_by_content_not_header():
    r = upload(b"<html>nope</html>", name="x.png", ctype="image/png")  # lies about its type
    assert r.status_code == 415


def test_analyze_image_size_limit(monkeypatch):
    monkeypatch.setattr("app.main.MAX_IMAGE_BYTES", 100)
    assert upload(PNG + b"\x00" * 200).status_code == 413


@pytest.mark.parametrize("data,mime", [(PNG, "image/png"), (JPEG, "image/jpeg"), (WEBP, "image/webp")])
def test_analyze_image_passes_sniffed_mime_to_vision(monkeypatch, data, mime):
    seen = {}

    def fake(image, m, generate=None):
        seen["mime"] = m
        return {"title": "t", "category": "OTHER", "description": "d", "looks_like_emergency": False}

    monkeypatch.setattr(vision, "analyze", fake)
    assert upload(data).status_code == 200
    assert seen["mime"] == mime


def test_analyze_image_maps_model_failure_to_502(monkeypatch):
    def fail(*_a, **_k):
        raise vision.VisionError("Model did not return valid JSON.")

    monkeypatch.setattr(vision, "analyze", fail)
    assert upload(PNG).status_code == 502
