# Reporte Fase B-8 — Kubernetes local (carril B, relevo F8)

Fecha: 2026-12-11 · Rama: `feature/fasesB` · Plan: `docs/plan-carril-b.md` · Depende de: B-7 (`fase-b7.md`)

## Entregable

- **Manifiestos** en `infra/k8s/`:
  - **Frontend** (`frontend.yaml`): Deployment/Service; `PUBLIC_BASE_URL` (ConfigMap), `BACKEND_URL` FQDN del Service y `DNS_RESOLVER` (IP de CoreDNS) para que nginx resuelva el proxy detrás del Ingress.
  - **Ingress** (`ingress.yaml`): clase `nginx`, path `/` → Service `frontend` (mismo origen: shell + remotes + `/api`).
  - **ConfigMap** con `PUBLIC_BASE_URL=http://localhost` (URLs absolutas del `federation.manifest.json`).
  - **kind-config.yaml**: cluster con puertos 80/443 mapeados al host.
  - Stack mínimo **db / ai / backend** (titular A puede refinar; necesario para la demo §14 en el clúster).
- **Scripts:** `npm run k8s:up` / `k8s:down` (`tools/k8s-up.mjs`, `k8s-down.mjs`): crean el cluster kind, instalan ingress-nginx, construyen y cargan imágenes, crean el Secret desde `.env` (nunca en git) y aplican kustomize.
- **Compuerta** `npm run gate:b8`: federation detrás del Ingress + API + E2E §14 (caída de IA vía `kubectl scale`).

## Compuerta B-8 (`npm run gate:b8`) — SUPERADA 55/55 (2 desviaciones de carril A heredadas)

| Grupo | Resultado |
|---|---|
| Regresión B-0…B-7 (builds, tests, lint, contrato, federation artifacts) | PASS |
| Manifiestos frontend/Ingress/ConfigMap/kind | PASS |
| kind + kubectl + scripts up/down | PASS |
| `k8s-up`: cluster, Ingress, Deployments Ready | PASS |
| **Federation detrás del Ingress**: manifest con URLs absolutas `http://localhost/remotes/…`; 4 `remoteEntry` + módulo expuesto | PASS |
| Proxy mismo origen `/api` → backend (UP, 401 sin token) | PASS |
| API completa vía Ingress (sesión, clínica, care, shifts, IA, alta) | PASS (2 WARN heredados) |
| **Demo §14 E2E** (incluida caída de IA) contra el clúster | PASS (~17 s) |
| Deployment `ai` Ready tras la prueba de caída | PASS |

## Notas técnicas

- nginx con `proxy_pass` variable **exige** `resolver` con IP (CoreDNS `10.96.0.10` en kind) y el **FQDN** del Service (`backend.cardiocare.svc.cluster.local`); el nombre corto `backend` provocaba `unexpected DNS response` / 502.
- La caída de IA en K8s escala `deployment/ai` a 0 y espera a que no queden pods Running (si no, el proxy aún puede devolver `OK`).
- `CC_K8S_SKIP_BUILD=1` omite rebuild/load de imágenes en `k8s-up` (útil al reiterar la compuerta).
- kind se instaló en `%LOCALAPPDATA%\cc-tools\kind.exe` (winget dejó el paquete vacío en esta máquina).

## Hallazgos para carril A

1. Los manifiestos de db/ai/backend son el mínimo para la demo; A puede añadir recursos, PDB, NetworkPolicies y Secret gestionado.
2. Heredados: transición `COMPLETED→PENDING` aceptada; `receivedBy` no verificado contra el JWT.
3. Quien ya tenga volumen Postgres 18 con el montaje antiguo debe recrearlo (igual que en B-7).

## Cómo reproducir

```bash
# Node ≥ 24.15, Docker, kind, kubectl; .env en la raíz
npm run k8s:up          # desde frontend/  → http://localhost
npm run gate:b8
npm run k8s:down        # elimina el cluster kind
```
