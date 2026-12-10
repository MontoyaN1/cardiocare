"""Fase 7 — cobertura mínima de las reglas de negocio de CardioCare AI en CI.
Corre contra el generador determinista (sin Ollama): determinismo, fuentes
trazables, "Sin información disponible" y degradación interna del LLM (RNF-12)."""

from fastapi.testclient import TestClient

from app import app
from settings import settings

client = TestClient(app)

CONTEXTO = {
    "episode": {"id": 7, "patientName": "Pedro Demo Salazar", "admissionDate": "2026-12-08T08:00:00Z", "status": "ACTIVE"},
    "vitals": [
        {"id": 10, "recordedAt": "2026-12-09T06:00:00Z", "heartRate": 101.0, "systolicPressure": 138.0, "diastolicPressure": 88.0, "oxygenSaturation": 92.0, "temperature": 38.1},
        {"id": 11, "recordedAt": "2026-12-09T20:00:00Z", "heartRate": 88.0, "systolicPressure": 120.0, "diastolicPressure": 78.0, "oxygenSaturation": 97.0, "temperature": 37.0},
    ],
    "notes": [{"id": 20, "createdAt": "2026-12-09T18:00:00Z", "content": "Evolución favorable."}],
    "pendingTasks": [{"id": 30, "title": "Primera ambulación", "status": "PENDING", "overdue": True}],
    "completedTasks": [{"id": 31, "title": "Retiro de drenaje", "status": "COMPLETED", "overdue": False}],
    "handovers": [{"id": 40, "deliveredAt": "2026-12-09T21:00:00Z"}],
}
TABLAS_VALIDAS = {"care_episodes", "vital_sign_records", "clinical_notes", "tasks", "shift_handovers"}


def test_health_up():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "up"


def test_resumen_determinista_seis_secciones_con_fuente_trazable():
    r = client.post("/ai/episode-summary", json=CONTEXTO)
    assert r.status_code == 200
    d = r.json()
    assert d["status"] == "OK"
    assert d["generator"] == "templates"
    assert len(d["sections"]) == 6
    for seccion in d["sections"]:
        for item in seccion["items"]:
            assert item["source"]["table"] in TABLAS_VALIDAS
            assert item["source"]["id"] > 0
    # tendencia de FC calculada del contexto, no inventada
    vitales = d["sections"][1]["items"][0]["text"]
    assert "en descenso" in vitales


def test_dato_faltante_sin_informacion_disponible():
    solo_episodio = {"episode": CONTEXTO["episode"]}
    r = client.post("/ai/episode-summary", json=solo_episodio)
    assert r.status_code == 200
    d = r.json()
    # vitales/notas/pendientes/realizadas/entregas sin datos → "Sin información disponible"
    sin_info = [s for s in d["sections"] if s["items"][0]["text"] == "Sin información disponible"]
    assert len(sin_info) == 5
    for s in sin_info:
        assert s["items"][0]["source"] == {"table": "care_episodes", "id": 7}


def test_llm_caido_degrada_a_templates_fallback(monkeypatch):
    monkeypatch.setattr(settings, "generator_backend", "llm")
    monkeypatch.setattr(settings, "llm_base_url", "http://127.0.0.1:1/v1")
    monkeypatch.setattr(settings, "llm_timeout_seconds", 1.0)
    r = client.post("/ai/episode-summary", json=CONTEXTO)
    assert r.status_code == 200
    assert r.json()["generator"] == "templates-fallback"
    assert len(r.json()["sections"]) == 6
