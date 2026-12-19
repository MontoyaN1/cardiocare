# Reporte Fase B-1 — Seguridad de UI (carril B)

Fecha: 2026-12-10 · Rama: `feature/fasesB` · Plan: `docs/plan-carril-b.md` · Depende de: B-0 (`fase-b0.md`)

## Entregable

- **Sesión en `libs/shared` (singleton compartido por shell y remotes):** `SessionStore` (signals, JWT en `sessionStorage`, expiración), `AuthService` (`POST /auth/login`, `GET /auth/me`, logout), `authInterceptor`, guards (`authGuard`, `guestGuard`, `permissionGuard`, `permissionMatch`), `allowsAccess`/`safeReturnUrl`, `NoticeService` (avisos genéricos).
- **Interceptor:** agrega `Bearer` solo a `/api/**` (nunca al login ni a otros orígenes); `401` → cierra sesión, aviso y login con `returnUrl`; `403` → aviso, sesión intacta. Los mensajes son fijos: nunca se muestra ni registra el cuerpo del error (regla dura 1).
- **Shell:** página de login con **Signal Forms** (`form`, `required`, `submit`, `[formField]`), menú construido de `manifest ∩ catálogo ∩ permisos de la sesión`, cabecera con usuario y "Salir", rutas de remotes protegidas con `canMatch`.
- **4 remotes esqueleto** (`clinical` 4201, `care` 4202, `shifts` 4203, `admin` 4204), cada uno expone `./Routes` y corre solo. Visibilidad: clinical = `patients:read|episodes:read`; care = `vitals:read|notes:read|tasks:read|ai:read`; shifts = `shifts:read|handovers:read`; admin = rol `ADMIN`.
- **Estilos:** `_controls.css` (botón, campo, alerta) en `libs/shared/styles`, fluido y con objetivos táctiles por token.
- **Herramientas:** `npm run gate:b1`, `npm run start:all` (shell + 4 remotes con un comando).

## Compuerta B-1 (`npm run gate:b1`) — SUPERADA 22/22

Incluye la regresión de B-0 ampliada a los 4 remotes.

| Grupo | Chequeos | Resultado |
|---|---|---|
| Build | shell + 4 remotes | PASS |
| Tests unitarios | shell 22, shared 35, cada remote 2 (6 proyectos) | PASS |
| Lint UI | 112 archivos | PASS |
| Contrato | tipos TS idénticos a regenerar desde `openapi.yaml` | PASS |
| Federation | cada `remoteEntry` expone `./Routes`; `@angular/core` y `@cardiocare/shared` singleton; misma versión de core; manifest con puertos correctos | PASS |
| Runtime | shell y cada remote en modo independiente sirven app; el manifest resuelve cada `remoteEntry` vivo | PASS |
| **API real** (vía proxy 4200 → 8080) | proxy → actuator UP · login admin 200 con token/rol/permisos · credenciales malas 401 · `/auth/me` con token · token basura y sin token 401 · `enfermera1` sin `patients:read` recibe **403 `application/problem+json`** | PASS |

## Verificación en navegador real (flujo de usuario)

| Escenario | Resultado |
|---|---|
| `/clinical` sin sesión | redirige a `/login?returnUrl=%2Fclinical`, sin menú |
| Contraseña incorrecta | mensaje fijo "Usuario o contraseña incorrectos.", contraseña **vaciada en el DOM**, sin sesión, botón reactivado |
| Login `enfermera1` (ENFERMERO) | menú **Inicio · Cuidado · Turnos** (sin Clínico ni Administración); `returnUrl=/clinical` sin permiso → vuelve al inicio |
| URL directa `/admin` como enfermera | aviso "No tienes permiso…", vuelve al inicio y **no se descarga el código del remote** (solo su `remoteEntry.json`) |
| `/care`, `/shifts` como enfermera | cargan `remote-care` / `remote-shifts` |
| Token corrupto + recarga | `/auth/me` → 401 → sesión borrada, aviso "Tu sesión terminó", login con `returnUrl=%2Fcare` |
| Login `admin` con `returnUrl=/admin` | entra a `/admin`; menú con los 4 módulos |
| Logout | vuelve a `/login`, `sessionStorage` vacío |
| Fluidez 320 px y 1920 px | sin scroll horizontal; 320 px: nav arriba a ancho completo; 1920 px: nav lateral de 256 px (container query); login: tarjeta 288 px a 320 px |

## Defectos hallados durante la verificación (corregidos)

1. **`canActivate` descargaba el remote denegado.** Angular resuelve `loadChildren` antes de `canActivate`. Se cambió a `canMatch` (`permissionMatch`), con test que exige `canMatch` y prohíbe `canActivate` en rutas de remotes. Regla añadida a la skill `cardiocare-federation`.
2. Tras un login fallido aparecía además "Ingresa tu contraseña" (campo tocado y vacío). Se resetea el estado del campo.
3. El `returnUrl` tras un 401 en el arranque quedaba en `/`; ahora usa la navegación en curso (`/care`).

## Hallazgos para el carril A (no se modificó nada de su carril)

- **`docker-compose.yml` (raíz, Fase 7) no arranca con `postgres:18`:** monta el volumen en `/var/lib/postgresql/data` y la imagen lo rechaza (incluso con volumen nuevo). `infra/docker/docker-compose.yml` sí monta en `/var/lib/postgresql`. Para validar se usó un override temporal fuera del repo. Corrección propuesta: `cardiocare_pgdata:/var/lib/postgresql`.
- `POST /shifts` y `POST /patients` con cuerpo vacío devuelven **400 (validación) antes de 403** para un usuario sin permiso; no es fuga de datos, pero conviene saberlo al diseñar mensajes en la UI.
- `enfermera1` no tiene `patients:read` ni `episodes:read`: el módulo Clínico queda oculto para ese rol. Si el flujo §14 espera que enfermería consulte pacientes, falta un permiso en el seed.
- Ya listados en `plan-carril-b.md`: CORS fuera del proxy dev, endpoints admin de usuarios/roles, accept/discard de borrador IA, `GET /care-episodes/{id}`.

## Notas

- El JWT vive en `sessionStorage` (decisión de prototipo local; se pierde al cerrar la pestaña).
- Entorno de la verificación: stack `docker compose -p cc-gate` (db + ai + backend) con un `.env` local de secretos aleatorios (ignorado por git). Se dejó el volumen `cadiobascular_cardiocare_pgdata` preexistente intacto.
- La limpieza del `<input>` tras el 401 solo se puede comprobar en navegador (jsdom no sincroniza el DOM de Signal Forms); se verificó en el navegador real. Se automatizará con Playwright en B-6.
