# Reporte Fase 8 (carril A) — Kubernetes local: backend, ai y Postgres

**Titular:** A · **Relevo:** B (frontend en K8s + Ingress + URLs de federation — pendiente) · **Rama:** `feature/fasesA` · **Estado:** carril A verificado en minikube real

## Qué quedó hecho (carril A)

- **Verificación pendiente de F7 saldada:** las imágenes `cardiocare-backend:local` (multi-stage mvnw) y `cardiocare-ai:local` (295 MB) **se construyeron de verdad** — `docker build` ya funciona sin sudo en este equipo.
- **Clúster local sin sudo:** kubectl v1.32.0 + minikube v1.35.0 instalados en `~/.local/bin` (binarios user-local, patrón Ollama); minikube con driver docker (2 CPU / 3 GB).
- **Manifiestos (`infra/k8s/`)** aplicados con `kubectl apply -f`:
  - `00-namespace.yaml` — namespace `cardiocare`.
  - `10-secret.yaml` — `cardiocare-secrets` (JWT_SECRET + POSTGRES_PASSWORD como `stringData` demo; en entorno real se inyecta sin entrar al repo — regla dura 8).
  - `20-postgres.yaml` — PVC 2Gi + Deployment + Service; probes `pg_isready`.
  - `30-ai.yaml` — Deployment + Service; probes http `/health`; recursos acotados.
  - `40-backend.yaml` — Deployment + Service; probes http **`/api/actuator/health`** (el context-path importa); credenciales desde el Secret; `AI_SERVICE_BASE_URL=http://ai:8000` (DNS de servicio K8s).
- **Flujos K8s ejercitados:** PVC con storage-provisioner de minikube, restart automático del backend cuando Spring arrancó antes de la readiness de Postgres, carga de imágenes host→clúster con `minikube image load` (minikube usa su propio daemon Docker).

## Verificación (punta a punta en el clúster)

1. `kubectl get pods -n cardiocare` → los 3 **Ready 1/1** (postgres, ai, backend).
2. `kubectl port-forward svc/backend 8081:8080` → health `{"status":"UP"}`.
3. `POST /api/auth/login` → JWT emitido por el backend contenerizado.
4. `POST /api/ai/episodes/1/summary` → **cadena completa dentro del clúster**: backend→ai por DNS de servicio, `status: OK`, 6 secciones.
5. Flyway aplicó V1–V15 en el arranque del pod: dataset demo presente desde cero.

## Demo paso a paso (entregable verificable)

```bash
# 0) prerrequisitos (una vez): docker sin sudo + herramientas locales
sudo usermod -aG docker $USER      # y reingresar sesión
curl -sLo ~/.local/bin/kubectl  https://dl.k8s.io/release/v1.32.0/bin/linux/amd64/kubectl && chmod +x ~/.local/bin/kubectl
curl -sLo ~/.local/bin/minikube https://storage.googleapis.com/minikube/releases/v1.35.0/minikube-linux-amd64 && chmod +x ~/.local/bin/minikube
export PATH="$HOME/.local/bin:$PATH"

# 1) imágenes (o re-build si cambió el código)
docker build -t cardiocare-backend:local ./backend
docker build -t cardiocare-ai:local ./ai

# 2) clúster
minikube start --driver=docker --cpus=2 --memory=3g
minikube image load cardiocare-backend:local cardiocare-ai:local

# 3) desplegar el carril A
kubectl apply -f infra/k8s/
kubectl -n cardiocare get pods -w     # esperar Ready 1/1 x3

# 4) demo
kubectl -n cardiocare port-forward svc/backend 8081:8080 &
curl http://localhost:8081/api/actuator/health
curl -X POST localhost:8081/api/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"admin123"}'

# 5) teardown
minikube delete   # o kubectl delete namespace cardiocare
```

## Decisiones y hallazgos

1. **Deployment+PVC para Postgres** (no StatefulSet): demo local de 1 réplica; la evolución a StatefulSet queda documentada como natural si hubiera réplicas.
2. **Orden de arranque sin `initContainers`:** el backend puede arrancar antes de que Postgres esté Ready y reiniciar (CrashLoopBackOff de una pasada); Kubernetes lo resuelve solo. Se prefirió no añadir `initContainers`/`depends_on` explícito para mantener los manifiestos mínimos — si B lo quiere más pulido, un `initContainer` que espere el puerto 5432 es el cambio de una línea.
3. **Las probes respetan el context-path:** `/api/actuator/health`, no la raíz — un healthcheck mal apuntado dejaría el pod nunca Ready.
4. **El Secret usa `stringData`** para legibilidad en demo; con datos reales: `kubectl -n cardiocare create secret generic cardiocare-secrets --from-literal=...` y el manifiesto del Secret fuera del apply (o sellado con `immutable` desde un repositorio de secrets).
5. **Dos `docker compose`:** `infra/docker/` queda como el de desarrollo (solo db, F0); el de la raíz es el del sistema completo (F7). Distinción documentada para no confundir en la ceremonia.

## Qué falta para cerrar la fase (relevo B)

- Deployment del frontend (requiere su Dockerfile de F7) + **Ingress** con las URLs de federation de los remotes — el punto técnico más interesante según el plan (rutas relativas detrás del Ingress).
- Demo final conjunta siguiendo §25 (criterios de aceptación) con los 5 servicios arriba.
