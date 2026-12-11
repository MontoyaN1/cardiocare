# Reporte Fase B-7 — Calidad, Docker y CI (carril B)

Fecha: 2026-12-11 · Rama: `feature/fasesB` · Plan: `docs/plan-carril-b.md` · Depende de: B-6 (`fase-b6.md`)

## Entregable

- **`frontend/Dockerfile` multi-stage:** etapa `build` (Node 24, `npm ci`, build de shell y 4 remotes) + etapa runtime `nginx:stable-alpine`. Todo en **un único origen**: shell en `/`, remotes en `/remotes/<dominio>/`, API en `/api/` (proxy al backend con resolución diferida, para que nginx arranque aunque el backend aún no esté listo). Cabeceras `nosniff`/`X-Frame-Options`/`Referrer-Policy`; `remoteEntry.json` y el manifest sin caché; archivo inexistente de un remote → 404 (no index).
- **Manifest de federation configurable:** `docker/40-federation-manifest.sh` lo genera al arrancar con URLs absolutas desde `PUBLIC_BASE_URL` (base para B-8/Ingress); `BACKEND_URL` y `DNS_RESOLVER` también por entorno.
- **`docker-compose.yml`:** servicio `frontend` (puerto 4200) que espera al backend *healthy*.
- **CI:** job `frontend` en `.github/workflows/ci.yml` — `npm ci`, lint de UI, build de shell + 4 remotes, tests de los 6 proyectos (`shared`, `shell`, 4 remotes) y `docker build` de la imagen. Node 24 vía `setup-node` (≥ 24.15).
- **Limpieza de warnings:** `angular.json` fija `buildTarget` (`<proyecto>:esbuild:development`) en los `test` de shell y remotes; desaparece el aviso "buildTarget … native-federation:build, which is not supported" en cada `ng test`. Los builds no emiten WARN. (Solo queda el aviso `npm warn Unknown env config "devdir"`, que viene de la configuración global de npm de esta máquina, no del repo.)
- **README del frontend** reescrito: requisito Node ≥ 24.15, comandos, sistema en contenedores y CI.

## Compuerta B-7 (`npm run gate:b7`) — SUPERADA 58/58 (2 desviaciones de carril A heredadas)

| Grupo | Resultado |
|---|---|
| Regresión B-0…B-6 (builds, 6 proyectos de tests, lint UI, contrato, federation, rangos vitales) | PASS |
| Archivos de despliegue (Dockerfile ≥ 2 etapas, plantilla nginx, script, `.dockerignore`) | PASS |
| `docker-compose.yml`: servicio `frontend` en 4200 tras `backend: service_healthy` | PASS |
| `ci.yml`: job `frontend` con instalación, lint, build, tests, imagen + **YAML válido** (js-yaml) | PASS |
| Sin warnings propios (tests sin aviso de builder, build sin WARN/▲) | PASS |
| **`docker compose up --build`** (proyecto aislado `cc-b7`, BD nueva con Flyway): db, ai, backend y frontend **sanos** | PASS |
| Shell en :4200, rutas profundas con fallback SPA, inexistente de un remote → 404 | PASS |
| Federation en contenedor: manifest con URLs absolutas, 4 `remoteEntry.json` y su módulo expuesto por el mismo origen | PASS |
| Proxy `/api` de nginx: health UP y 401 sin token | PASS |
| API completa (sesión, clínica, care, shifts, IA, alta) **a través del nginx del contenedor** | PASS (2 WARN heredados) |
| **E2E del flujo §14 (con caída de IA) contra los contenedores** | PASS (≈ 25 s) |
| IA sana tras la prueba de caída | PASS |

La compuerta baja `cc-b7` con sus volúmenes y vuelve a arrancar el proyecto `cc-gate` si estaba en marcha (usan los mismos puertos).

## Hallazgo corregido durante la fase

- **`docker compose up` fallaba con volumen nuevo:** el servicio `db` (`postgres:18-alpine`) montaba el volumen en `/var/lib/postgresql/data`; PostgreSQL 18 exige montar `/var/lib/postgresql` y el contenedor abortaba al arrancar. Corregido el montaje en `docker-compose.yml` (archivo de carril A; cambio mínimo, dentro de la fase F7 que lidera B). Quien ya tuviera un volumen creado con el montaje anterior debe recrearlo (`docker compose down -v`).

## Limitaciones

- **CI remoto no ejecutado:** la rama no se ha subido (regla del proyecto: nada se publica). Se verificó el YAML y se ejecutaron localmente los mismos comandos del job; falta ver el job en GitHub Actions al hacer push.
- El E2E (Playwright + Edge) no está en el CI: requiere el sistema completo y navegador; se corre con `npm run gate:b7` / `npm run e2e`.
- La verificación visual en navegador (320 px / 1920 px) de las pantallas de B-4/B-5 sigue pendiente (el E2E valida comportamiento, no maquetación).
