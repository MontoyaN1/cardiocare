# Kubernetes local — CardioCare (Fase 8)

Manifiestos para kind (o Minikube). El frontend sirve shell + 4 remotes + proxy `/api` en un único origen detrás del Ingress; `PUBLIC_BASE_URL` genera el `federation.manifest.json` con URLs absolutas.

## Requisitos

- Docker Desktop en marcha
- [kind](https://kind.sigs.k8s.io/) ≥ 0.20 y `kubectl`
- `.env` en la raíz del repo (copiado de `.env.example`)
- Node ≥ 24.15 en el PATH (para construir la imagen del frontend)

## Arranque (recomendado)

Desde la raíz del repo:

```bash
# crea el cluster kind, Ingress, imágenes, Secret y aplica los manifiestos
node frontend/tools/k8s-up.mjs
# abrir http://localhost  (usuarios ficticios del seed)
```

Bajarlo:

```bash
node frontend/tools/k8s-down.mjs
```

## Qué hay aquí

| Archivo | Rol |
|---|---|
| `kind-config.yaml` | Cluster kind con puertos 80/443 mapeados al host |
| `frontend.yaml` | Deployment/Service del shell+remotes (`PUBLIC_BASE_URL`, `BACKEND_URL`, `DNS_RESOLVER`) |
| `ingress.yaml` | Ingress nginx → Service `frontend` (mismo origen) |
| `configmap.yaml` | `PUBLIC_BASE_URL=http://localhost` |
| `db.yaml` / `ai.yaml` / `backend.yaml` | Stack mínimo para la demo §14 (titular A puede refinar) |

Secretos: solo en el Secret `cardiocare-secrets` (creado desde `.env`, nunca en git).

## Compuerta

`npm run gate:b8` (desde `frontend/`) valida federation detrás del Ingress y corre el E2E del flujo §14 contra el clúster.
