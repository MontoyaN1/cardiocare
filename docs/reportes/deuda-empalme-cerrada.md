# Cierre de deuda del empalme A×B

Fecha: 2026-12-12 · Rama: `feature/fasesB` · Contrato: `openapi.yaml` **v0.6.0**

## Qué se cerró

| Deuda | Solución |
|-------|----------|
| Transición `COMPLETED→PENDING` | `Task.transitionTo` solo permite PENDING→IN_PROGRESS→COMPLETED; resto **400** problem+json |
| `receivedBy` ≠ JWT | `HandoverService.confirm` exige igualdad; **400** |
| Admin usuarios/roles | `GET/POST /users`, `GET /roles` + permisos `users:read/write` (ADMIN) |
| Revisión borrador IA | `POST /ai/episodes/{id}/summary/review` (ACCEPTED/CORRECTED/DISCARDED); tabla `ai_draft_reviews`; **no crea notas** |
| Seed médico / sin receive | `medico1` / `medico123` (rol MEDICO, sin `handovers:receive`) — migración **V16** |

## Verificación

- Backend `mvnw test`: verde (incluye `AdminUsersTest`, transiciones y SBAR identidad).
- Frontend: `remote-admin` 5/5, `remote-care` 47/47.
- Gates: los WARN `G-care-tareas-transicion` y `G-shifts-identidad` pasan a **PASS**; nuevos `G-api-users-admin`, `G-shifts-sin-receive`, `G-ai-revision`.

## UI

- Admin lista usuarios y permite alta ficticia.
- Care registra la decisión humana al aceptar/corregir/descartar el borrador.
