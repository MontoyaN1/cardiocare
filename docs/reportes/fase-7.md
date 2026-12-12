# Reporte Fase 7 (carril A) — Dockerfiles backend/ai, compose con healthchecks y CI

**Titular:** B (Dockerfile y pipeline frontend, limpieza de consola) · **Relevo A:** backend + ai · **Rama:** `feature/fasesA` · **Estado:** carril A listo, verificación completa de imágenes pendiente de ejecutar docker

> La matriz §6 pide F5 completa antes de F7; el carril A es infraestructura backend pura y avanza en paralelo (mismo patrón de los relevos de A en F3/F4/F5). El ensayo "prueba del amigo" del README queda para la ceremonia con B.

## Qué quedó hecho (carril A)

- **`backend/Dockerfile`** multi-stage: build con Maven Wrapper sobre `eclipse-temurin:25-jdk` (sin instalar Maven en el host) + runtime `eclipse-temurin:25-jre` solo con el fat-jar y `curl` para el healthcheck. Cache de dependencias con `dependency:go-offline`.
- **`ai/Dockerfile`**: `python:3.14-slim`, instalación de dependencias antes del código (capa cacheable), healthcheck con urllib (sin curl), uvicorn en `0.0.0.0` para que el backend lo alcance en la red de compose.
- **`docker-compose.yml`**: db (`postgres:18-alpine`, healthcheck `pg_isready`, volumen persistente) + ai + backend. El backend arranca solo con `db: service_healthy`; secretos por `.env` con `${VAR:?error}` para fallar con mensaje claro si falta (regla dura 8). Ollama en el host alcanzable por `host.docker.internal` vía `host-gateway` (Linux).
- **CI (`.github/workflows/ci.yml`)** por carpeta: job `backend` (Temurin 25, servicio real de `postgres:18-alpine`, CardioCare AI levantada antes de `mvnw test` — los tests F6 la necesitan) y job `ai` (pytest contra el generador determinista, sin depender de Ollama).
- **Tests del servicio IA (`ai/test_app.py`, 4)**: health; resumen determinista con 6 secciones y fuentes trazables + tendencia de FC calculada del contexto; "Sin información disponible" con fuente del episodio para 5 secciones vacías; **LLM caído → degradación a `templates-fallback`** (RNF-12 interno). `httpx` añadido a `requirements.txt` para el TestClient.
- **Cobertura de reglas de negocio (JaCoCo 0.8.13)**: reporte en cada `test` — **94,5 % de líneas** (685/725), 92,7 % instrucciones, 67,2 % ramas sobre el backend completo. Compatible con Java 25. Sin umbral bloqueante todavía: se fija cuando B decida el mínimo conjunto.
- **README**: sección "Todo el sistema con Docker" (el entregable verificable de la fase).

## Verificación

- Suite backend: **36/36** con JaCoCo activo (sin interferir en la ejecución de tests).
- Servicio IA: **4/4** (`pytest` local contra el venv).
- Sintaxis validada de `docker-compose.yml` y del workflow (yaml.safe_load).
- **CI en GitHub Actions — verde (run 48634118676):** job `backend` (36/36 contra PostgreSQL real + FastAPI viva) y job `ai` (4/4). Primer run falló en `ai` (exit 127): `pytest` no iba en el `pip install` del workflow — corregido.
- **Pendiente deliberado:** `docker build` / `docker compose up` no se ejecutaron en este equipo (docker CLI requiere sudo interactivo, no disponible en el shell). Los Dockerfiles siguen los patrones estándar multi-stage; la verificación real del `compose up` limpio es la "prueba del amigo" que hace B en la ceremonia de integración (con el README actualizado como guion).

## Decisiones y hallazgos

1. **Cache de capas:** en ambos Dockerfiles la instalación de dependencias va antes del copiado del código; el rebuild del día a día solo reconstruye la capa del código.
2. **Los tests F6 necesitan CardioCare AI viva:** en CI se levanta uvicorn antes de `mvnw test` (mismo requisito que local con `make ai-up`). Alternativa descartada: excluir los tests F6 en CI con `@EnabledIfEnvironmentVariable` — ocultaría el requisito real.
3. **Healthchecks con herramientas nativas:** la imagen IA usa urllib (slim no trae curl); el backend instala curl en el runtime porque el JRE no trae herramienta de HTTP.
4. **Los permisos de workflow:** `development` había quitado `.github/workflows` porque el token de git carecía del scope `workflow`; el push de este carril lo re-añade tras `gh auth refresh -s workflow`. `workflow_dispatch` permite disparar el CI a mano para la demo.
5. **El pipeline se verifica ejecutándolo:** la primera corrida real detectó el faltante de `pytest` en CI (invisible localmente, donde estaba instalado a mano). Verde declarado solo con corrida real.

## Qué falta para cerrar la fase (titular B)

- Verificar `docker compose up --build` limpio end-to-end ("prueba del amigo" siguiendo el README).
- Dockerfile(s) y pipeline del frontend (federation, 4 remotes + shell), limpieza de warnings de consola.
- Umbral bloqueante de cobertura en reglas de negocio, si el equipo lo decide.
