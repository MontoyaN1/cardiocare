# Reporte Fase 4 — Turnos y entrega SBAR

**Titular:** A · **Relevo:** B (UI Remote Shifts — pendiente) · **Rama:** `feature/fasesA` · **Estado:** backend verde, UI pendiente

## Qué quedó hecho (carril A)

- **Contrato v0.2.0** (bump minor: endpoints nuevos): `tasks`, `shifts`, `shift-handovers` con schemas y códigos de error. Pendiente el PR para revisión de B (regla dura 3: quien consume, revisa).
- **Modelo de actividades (`tasks/`)** — el plan §6 autoriza a A a avanzar el modelo de tasks en paralelo con F3, y el handover lo necesita (matriz §6: F4 requiere que existan actividades). Incluye `task_assignments` como historial: la última fila por task es la asignación vigente, y transferir crea fila nueva sin borrar la previa (regla 7.5: "las pendientes no desaparecen").
- **Turnos (`shifts/`)**: CRUD mínimo con `shift_assignments` (un turno admite varios profesionales; único por turno+usuario → 409 si duplica).
- **Entregas SBAR (`handovers/`)**: `POST /shift-handovers` registra el borrador con las 4 secciones obligatorias (S/B/A/R) y `POST /shift-handovers/{id}/confirm` confirma la recepción y **transfiere en una sola transacción** las actividades PENDING del episodio al profesional que recibe, auditando `HANDOVER_CONFIRMED`.
- **Seguridad:** permiso propio `handovers:receive` para confirmar recepción, distinto de `handovers:write` (riesgo documentado de F4 en el plan). Admin lo obtiene todo; Jefe de Enfermería todo lo de F4; Enfermero sin `shifts:write`; Médico solo tasks + lectura de handovers.
- **Seed V9:** permisos nuevos, segundo profesional ficticio (`enfermera1` / BCrypt real), 3 actividades demo del episodio 1 (2 PENDING + 1 COMPLETED) y un turno demo con ambos asignados.
- **Validación manual:** `docs/http/fase-4.http`.

## Verificación (TDD)

- **RED:** 9/11 fallando (los 2 que esperan 404 pasan trivial sin endpoints — mismo patrón aceptado en F2).
- **GREEN:** `make test` → **21/21** (Fase 2: 9, Fase 4: 11, contexto: 1) contra PostgreSQL real.
- **Smoke punta a punta** (jar real + curl): health 200; task 201 PENDING; turno 201; asignación 201/409 duplicado; handover 201 → confirm 200 → re-confirm 409; sin token 401; 0 errores en log.

## Decisiones y hallazgos (para el relevo B y la ceremonia de integración)

1. **Orden invertido y justificado:** el modelo de tasks se construyó antes de shifts/handovers porque el traslado de pendientes (el corazón del handover) depende de él. `vital_sign_records` y `clinical_notes` NO están aquí — son la parte restante del relevo A en F3 y se coordinan con B.
2. **`received_at NULL` ES el estado del handover** (pendiente de confirmación); no se agregó columna de estado redundante. Re-confirmar → 409.
3. **El traslado es transaccional y preserva historial:** cada pendiente del episodio recibe una fila nueva de `task_assignments` para `received_by`; nunca se borran ni editan asignaciones previas.
4. **V9 primero rompió:** el patrón del seed v0 (cross join → ADMIN obtiene todos los permisos) duplicaba filas existentes de `role_permissions`. Se corrigió filtrando solo los códigos nuevos. Lección: ese patrón solo es seguro en tabla vacía.
5. **`@AssertTrue` en records exige convención de getter:** `horarioCoherente()` package-private NO se validaba (llegaba el CHECK de BD → 500); renombrado a `public isHorarioCoherente()` → 400 correcto.
6. **Enums inválidos en JSON** (ej. `status: "EXPLOTA"`) llegaban como 500: `ApiExceptionHandler` ahora mapea `HttpMessageNotReadableException` → 400.
7. **Campos del spec pospuestos con conocimiento:** `department_id` (episodios) y `medical_order_id` (tasks) quedan para el MVP ampliado; la UI puede enviarlos y Jackson los ignora, pero ampliar el schema = PR de contrato primero.

## Qué falta para cerrar la fase

- Relevo B: UI Remote Shifts (turnos, pendientes con badges de estado, entrega SBAR guiada) primero con fixtures, luego API real.
- Ceremonia de integración: demo del handover completo UI→BD→UI y revisión del PR del contrato v0.2.0.
- Parte restante del relevo A en F3 (coordinar con B): endpoints de `vital_sign_records` y `clinical_notes`, job OVERDUE y sus tests de reglas.
