# Plan de implementación — Carril B (frontend y UX)

**Base:** `development` @ `8947649` (backend A completo F0–F7; contrato `openapi.yaml` v0.5.0).
**Rama:** `feature/fasesB`. **Stack:** Angular 22.3.x + `@angular-architects/native-federation` 22.3.x, Node 24, API Spring Boot en `http://localhost:8080/api`, PostgreSQL 18 (solo vía backend), FastAPI (solo vía proxy del backend).
**Reglas:** `AGENTS.md`, skills `cardiocare-ui` (tokens + responsive fluido) y `cardiocare-federation`.

## Regla de compuerta

Cada fase termina con una **compuerta (gate)**: lista de verificaciones ejecutables. La fase siguiente **no empieza** hasta que todas las verificaciones pasen y el resultado quede en `docs/reportes/fase-bN.md`. Una verificación fallida se corrige dentro de la misma fase.

Compuertas comunes a toda fase B-1…B-8 (además de las propias):

- G-build: `npm run build` de todos los proyectos sin errores ni warnings nuevos.
- G-test: `npm test` verde (tests de la fase presentes: regla de negocio o flujo feliz).
- G-lint: sin `console.log` con datos clínicos; sin `::ng-deep`; sin hex/px mágicos en CSS de componentes.
- G-contrato: ningún endpoint ni campo fuera de `openapi.yaml`.
- G-ui: la vista nueva compone primitives de `shared`, tiene estados carga/error/vacío, y no produce scroll horizontal al redimensionar de 320 px a 1920 px.

## Hallazgos de partida (condicionan el plan)

1. Sin CORS en backend → proxy de desarrollo `/api` → `8080` (en despliegue: mismo origen vía Ingress).
2. Contrato sin `/users`/`/roles` → `remote-admin` limitado; se pide bump a A.
3. Sin endpoint de aceptar/corregir/descartar borrador IA → solo estado en cliente.
4. Sin `GET /care-episodes/{id}` → detalle de episodio vía lista filtrada.
5. Vitales y notas son append-only (la UI no edita). 401 → login; 403 → ocultar/avisar.

## Fases

### B-0 — Fundaciones (F0 relevo + base de F1)
- Workspace Angular 22 en `frontend/` con `apps/shell` (4200) y `apps/remote-clinical` (4201) + `libs/shared`.
- Native Federation dinámico: el shell resuelve remotes por `federation.manifest.json` (URLs por entorno).
- `libs/shared/styles`: `_tokens.css` (tipografía/espacio fluidos con `clamp`, umbrales de contenedor) y `_responsive.css` (primitives).
- Tipos TS generados desde `contracts/openapi.yaml`; proxy dev `/api`.
- **Gate B-0:** build de shell y remote; el shell carga el remote en runtime (verificado en navegador); el remote corre solo en su puerto; una instancia de `@angular/core` (singleton); tokens consumidos por shell y remote sin duplicarse; tipos generados compilan; tests unitarios verdes.

### B-1 — Seguridad de UI (F1 titular)
- Login contra `POST /auth/login`, sesión con signals (`/auth/me`), interceptor JWT (401 → login, 403 → aviso), guards por permiso.
- Los 4 remotes esqueleto (clinical/care/shifts/admin) cargados por federation; menú construido del manifest filtrado por permisos.
- **Gate B-1:** login real contra la API con usuario seed; token inválido → login; usuario sin permiso no ve la opción y recibe 403 manejado; los 4 remotes cargan en el shell y cada uno corre solo; tests de guard/interceptor verdes.

### B-2 — Clinical (F2 relevo)
- Componentes compartidos: tabla↔cards (container query), form-field, badge, estados, paginador.
- Pacientes (lista paginada + búsqueda `q`), detalle con episodios, crear paciente y crear episodio.
- **Gate B-2:** lista y detalle con datos reales del seed; paginación y búsqueda funcionan; crear paciente duplicado muestra el 409; la tabla cambia a cards por ancho de contenedor.

### B-3 — Seguimiento y actividades (F3 titular)
- Vitales (validación con los rangos del contrato, gráfico de tendencia sin librería pesada), notas, actividades con transiciones PENDING→IN_PROGRESS→COMPLETED y filtro `overdue`.
- **Gate B-3:** registrar vitales fuera de rango se bloquea en cliente y en servidor; la nota queda append-only; las actividades vencidas aparecen marcadas; transición inválida muestra el error del backend.

### B-4 — Turnos y SBAR (F4 relevo)
- Remote Shifts: turnos y asignaciones, formulario SBAR (4 campos obligatorios), confirmación de recepción con `handovers:receive`.
- **Gate B-4:** entrega creada y confirmada con usuarios distintos; quien no tiene `handovers:receive` no puede confirmar; pendientes visibles tras la confirmación.

### B-5 — CardioCare AI y alta (F6 relevo)
- UI de borrador IA (badge "generado por IA — pendiente de revisión humana", fuentes citadas, aceptar/corregir/descartar solo en cliente); formulario de alta con `episodes:discharge`.
- **Gate B-5:** con IA caída (`UNAVAILABLE`) la app sigue operando con mensaje claro; el borrador nunca se guarda como nota; alta solo para MEDICO/ADMIN; alta duplicada muestra 409.

### B-6 — Integración E2E (F5 titular)
- Playwright del flujo §14 sobre seed v2; prueba de caída de IA; lista viva de bugs.
- **Gate B-6:** el e2e del flujo completo pasa de forma repetible (3 corridas seguidas) y la lista de bugs críticos está en cero.

### B-7 — Calidad, Docker y CI (F7 titular)
- Dockerfile frontend multi-stage, servicio en `docker-compose.yml`, job `frontend` en CI, limpieza de warnings.
- **Gate B-7:** `docker compose up --build` sirve el sistema completo; CI verde (build + test + lint frontend).

### B-8 — Kubernetes local (F8 relevo)
- Manifiesto frontend + Ingress; `remoteEntry` por URLs absolutas configurables.
- **Gate B-8:** federation resuelve los remotes detrás del Ingress; demo §14 completa en el clúster local.

## Pendientes con el carril A

- ~~Endpoints de usuarios/roles~~ → cerrados en contrato v0.6.0 + admin UI (`docs/reportes/deuda-empalme-cerrada.md`).
- ~~Endpoint aceptar/descartar borrador IA~~ → `POST .../summary/review`.
- CORS / mismo origen: mitigado por proxy dev e Ingress (sin cambio).
- ~~`GET /care-episodes/{id}`~~ → contrato v0.6.1 + backend + `ClinicalApi.getEpisode`.
