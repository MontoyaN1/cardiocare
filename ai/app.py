from fastapi import FastAPI

from generator import resumen_determinista, resumen_llm
from models import EpisodeContext, SummaryDraft
from settings import settings

app = FastAPI(title="CardioCare AI", version="0.1.0")


@app.get("/health")
def health():
    return {"status": "up", "generator": settings.generator_backend}


@app.post("/ai/episode-summary")
def episode_summary(contexto: EpisodeContext) -> SummaryDraft:
    if settings.generator_backend == "llm":
        try:
            return resumen_llm(contexto)
        except Exception:
            # El LLM falló (timeout, conexión, modelo ausente): degradación interna.
            return resumen_determinista(contexto, generator="templates-fallback")
    return resumen_determinista(contexto)
