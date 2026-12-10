# Reporte Fase 2 — Dominio clínico núcleo: pacientes y episodios

**Titular:** A · **Relevo:** B (vistas Clinical — pendiente) · **Rama:** `feature/fasesA` · **Estado:** backend verde, UI pendiente

## Qué quedó hecho (carril A)

- **Login JWT completo** (chunk de Fase 1 adelantado por regla de relevos: Fase 2 depende de login): `auth/` con `JwtService` (jjwt 0.13.0), `AuthService`, `AuthController` (`POST /auth/login`, `GET /auth/me`), `security/JwtAuthFilter` (claims `roles` → `ROLE_*`, `perms` → authorities) y `SecurityConfig` (stateless, `@EnableMethodSecurity`, `@PreAuthorize` por permiso en cada endpoint).
- **Dominio pacientes:** `patients/` con entidad, repositorio (`search` por nombre+apellido+documento, `existsByDocumentNumber`), service, controller (`GET /patients`, `GET /patients/{id}`, `POST /patients`) y DTOs alineados al contrato (`PacienteNuevo` / `PacienteDetalle` / `PaginaPacientes`).
- **Dominio episodios:** `episodes/` con entidad, repositorio (filtros `patientId` + `status`), service, controller (`GET /care-episodes`, `POST /care-episodes`) y DTOs (`EpisodioNuevo` / `EpisodioDetalle` / `PaginaEpisodios`).
- **Auditoría mínima:** `audit/` registra `PATIENT_CREATED` y `EPISODE_CREATED` (usuario, acción, entidad, id, fecha) — sin datos clínicos en el registro.
- **Paginación y errores:** `common/PageResponse` (contrato: content/page/size/totalElements) y `common/ApiExceptionHandler` (ProblemDetail RFC 7807: 404/409/401/400 con `title` y `timestamp`).
- **Migración V5** corrige el formato del hash de admin para el `DelegatingPasswordEncoder`.
- **Validación manual:** `docs/http/fase-2.http` (login → lista → búsqueda → detalle → crear → episodios → sin token 401).

## Verificación (TDD)

- **RED:** 9/9 tests fallando (404, endpoints inexistentes) — verificado antes de escribir código.
- **GREEN:** `make test` → **10/10 verdes** (`Fase2PacientesEpisodiosTest` 9 + contexto 1), contra PostgreSQL real vía MockMvc.
- **Smoke punta a punta** (jar real + curl): health `UP`, login 200 con token, lista 200, búsqueda 200, detalle 200/404, episodios 200/201, sin token 401, 0 errores en log.
- **E2E vía navegador real (Playwright MCP):** mismo flujo ejecutado con `fetch` desde un navegador auténtico (login → lista → búsqueda → detalle → crear episodio → sin token 401) — confirma que la API es consumible tal cual lo hará la UI del relevo B. Guion de referencia guardado en el historial de la sesión; para B queda `docs/http/fase-2.http` como guía de pasos.

## Decisiones y hallazgos (para el relevo B y la ceremonia de integración)

1. **V4 guardó el bcrypt sin prefijo `{bcrypt}`** y el `DelegatingPasswordEncoder` lo rechaza (401 en login). Lo corrigió **V5** (UPDATE que anteponga el prefijo; no se editó la migración aplicada). En una BD nueva el orden V2→V4→V5 produce el estado correcto.
2. **`JWT_SECRET` del `.env` era el placeholder de 25 bytes** — jjwt exige ≥256 bits (HMAC-SHA). Se reemplazó por un secreto aleatorio de 64 bytes en `.env` (local, no versionado). `.env.example` sigue con el placeholder como guía.
3. **MockMvc (Boot 4) no procesa el `context-path`**: los tests usan paths relativos (`/patients`), mientras la URL pública real es `/api/...` — verificada con curl contra el jar. La URL pública la fijan `application.yml` y el contrato.
4. **Patrón `:param IS NULL` en JPQL + PostgreSQL:** con `q` null, PG no infiere el tipo y lanza `function lower(bytea) does not exist` (el 500 llegaba disfrazado de 401 vía forward a `/error`). El service decide: `q` vacío → `findAll`, con valor → `search`. En `care-episodes` el patrón queda porque son igualdades (PG infiere el tipo del contexto), pero si se añaden filtros tipo `LIKE` hay que usar la misma rama del service.
5. **`application.yml` ahora cae a `POSTGRES_USER`/`POSTGRES_PASSWORD`** para que `make run`/`make smoke` funcionen con el `.env` sin variables extra.
6. **`departmentId` del contrato** (`EpisodioNuevo`) no existe aún en el schema v0 (V1); si B lo envía, Jackson lo ignora. Ampliar schema = PR de contrato primero (regla dura 3).

## Qué falta para cerrar la fase

- Carril B: vistas Login → Dashboard → Pacientes → Detalle (Remote Clinical) con estados de carga/error/vacío.
- Ceremonia de integración: UI contra API real (cambiar fixtures por fetch), validar paginado/filtros contra el seed, y revisión conjunta de `contracts/openapi.yaml` frente a lo implementado.
