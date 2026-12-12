# Reporte de empalme — Carril A × Carril B

Fecha: 2026-12-12 · Rama: `feature/fasesB` · Plan: `docs/plan-empalme-ab.md`  
Commits: `24ee656` (merge development) · `01981ab` (K8s unificado) · + cierre E3 (este reporte)

**E4 (PR a `development`): pendiente deliberado** — no se abre hasta que el equipo lo pida.

## E0 — Merge
- `origin/development` @ `d32761f` (PR #4 / F8 A) → `feature/fasesB`. Sin conflictos de merge.

## E1 — K8s unificado
| Origen | Recursos |
|--------|----------|
| A | `00-namespace`, `20-postgres` (Service **`postgres`**), `30-ai`, `40-backend` |
| B | `configmap`, `frontend`, `ingress`, `kind-config` |
| Secret | Desde `.env` (`k8s-up`); `10-secret.example.yaml` solo referencia |

## E2 — Scripts / docs / compose
- `k8s-up` / `gate-b8` alineados al stack unificado.
- `docker-compose.yml`: `POSTGRES_PORT` mapeable (evita choque con Postgres nativo en el host).
- `PLAN_MAESTRO.md`: F1–F8 marcadas ✅ (cierre local; no publicado).

## E3 — Matriz T1–T7

| # | Prueba | Resultado |
|---|--------|-----------|
| T1 | Contrato / tipos (vía gates B) | PASS (incluido en gate:b7/b8) |
| T2 | `./mvnw test` (36) | **PASS 36/36** — requiere `JAVA_HOME` (p. ej. Android Studio JBR 25) y BD en puerto libre (`POSTGRES_PORT=5433` si 5432 está ocupado por Postgres nativo) |
| T3 | `pytest` en `ai/` | **PASS 4/4** |
| T4 | `npm test` (proyectos FE) | PASS (bloque estático de gate:b7/b8) |
| T5 | `npm run gate:b7` | **SUPERADA** (WARN P1 A heredados) |
| T6 | `npm run gate:b8` | **SUPERADA 55/55** (mismos WARN) |
| T7 | Checklist §25 | ver abajo |

### Checklist §25 (evidencia de gates + seed ficticio)

1. [x] Shell carga 4 remotes (Federation); solo o vía Ingress — gate:b7/b8 federation.
2. [x] Login JWT; 401/403 en backend — chequeos G-api-*.
3. [x] Paciente/episodio; vitals/actividades con trazabilidad — clinical/care API + E2E.
4. [x] Entrega SBAR + confirmación — shifts API + E2E §14.
5. [x] Resumen IA con fuentes + caída → `UNAVAILABLE` — G-ai-* + E2E.
6. [x] `docker compose up --build` (proyecto `cc-b7` en gate:b7).
7. [x] Sin datos reales; prototipo educativo (seed `admin` / `enfermera1`).

## Deuda P1/P2 (sin arreglar en el empalme)

- Transición `COMPLETED→PENDING` aceptada (WARN).
- `receivedBy` no atado al JWT (WARN).
- Sin CRUD `/users`/`/roles`; aceptar/descartar borrador IA solo en cliente; sin usuario `medico1` en seed.

## Nota de entorno (esta máquina)

- Docker Desktop + kind OK.
- Puerto **5432** también lo usa un `postgres` nativo (PID local) → tests Maven y compose deben usar `POSTGRES_PORT=5433` (o parar el servicio nativo).
- `JAVA_HOME` no estaba en PATH; se usó `C:\Program Files\Android\Android Studio\jbr` (OpenJDK 25.0.3).

## Qué queda fuera de este cierre

- **E4:** PR `feature/fasesB` → `development` (cuando se pida).
- P1/P2 de contrato/seed (carril A).
