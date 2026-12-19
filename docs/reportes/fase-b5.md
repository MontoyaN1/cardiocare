# Reporte Fase B-5 — Borrador de IA y alta hospitalaria (carril B)

Fecha: 2026-12-10 · Rama: `feature/fasesB` · Plan: `docs/plan-carril-b.md` · Depende de: B-4 (`fase-b4.md`)

## Entregable

- **Resumen asistido por IA** (remote **care**, `/care/episodes/:id`, solo con `ai:read`): botón "Generar borrador" → `POST /ai/episodes/{id}/summary` (sin cuerpo).
  - Marcado visible **"Generado por IA — pendiente de revisión humana"**, generador y fecha; cada dato muestra su **fuente** (`Signos vitales #12`, `Nota de evolución #3`…); sección sin datos → "Sin información disponible."
  - **Aceptar / Corregir / Descartar solo en cliente**: corregir edita el texto (marca "Corregido", las fuentes no cambian); aceptar solo cambia el marcado a "revisado por ti, no guardado" y recuerda redactar la nota a mano; descartar lo quita. El borrador **no se envía, no se guarda como nota y no usa almacenamiento del navegador**.
  - **IA caída** (`status: UNAVAILABLE`): aviso claro con texto fijo (no se muestra el `message` del servidor); el resto del seguimiento sigue operando. Errores 0/403/404/otros → mensajes fijos.
- **Alta hospitalaria** (remote **clinical**, detalle de paciente): columna "Acciones" y botón "Registrar alta" solo con `episodes:discharge` y solo en episodios **ACTIVE**. Formulario con fecha/hora de egreso (≥ ingreso), instrucciones y seguimiento (≤ 2000, recortados, omitidos si están vacíos), aviso de irreversibilidad y **casilla de confirmación obligatoria**. 201 → aviso y recarga; **409** → "El episodio ya está cerrado o ya tiene un alta registrada." y recarga del estado real; 403/404/0 → mensajes fijos.
- **Herramientas:** `npm run gate:b5`; `aiDischargeApiChecks` en `tools/gate-api.mjs`.

## Compuerta B-5 (`npm run gate:b5`) — SUPERADA 51/51 (2 desviaciones de carril A, heredadas)

| Grupo | Chequeos | Resultado |
|---|---|---|
| Regresión B-0…B-4 | builds, tests, lint UI (169 archivos), contrato, federation, runtime, API sesión/clínica/care/shifts | PASS |
| Tests nuevos | `remote-care` **47** (+ `ai-draft` 7, rutas 2) · `remote-clinical` **29** (+ 6 de alta) | PASS |
| Estático IA | marcado presente; sin `createNote`/`NOTES_URL`/`NotaNueva`/almacenamiento; única escritura = `POST …/summary` sin cuerpo | PASS |
| Estático alta | solo con `episodes:discharge` y episodios activos | PASS |
| API borrador | 200 `OK`/`UNAVAILABLE`, cada dato con `source{table,id}`, **no crea notas** (total de notas igual antes/después) | PASS |
| API permisos IA | sin token 401 · inexistente 404 `problem+json` · `enfermera1` (ai:read) 200 | PASS |
| **Caída de IA real** | `docker stop cc-gate-ai-1` → 200 `UNAVAILABLE` dentro del plazo y `/patients`, `/care-episodes`, `/tasks` siguen 200; el contenedor se restaura y queda healthy | PASS |
| **Alta** (paciente y episodio ficticios propios) | sin token 401 · `enfermera1` 403 y el episodio sigue ACTIVE · `admin` 201 y episodio CLOSED · repetir 409 `problem+json` · inexistente 404 | PASS |
| Heredadas | transición `COMPLETED→PENDING` (B-3) y `receivedBy` ajeno (B-4) | WARN — carril A |

## Notas

- Cada corrida de la compuerta crea un paciente + episodio ficticios cerrados con alta (el alta es irreversible; no se toca el seed).
- "Alta solo para MEDICO/ADMIN": el seed solo trae `admin` (con permiso) y `enfermera1` (sin él); no hay usuario MEDICO sembrado, así que el rol MEDICO no se probó en servidor.
- **Pendiente:** verificación visual en navegador real (320 px / 1920 px) del borrador y del formulario de alta; se hará en la ceremonia de integración / B-6 (E2E).

## Hallazgos para carril A

1. No hay usuario sembrado con rol MEDICO para probar el alta con el rol previsto.
2. Con la IA caída la respuesta tarda unos segundos (timeout del proxy); conviene confirmar que el plazo es el pactado (RNF-12).
3. El contrato no define longitud máxima de `instructions` / `followUp`; la UI limita a 2000 caracteres.
