# Reporte Fase B-4 — Remote Shifts (turnos + entrega SBAR) y Admin acotado (carril B)

Fecha: 2026-12-10 · Rama: `feature/fasesB` · Plan: `docs/plan-carril-b.md` · Depende de: B-3 (`fase-b3.md`)

## Entregable

- **Turnos** (`/shifts`): tarjetas con insignia "En curso", profesionales asignados (`Profesional #id`, "(tú)" para la sesión), creación de turno (`shifts:write`; nombre ≤ 80, fin > inicio, fechas ISO), asignación por id numérico o "Asignarme"; 409 → "Ese profesional ya está asignado a este turno."; paginación.
- **Entregas SBAR** (`/shifts/handovers`): pendientes primero y luego las más recientes, contador de pendientes, filtro por episodio, tarjeta con las 4 secciones (Situación, Antecedentes, Evaluación, Recomendación) y estado Pendiente/Recibida.
- **Nueva entrega** (`/shifts/handovers/new`, `handovers:write`): las 4 secciones **obligatorias** (en blanco o solo espacios se rechazan, ≤ 4000), texto recortado, selector de episodios activos (o id numérico sin `episodes:read`).
- **Confirmar recepción**: botón solo con `handovers:receive` y entrega pendiente; envía `receivedBy` = usuario de la sesión. Tras confirmar se muestran las **actividades pendientes del episodio** (`tasks:read`); las entregas recibidas ofrecen "Ver actividades pendientes del episodio". La lista se recarga siempre para mostrar el estado real. Mensajes fijos por estado (403/404/409), nunca el cuerpo del servidor.
- **Admin acotado** (`/admin`, guard `roles: ['ADMIN']`): sesión, roles y permisos efectivos por módulo, con aviso de que el contrato no define endpoints de usuarios/roles/auditoría (no se inventa nada fuera del contrato).
- **Herramientas:** `npm run gate:b4`; `tools/gate-api.mjs` (`shiftsApiChecks`).

## Compuerta B-4 (`npm run gate:b4`) — SUPERADA 45/45 (2 desviaciones de carril A)

| Grupo | Chequeos | Resultado |
|---|---|---|
| Regresión B-0…B-3 | builds, tests, lint UI (164 archivos), contrato, federation, runtime, API sesión/clínica/care | PASS |
| Tests unitarios nuevos | `remote-shifts` **26** (turnos 7, entregas 9, formulario 6, rutas 4) · `remote-admin` **4** | PASS |
| Turnos API | lista con asignaciones · fin ≤ inicio → 400 · asignación duplicada → 409 `problem+json` | PASS |
| SBAR | falta cualquiera de las 4 secciones (ausente o vacía) → 400 y el total no cambia | PASS |
| Confirmar | sin token → 401 · entrega inexistente → 404 | PASS |
| **Flujo de la compuerta** | `enfermera1` crea la entrega (pendiente); `admin` (otro usuario) la confirma → 200, `receivedBy ≠ deliveredBy`; las actividades pendientes pasan a quedar asignadas al receptor; segunda confirmación → 409 | PASS |
| Identidad de `receivedBy` | admin confirma a nombre de otro usuario: el backend lo **acepta** (200) | **WARN — carril A** |
| Transición de actividad `COMPLETED → PENDING` (heredado de B-3) | el backend responde 200 | **WARN — carril A** |

## Verificación del criterio "quien no tiene `handovers:receive` no puede confirmar"

- **UI:** probado por test unitario (el botón no aparece sin el permiso).
- **Backend:** no se pudo probar contra el servidor, porque **ningún usuario del seed carece de `handovers:receive`**. Queda como hallazgo para carril A.

## Pendiente de esta fase

- Verificación visual en navegador real (320 px / 1920 px) de `/shifts`, `/shifts/handovers`, `/shifts/handovers/new` y `/admin`: **no realizada** en esta pasada; se cubre con los tests y el gate. Conviene hacerla en la ceremonia de integración (usar una entrega nueva: confirmar la del seed la consume).

## Hallazgos para carril A

1. Falta un usuario sembrado **sin** `handovers:receive` para validar el caso negativo en servidor (y, de paso, sin `patients:read`/`episodes:read` ya existe: `enfermera1`).
2. El servidor acepta `receivedBy` distinto del usuario autenticado (el contrato dice que la identidad se verifica en backend).
3. `PATCH` de actividad acepta `COMPLETED → PENDING` (contrato: 400).
4. No existe `GET /shift-handovers/{id}`, ni `GET /care-episodes/{id}`, ni listado de usuarios: la asignación de turnos es por id numérico y no hay nombres de profesionales.
5. Los listados no vienen ordenados por fecha (orden por id).
6. No hay endpoints de administración (usuarios, roles, auditoría) en el contrato; el remote Admin se limita a la sesión.
