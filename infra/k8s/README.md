# Kubernetes local — CardioCare (Fase 8, empalme A+B)

Stack unificado:

- **Carril A (titular F8):** Postgres, AI, backend (`00-`…`40-`), probes, Secret desde `.env`.
- **Carril B (relevo F8):** frontend (shell + 4 remotes), ConfigMap `PUBLIC_BASE_URL`, Ingress, kind.

Un solo origen detrás del Ingress: shell + remotes + proxy `/api`. El Service de BD se llama **`postgres`** (DNS interno); el backend lo usa en `SPRING_DATASOURCE_URL`.

## Requisitos

- Docker en marcha
- [kind](https://kind.sigs.k8s.io/) ≥ 0.20 y `kubectl` (path oficial de la demo conjunta)
- `.env` en la raíz (copiado de `.env.example`) con `POSTGRES_PASSWORD` y `JWT_SECRET`
- Node ≥ 24.15 (imagen frontend)

Minikube sigue siendo válido para el subconjunto A (sin Ingress host:80): mismos manifiestos + `minikube image load` (ver `docs/reportes/fase-8.md`).

## Arranque (recomendado: kind)

```bash
node frontend/tools/k8s-up.mjs
# → http://localhost
```

```bash
node frontend/tools/k8s-down.mjs   # elimina el cluster kind
```

`CC_K8S_SKIP_BUILD=1` omite rebuild/load si las imágenes `cardiocare-*:local` ya están en el nodo.

## Archivos

| Archivo | Rol |
|---|---|
| `00-namespace.yaml` | Namespace `cardiocare` |
| `10-secret.example.yaml` | Solo ejemplo (no se aplica en kustomize) |
| `20-postgres.yaml` | PVC + Deployment + Service `postgres` |
| `30-ai.yaml` / `40-backend.yaml` | AI y backend (probes con context-path `/api`) |
| `configmap.yaml` | `PUBLIC_BASE_URL=http://localhost` |
| `frontend.yaml` | Shell+remotes; `BACKEND_URL` FQDN + `DNS_RESOLVER` |
| `ingress.yaml` | Ingress nginx → `frontend:80` |
| `kind-config.yaml` | Puertos 80/443 al host |
| `kustomization.yaml` | Lista canónica (sin Secret versionado) |

## Compuerta

`npm run gate:b8` (desde `frontend/`) — federation detrás del Ingress + demo §14 en el clúster.
