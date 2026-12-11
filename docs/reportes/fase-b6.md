# Reporte Fase B-6 — Integración E2E del flujo §14 (carril B)

Fecha: 2026-12-11 · Rama: `feature/fasesB` · Plan: `docs/plan-carril-b.md` · Depende de: B-5 (`fase-b5.md`)

## Entregable

- **Playwright** (`@playwright/test`, usa el **Edge instalado**: no se descargan navegadores). `frontend/playwright.config.ts`, `frontend/e2e/flujo-demo.e2e.ts`; `npm run e2e` y `npm run gate:b6`.
- **Flujo §14 en 8 pasos seriados, con dos sesiones aisladas (admin y enfermera1)** y datos ficticios con sufijo único por corrida:

| Paso | Qué verifica |
|---|---|
| 1 | Admin inicia sesión, ve su panel acotado y crea un turno y se asigna |
| 2 | Se registra un paciente ficticio y se crea su episodio postoperatorio |
| 3 | Enfermería ve sus actividades; **no** entra a `/admin` ni a pacientes (permisos) |
| 4 | Enfermería registra signos vitales (rechazo fuera de rango y alta válida), una nota y una actividad |
| 5 | CardioCare AI: borrador con **fuentes** y marcado "pendiente de revisión humana"; aceptar **no crea notas** (conteo igual tras recargar) |
| 6 | Entrega SBAR por enfermería; **otro usuario** la confirma y ve las actividades pendientes transferidas |
| 7 | **Resiliencia:** `docker stop` del servicio IA → mensaje claro de IA no disponible y la app sigue operando (nota nueva, lista de pacientes); el servicio se restaura siempre (también si falla la prueba) |
| 8 | Alta demostrativa: exige confirmar, cierra el episodio, desaparece la acción y la escritura queda bloqueada |

## Compuerta B-6 (`npm run gate:b6`) — SUPERADA 54/54 (2 desviaciones de carril A heredadas)

| Grupo | Resultado |
|---|---|
| Regresión B-0…B-5 (builds, tests, lint UI, contrato, federation, runtime, API de sesión/clínica/care/shifts/IA/alta) | PASS |
| Lista de bugs críticos (`docs/reportes/bugs-b6.md`) | **0 críticos abiertos** (9 hallazgos medios/bajos) |
| **E2E completo ×3 seguidas** (cada una ≈ 26 s, 8/8 pasos) | PASS · PASS · PASS |
| Servicio IA healthy tras las corridas | PASS |

## Incidencias del entorno y de la compuerta

- El Node portable (`%LOCALAPPDATA%\cc-tools`) ya no existía y el Node instalado (24.14) no cumple el mínimo de Angular 22 (24.15). Se descargó de nuevo Node 24.24.0 verificando el SHA-256 contra `SHASUMS256.txt` de nodejs.org (con aprobación explícita) y se usa solo en la sesión. A documentar en el README (B-7).
- Docker Desktop y los contenedores `cc-gate-*` estaban detenidos; se arrancaron (db, ai, backend) y quedaron *healthy*.
- Chequeo `G-clin-paginacion` (B-2) asumía que la página 1 de tamaño 2 traía "total − 2" elementos; con más de 4 pacientes (los crea el propio E2E) fallaba. Se corrigió a `min(2, total − 2)`; era un defecto del chequeo, no del producto.

## Verificación pendiente

- Verificación visual en navegador real a 320 px / 1920 px de borrador de IA, alta, turnos y entregas (B-4/B-5): el E2E valida comportamiento, no maquetación; se hará en la revisión de calidad (B-7).

## Lista viva de bugs

Ver `docs/reportes/bugs-b6.md`. Los principales para carril A: listados sin orden por fecha (lo nuevo cae en la última página), transición `COMPLETED → PENDING` aceptada, `receivedBy` no verificado contra el usuario autenticado, ausencia de usuario MEDICO y de endpoints de administración/consulta por id.
