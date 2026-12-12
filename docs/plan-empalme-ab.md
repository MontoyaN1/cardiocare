# Plan de empalme — Carril A × Carril B

**Fecha:** 2026-12-12  
**Base A:** `development` @ `d32761f` (PR #4, F8 A)  
**Base B:** `feature/fasesB` @ `5f43e81` (B-0…B-8)  
**Objetivo:** un solo árbol en `development` donde compose + kind + demo §14/§25 pasen sin desfases.

---

## 1. ¿Está implementado el 100 % de las tablas?

**No al 100 % literal.** Sí al **núcleo verificable del MVP** (flujo §14 + criterios §25 con matices). Detalle:

### 1.1 Matriz PLAN_MAESTRO §5 (por dominio A / B)

| Fase | Carril A (backend/datos) | Estado | Carril B (frontend/UX) | Estado |
|------|--------------------------|--------|------------------------|--------|
| **0** | Árbol monorepo, Boot+Flyway+health, compose Postgres, seed borrador, OpenAPI v0 | **Hecho** (`fase-0.md`) | Validar árbol; Angular+Federation hello; tokens/layout | **Hecho** (B-0 + base F0) |
| **1** | Módulo auth + users/roles mínimo, JWT, permisos en endpoints de prueba | **Parcial** — auth/JWT/roles seed sí; **sin CRUD `/users`/`/roles`** | Login UI, interceptor, guards; 4 remotes esqueleto | **Hecho** (B-1) |
| **2** | Pacientes/episodios, paginación, auditoría, seed v1 | **Hecho** | Clinical: lista/detalle/crear; shared tabla↔cards | **Hecho** (B-2) |
| **3** | Vitales, notas, tasks+assignments, OVERDUE, tests | **Parcial** — endpoints y overdue sí; **no rechaza transición inválida** `COMPLETED→PENDING` | Seguimiento + actividades + badges | **Hecho** (B-3; WARN de A) |
| **4** | Shifts, assignments, handovers SBAR + transferencia | **Parcial** — flujo sí; **`receivedBy` no atado al JWT** | Remote Shifts UI SBAR | **Hecho** (B-4; WARN de A) |
| **5** | Bugs API, `discharge_records`, seed v2 | **Parcial** — alta+seed sí; **paso “admin registra usuario” sin API** | E2E §14 Playwright | **Hecho** (B-6; guion adapta sin alta de usuarios) |
| **6** | FastAPI + proxy + registro IA; (IA-2 opcional hecha) | **Parcial** — resumen+caída sí; **aceptar/corregir/descartar solo cliente** (sin endpoint) | UI borrador + fuentes + botones cliente | **Hecho** (B-5) |
| **7** | Dockerfiles backend/ai, compose healthchecks, CI A | **Hecho** (`fase-7.md`) | Dockerfile frontend, job CI, compose completo | **Hecho** (B-7) |
| **8** | Manifiestos Postgres/ai/backend, probes, Secret (minikube) | **Hecho** (`fase-8.md`, PR #4) | Frontend + Ingress + `remoteEntry` absolutas (kind) | **Hecho** (B-8) — **solapa con A en `infra/k8s/`** |

### 1.2 Plan carril B (`docs/plan-carril-b.md`)

| Fase | Gate reportada | Notas |
|------|----------------|-------|
| B-0…B-2 | SUPERADA | — |
| B-3…B-8 | SUPERADA | 1–2 WARN heredados de A (no bloquean gate B) |

Pendientes anotados con A (siguen abiertos): CORS o mismo origen (mitigado por proxy/Ingress); `/users`/`/roles`; endpoint borrador IA; `GET /care-episodes/{id}` opcional.

### 1.3 Veredicto para empalmar

| Pregunta | Respuesta |
|----------|-----------|
| ¿Se puede empalmar y demostrar el sistema íntegro? | **Sí** — gates B-7/B-8 + API A ya lo hicieron por separado. |
| ¿Hay 100 % de cada bullet del plan? | **No** — deuda de contrato/seed listada abajo (§2). |
| ¿Bloquea el merge? | **No**, si se trata como deuda conocida y se unifica K8s (§3). |

---

## 2. Deuda conocida (no inventar endpoints en el empalme sin contrato)

Prioridad **P0** (desfase A↔B o riesgo de merge):

1. **Conflicto `infra/k8s/`** — A: `00-…40-…` + Service `postgres`; B: `db.yaml`/`ai.yaml`/`backend.yaml` + frontend/Ingress/kind. DNS distintos (`postgres` vs `db`), Secret distinto (manifiesto versionado vs generado desde `.env`), `imagePullPolicy` distinto.
2. **Un solo orquestador documentado** — A verificó **minikube**; B verificó **kind**. El empalme debe elegir uno como path oficial del README (el otro como nota).

Prioridad **P1** (contrato / §25 “admin registra usuarios”):

3. Transición inválida de tareas → 400.  
4. `receivedBy` = usuario autenticado.  
5. Seed: usuario `medico1` + usuario sin `handovers:receive`.  
6. (Opcional PR contrato) `/users` CRUD mínimo si se quiere el paso 1 del guion §14 literal.

Prioridad **P2** (nice-to-have):

7. Endpoint aceptar/descartar borrador IA (hoy solo cliente).  
8. `GET /care-episodes/{id}`.  
9. Orden por fecha en listados.

**Regla:** P1/P2 van en PRs de contrato primero (“quien consume, revisa”); el empalme P0 **no** parchea OpenAPI de lado.

---

## 3. Plan de empalme (pasos ejecutables)

### Fase E0 — Congelar y alinear ramas (30–60 min)

1. En `feature/fasesB`: `git fetch origin && git merge origin/development` (o rebase si el equipo lo prefiere; **preferir merge** para conservar historial de gates).
2. Resolver conflictos **solo** en:
   - `infra/k8s/**`
   - `docs/reportes/**` / `PLAN_MAESTRO.md` si chocan estados
   - `docker-compose.yml` / CI si A tocó algo tras el base de B (hoy el diff nuevo es casi solo K8s + reportes F7/F8)
3. No mezclar fixes de negocio P1 en este merge salvo que ya tengan contrato aprobado.

**Hecho cuando:** `git merge` termina; el árbol compila a nivel de “no hay archivos a medias”.

### Fase E1 — Unificar Kubernetes (bloque crítico, 2–4 h)

**Diseño objetivo (un solo kustomize):**

| Recurso | Origen canónico tras empalme |
|---------|------------------------------|
| Namespace | Uno (`cardiocare`) |
| Secret | **No versionar secretos reales**; plantilla `10-secret.example.yaml` + creación desde `.env` (patrón B) *o* Secret demo sellado solo local (patrón A documentado como anti-patrón de prod) — **elegir el de B** (regla dura 8) |
| Postgres | Manifiesto A (`20-postgres`) **pero** Service name acordado: preferir **`db`** (compose ya usa `db`) *o* `postgres` y actualizar compose/backend URL en un solo sitio |
| AI / Backend | Base A (probes `/api/actuator/health`, recursos) + env de B (`AI_SERVICE_BASE_URL`, etc.) |
| Frontend + ConfigMap `PUBLIC_BASE_URL` + Ingress | **Solo B** |
| kind-config / scripts `k8s:up`/`gate:b8` | B, adaptados a nombres finales |
| minikube | Documentar como alternativa: mismos manifiestos + `minikube image load` (sin Ingress host-80 si no aplica) |

Checklist E1:

- [x] Un `kustomization.yaml` que liste **una** copia de cada Deployment/Service.
- [x] `BACKEND_URL` del frontend = FQDN del Service backend en el cluster.
- [x] `DNS_RESOLVER` = IP CoreDNS (kind/minikube).
- [x] Eliminar duplicados (`db.yaml` vs `20-postgres.yaml`, etc.).
- [x] Actualizar `infra/k8s/README.md` + sección K8s del README raíz: un solo guion.

**Hecho cuando:** `kubectl apply -k infra/k8s` deja Ready: db, ai, backend, frontend + Ingress; `curl` health y federation.manifest con URLs absolutas.

### Fase E2 — Empalme compose + CI (1–2 h)

1. Confirmar `docker compose up --build` (raíz) sirve shell+remotes+api (path B-7).
2. Confirmar jobs CI: `backend`, `ai`, `frontend` en el mismo workflow.
3. Ajustar paths/artefactos si el merge movió algo.

**Hecho cuando:** `npm run gate:b7` (o equivalente post-merge) SUPERADA.

### Fase E3 — Pruebas de integridad (obligatorias)

Correr **en este orden** sobre el árbol ya unificado:

| # | Prueba | Comando / evidencia | Criterio |
|---|--------|---------------------|----------|
| T1 | Contrato | parse OpenAPI + tipos FE | sin drift |
| T2 | Backend unit/IT | `./mvnw test` | verde |
| T3 | AI | `pytest` en `ai/` | verde |
| T4 | Frontend unit | `npm test` (todos los proyectos) | verde |
| T5 | Compose E2E §14 | `npm run gate:b7` | SUPERADA (WARN P1 permitidos si documentados) |
| T6 | K8s federation + §14 | `npm run gate:b8` (kind) | SUPERADA |
| T7 | Checklist §25 manual | ver §4 abajo | 7/7 ítems |

Si T5 o T6 fallan por nombres K8s → volver a E1, no “parchear” el E2E.

**Hecho cuando:** T1–T7 OK y se escribe `docs/reportes/empalme-ab.md` con hashes de commit y salidas de gates.

### Fase E4 — Cierre en `development` (ceremonia)

1. PR `feature/fasesB` → `development` (título tipo: `chore: empalme carriles A+B (F0–F8)`).
2. Descripción: matriz §1, deuda P1/P2, resultado T1–T7, nota minikube vs kind.
3. Revisión cruzada: A revisa manifiestos unificados; B revisa que federation/Ingress no regresionó.
4. Merge; tag opcional `mvp-f8-empalme`.
5. Actualizar estados “EN CURSO” → completado en `PLAN_MAESTRO.md` §5 (F1–F8).

---

## 4. Checklist §25 (aceptación final) — guion de prueba conjunta

Usar seed `admin` / `enfermera1` (y `medico1` si P1 ya entró).

1. [x] Shell carga los 4 remotes por Federation; cada remote arranca solo en su puerto (dev) o vía Ingress (K8s).
2. [x] Login JWT; permiso denegado → 403 de backend; UI solo oculta.
3. [x] Paciente + episodio de prueba; vitals + actividades con trazabilidad (usuario/fecha).
4. [x] Entrega SBAR creada y confirmada; pendientes siguen visibles / transferidos.
5. [x] Resumen IA con fuentes + badge pendiente de revisión; con AI escalada a 0 → app usable (`UNAVAILABLE`).
6. [x] Máquina limpia: `docker compose up --build` según README.
7. [x] Sin datos reales; copy de prototipo educativo visible donde aplique.

> Cierre E0–E3 documentado en `docs/reportes/empalme-ab.md` (2026-12-12). **E4 (PR) fuera de alcance** hasta pedirlo.

---

## 5. Orden de trabajo recomendado (dueños)

| Paso | Dueño sugerido | Dependencia |
|------|----------------|-------------|
| E0 merge | B (rama feature) | `development` actualizado |
| E1 K8s unificado | **A titular F8** + B relevo (frontend/Ingress) | E0 |
| E2 compose/CI | B | E0 |
| E3 T1–T7 | Ambos (sesión conjunta 1–2 h) | E1+E2 |
| E4 PR | B abre; A aprueba K8s/backend | E3 verde |
| P1 bugs contrato | A (+ PR OpenAPI si hace falta) | Puede ir **en paralelo** o justo después del merge |

---

## 6. Criterio de “sistema íntegro sin desfases”

Se considera **empalme cerrado** solo si:

1. Un único set de manifiestos K8s aplica sin duplicar Services/Deployments.
2. Compose y K8s usan los **mismos nombres lógicos de servicio** hacia el backend (o están documentados y probados).
3. `gate:b7` y `gate:b8` SUPERADAS en el commit de merge.
4. Checklist §25 firmada en `docs/reportes/empalme-ab.md`.
5. La deuda P1/P2 está listada allí (no escondida); los WARN de gate no cuentan como fallo de empalme si coinciden con esa lista.

**No** se exige cerrar P1/P2 para mergear, salvo que el equipo decida que “admin registra usuario” es bloqueante del guion demo — en ese caso P1.6 pasa a P0 **vía contrato**.
