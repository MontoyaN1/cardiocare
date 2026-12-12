# CardioCare AI (servicio FastAPI)

Servicio independiente de la Fase 6. Recibe un contexto limitado que arma Spring
(jamás credenciales de BD) y devuelve un borrador de resumen con referencias a la
fuente de cada dato. Pendiente de revisión humana siempre (regla dura 6).

```bash
make ai-install   # venv + dependencias
make ai-up        # uvicorn en http://127.0.0.1:8000
make ai-stop
```

Generadores (variable `GENERATOR_BACKEND` en `.env`):
- `templates` (default, IA-1): determinista por plantillas, sin LLM, sin costo.
- `llm` (IA-2): OpenAI-compatible. Con Ollama local: `LLM_BASE_URL=http://localhost:11434/v1`,
  `LLM_MODEL=qwen2.5:3b`, api_key cualquiera. Con DeepSeek: `LLM_BASE_URL=https://api.deepseek.com`,
  `LLM_MODEL=deepseek-chat`, `LLM_API_KEY=sk-...`. Con OpenAI: `LLM_BASE_URL=https://api.openai.com/v1`.
  Si el LLM falla o produce salidas sin fuente válida, degrada al determinista (RNF-12).

Timeouts: `LLM_TIMEOUT_SECONDS` (default 60) es el del cliente hacia el modelo.
Con Ollama por CPU, `qwen2.5:3b` tarda ~1–2 min por resumen: subir a 240 y arrancar
el backend con `AI_SERVICE_TIMEOUT_MS=180000` para probar la cadena completa.
