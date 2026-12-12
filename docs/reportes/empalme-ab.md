# Reporte de empalme — Carril A × Carril B

Fecha: 2026-12-12 · Rama: `feature/fasesB` · Plan: `docs/plan-empalme-ab.md`

## Qué se hizo

### E0 — Merge
- `git merge origin/development` (`d32761f`, PR #4 / F8 A) en `feature/fasesB`.
- Sin conflictos de contenido: A añadió `infra/k8s/00-…40-…`; B ya tenía su stack paralelo.

### E1 — K8s unificado
Un solo `kustomization.yaml`:

| Origen | Recursos |
|--------|----------|
| A | `00-namespace`, `20-postgres` (Service **`postgres`**), `30-ai`, `40-backend` (probes `/api/actuator/health`) |
| B | `configmap` (`PUBLIC_BASE_URL`), `frontend`, `ingress`, `kind-config` |
| Secret | Desde `.env` vía `k8s-up` (no versionado). `10-secret.yaml` → `10-secret.example.yaml` |

Eliminados duplicados pre-empalme: `db.yaml`, `ai.yaml`, `backend.yaml`, `namespace.yaml`.

### E2 — Scripts / docs
- `k8s-up.mjs`: rollout `postgres|ai|backend|frontend`; limpia Deploy/Service `db` legado.
- `gate-b8.mjs`: chequea manifiestos unificados y ausencia de duplicados.
- `infra/k8s/README.md` + nota en `frontend/README.md`.

### E3 — Prueba
- `npm run gate:b8` con `CC_K8S_SKIP_BUILD=1` tras `k8s-up` unificado.

**COMPUERTA B-8: SUPERADA 55/55** (2 WARN heredados de carril A: transición de tareas; `receivedBy` / identidad SBAR).

## Deuda P1/P2 (sin cambio en este empalme)

Ver `docs/plan-empalme-ab.md` §2: `/users`, transición inválida, `receivedBy`↔JWT, seed médico, endpoint borrador IA, etc.

## Siguiente (E4)

PR `feature/fasesB` → `development` cuando el equipo lo pida; checklist §25 en sesión conjunta.
