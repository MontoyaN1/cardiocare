---
name: cardiocare-backend
description: "Trabajar en el monolito modular Spring Boot 4 de CardioCare: agregar módulos, endpoints, migraciones Flyway, seguridad JWT/RBAC, auditoría y seeds ficticios. Usar para cualquier tarea del carril A."
---

# CardioCare — backend Spring Boot 4 (Java 25)

## Flujo obligatorio para agregar un módulo o endpoint

1. **Contrato primero:** define el endpoint en `contracts/openapi.yaml` y somételo a PR para que el otro carril lo revise (regla: quien consume, revisa). Sin contrato aprobado, no hay código.
2. **Migración Flyway:** `V<n>__descripcion.sql` incremental; prohibido editar una migración ya aplicada. Índices para búsquedas por paciente, episodio, fecha y estado (anexo §9.3).
3. **Módulo:** paquete `com.cardiocare.<dominio>` con capas controller / service / repository / entity / dto. Las entidades no salen del módulo; la frontera HTTP usa DTOs con validación de entrada.
4. **Seguridad:** Spring Security + JWT. Cada endpoint declara sus permisos (RBAC por rol; por paciente/episodio cuando aplique, RNF-02). La UI nunca es la barrera.
5. **Auditoría:** escrituras clínicas registran usuario, fecha y hora en `audit_logs`; correcciones auditadas, sin borrados silenciosos del historial confirmado. Timestamps con `TIMESTAMPTZ`.
6. **Reglas de negocio no negociables:** administración de medicamento exige orden válida; actividades PENDING sobreviven al cierre del turno; SBAR registra quién entrega, quién recibe y confirmación; transacciones en operaciones multi-entidad.
7. **Test mínimo antes de cerrar:** regla de negocio o flujo feliz (JUnit + Mockito; integración para repositorios/seguridad). Pruebas manuales con archivos `.http`, no con la UI.

## Datos

- Seed 100% ficticio en `infra/db/seed/` (2–3 pacientes, episodios, profesionales por rol). Si se usa Faker (Python), los perfiles deben calzar con el dataset del frontend para la demo y para evaluar la IA.
- PostgreSQL solo se accede desde este backend; FastAPI jamás recibe credenciales.

## Saludos de contexto útiles

- Si el endpoint alimenta a CardioCare AI: expón además el endpoint de contexto mínimo autorizado, con timeout y fallback en el proxy (RNF-12).
- Si el módulo aparece en el flujo demo §14: mantenlo alineado con el guion; funcionalidades fuera del guion van a "posterior".

Anti-sobreingeniería: sin microservicios, sin abstracciones adelantadas, sin "para después". El MVP del anexo §20 define cuán profundo va cada módulo.

Lectura mínima: contrato del endpoint + paquete `com.cardiocare.<dominio>` + migración tocada. No abrir remotes Angular. Protocolo: `cardiocare-contexto`.
