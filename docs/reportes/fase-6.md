# Reporte Fase 6 — CardioCare AI (IA-1 determinista + IA-2 con LLM local)

**Titular:** A · **Relevo:** B (UI CardioCare AI — pendiente) · **Rama:** `feature/fasesA` · **Estado:** backend + servicio IA verdes, UI pendiente

## Qué quedó hecho (carril A)

- **Contrato v0.4.0** (bump minor): tag `ai`, `POST /ai/episodes/{id}/summary` (200 con `status` OK|UNAVAILABLE, 404) y schemas `AiFuente`/`AiItem`/`AiSeccion`/`AiBorrador`. Pendiente el PR para revisión de B (regla dura 3).
- **Servicio FastAPI (`ai/`)**: `POST /ai/episode-summary` recibe un `EpisodeContext` limitado (sin credenciales de BD, regla dura 5) y devuelve 6 secciones donde cada item cita su registro fuente (`AiFuente{table,id}`); dato ausente → "Sin información disponible" (regla dura 6).
- **IA-1 (default, `GENERATOR_BACKEND=templates`)**: generador determinista que solo reformatea lo recibido — cero costo, cero invención.
- **IA-2 (`GENERATOR_BACKEND=llm`)**: cliente OpenAI-compatible; el proveedor cambia **solo por variables de `.env`** (Ollama local, DeepSeek u OpenAI — mismo código). Validador anti-alucinación: todo item cuya fuente no exista en el contexto recibido se descarta; sin secciones válidas → degrada a `templates-fallback` (RNF-12 interno). Los LLM pequeños citan la clave JSON (`episode`) en vez de la tabla (`care_episodes`): el validador normaliza alias conocidos pero el id debe existir en esa colección del contexto.
- **Ollama local sin sudo**: binario v0.40.21 en `~/.local` (los releases actuales son `.tar.zst`, ya no `.tgz`), modelo `qwen2.5:3b` (1,9 GB), endpoint OpenAI-compatible en `http://localhost:11434/v1`.
- **Proxy Spring (`ai/` package)**: `POST /ai/episodes/{id}/summary` con `ai:read`, arma el contexto (episodio + últimos 10 de vitales/notas, tareas con flag de vencida, últimas 3 entregas), llama a FastAPI con timeout y fallback; **el proxy sella `episodeId`** en la respuesta. `AiRequest` registra metadata (usuario, episodio, generator, OK|DEGRADED) — nunca contexto ni borrador.
- **Migración V13**: `ai_requests` + permiso `ai:read` para los 4 roles (INSERT filtrado, lección de V9).
- **Makefile**: `ai-install` / `ai-up` / `ai-stop`; `.env.example` con las variables del servicio IA (nombres corregidos: `AI_SERVICE_BASE_URL`, `AI_SERVICE_TIMEOUT_MS` — antes no coincidían con `application.yml`).
- **Validación manual:** `docs/http/fase-6.http`.

## Verificación (TDD)

- **GREEN:** `make test` → **32/32** (Fase 2: 9, Fase 4: 11, Fase 3: 8, Fase 6: 3 + contexto 1). Los tests de F6 requieren FastAPI vivo (`make ai-up`) y PostgreSQL, igual que los demás requieren BD.
- **Smoke punta a punta** (jar real + curl + Ollama):
  - Sin token → 401; episodio 9999 → 404.
  - Resumen episodio 1 → 200, `status: OK`, `generator: templates`, `episodeId: 1`, 6 secciones con fuentes citadas.
  - FastAPI detenido → 200 `status: UNAVAILABLE` con mensaje de degradación y fila `ai_requests` DEGRADED (RNF-12).
  - **Cadena completa IA-2**: Spring → FastAPI(llm) → Ollama(qwen2.5:3b, CPU) → 200 `generator: llm`, fuentes todas válidas (~90 s por CPU).
  - Limpiar `ai_requests` tras el smoke y re-verificar 32/32.

## Decisiones y hallazgos (para el relevo B y la ceremonia de integración)

1. **`episodeId` lo sella el proxy:** FastAPI no conoce el id del episodio (solo el contexto); la primera respuesta salió con `episodeId: null` — corregido con `withEpisodeId()` en el proxy y aserción nueva en el test.
2. **Timeouts de la IA-2 local:** qwen2.5:3b por CPU tarda ~60–110 s por resumen → el default de 60 s del cliente LLM siempre degradaba; `LLM_TIMEOUT_SECONDS=240` en `.env` y, para la cadena completa, arrancar el backend con `AI_SERVICE_TIMEOUT_MS=180000`. Con proveedores hosted (DeepSeek/OpenAI) los defaults sobran.
3. **Degradación en dos capas:** llm→templates-fallback dentro de FastAPI, y FastAPI caído→UNAVAILABLE en el proxy. Ambas devuelven 200 (el borrador es opcional, la app no se rompe).
4. **El registro IA guarda metadata only:** si mañana se audita, se sabe quién pidió qué y con qué generador, sin exponer contexto clínico al servicio IA ni almacenarlo dos veces.
5. **IA-2 se implementó con IA-1 ya sólida** (orden que exige el plan): el determinista es default, el LLM es opt-in y su salida pasa por el mismo contrato de secciones/fuentes.
6. **El "aceptar/corregir/descartar" del borrador no tiene endpoint aún:** el contrato v0.4.0 solo define la generación. Es decisión de la ceremonia con B (probablemente crear `clinical_note` desde el borrador aceptado → bump menor posterior, PR primero).

## Qué falta para cerrar la fase

- Relevo B: UI CardioCare AI (selector de episodio, borrador con badge "generado por IA — pendiente de revisión", fuentes citadas, aceptar/corregir/descartar).
- Ceremonia de integración: demo del circuito completo + caída deliberada del servicio IA; revisión del PR del contrato v0.4.0.
