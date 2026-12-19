# Reporte Fase B-3 — Remote Care: seguimiento y actividades (carril B)

Fecha: 2026-12-10 · Rama: `feature/fasesB` · Plan: `docs/plan-carril-b.md` · Depende de: B-2 (`fase-b2.md`)

## Entregable

- **Inicio de seguimiento** (`/care`): episodios (activos primero) con nombre de paciente si hay `patients:read` y "Paciente #id" si no. Sin `episodes:read` explica la limitación y ofrece las actividades.
- **Seguimiento del episodio** (`/care/episodes/:id`): secciones según permisos (`vitals:read`, `notes:read`, `tasks:read`); si el episodio está cerrado los formularios de escritura desaparecen.
  - **Signos vitales:** formulario con los **6 rangos del contrato** (`data/vital-ranges.ts`, sin imports para que la compuerta los compare con `openapi.yaml`); valida fuera de rango y "al menos una medida" antes de enviar; coma decimal admitida; **gráfico de tendencia SVG propio** (sin librerías, escala al contenedor, descripción accesible) con selector de medida; tabla del más reciente al más antiguo (tabla ↔ tarjetas por contenedor).
  - **Notas de evolución:** *append-only* — sin botones de editar/borrar; la nota en blanco no se envía; lista de la más reciente a la más antigua.
  - **Actividades:** filtros estado y "Solo vencidas" (`overdue`), paginación, marca **Vencida** (fecha pasada y no completada), solo se ofrece la **siguiente** transición válida (Iniciar → Completar), creación con título obligatorio y fecha límite ISO.
- **Actividades de todos los episodios** (`/care/tasks`): solo seguimiento (sin crear), con enlace a cada episodio.
- Errores del servidor: **mensajes fijos por estado**, nunca el cuerpo (regla dura 1). Tras un fallo de transición se vuelve a leer el estado real.
- **Herramientas:** `npm run gate:b3`; `tools/gate-api.mjs` (`careApiChecks`), `vitalRangesCheck` y `knownDeviation` (desviaciones de otro carril visibles como WARN).

## Compuerta B-3 (`npm run gate:b3`) — SUPERADA 39/39 (1 desviación de carril A)

| Grupo | Chequeos | Resultado |
|---|---|---|
| Regresión B-0/B-1/B-2 | build ×5, tests ×6, lint UI (149 archivos), contrato, federation, runtime, API de sesión y clínica | PASS |
| Tests unitarios nuevos | `remote-care` **38** (rangos, gráfico, vitales 8, notas 6, actividades 8, rutas/home/episodio 8) | PASS |
| Rangos UI == contrato | los 6 mínimos/máximos de `RegistroVitalNuevo` coinciden con `vital-ranges.ts` | PASS |
| Vitales fuera de rango en **servidor** | cada medida en `max+1` y `min-1` → 400, y el total de registros no cambia | PASS |
| Vitales: filtro por episodio, episodio inexistente | lista filtrada · 404 `problem+json` | PASS |
| Notas | contenido vacío → 400 · **PUT/PATCH/DELETE** sobre notas y vitales no exitosos y datos idénticos antes/después | PASS |
| Actividades | `overdue=true` devuelve solo vencidas y no completadas (≥1 en el seed) · filtros `status`/`episodeId` · 404 inexistente · 400 sin título | PASS |
| **Transición inválida** `COMPLETED → PENDING` | el backend responde **200** (el contrato exige 400) | **WARN — carril A** |

## Verificación en navegador real (admin, shell + remote care + backend Docker, episodio 4)

| Escenario | Resultado |
|---|---|
| `/care` | 6 episodios, nombres de paciente resueltos, enlace "Actividades de todos los episodios" |
| Vitales `FC = 999` | mensaje "Frecuencia cardíaca: debe estar entre 0 y 300 lpm.", **sin petición**, 3 filas antes y después |
| Vitales 90 / 37,2 / 122/79 | fila nueva al tope (4 filas), formulario vaciado, gráfico con descripción "3 registros, último valor 88 lpm" |
| Nota en blanco / nota válida | error "Escribe el contenido de la nota." / nota nueva al tope; 0 controles de edición en la lista |
| Actividades del episodio | 1 marcada **Vencida**; "Solo vencidas" deja solo esa fila |
| Crear actividad (sin título → error; con título y fecha pasada) | aparece Pendiente + Vencida → **Iniciar** → En curso → **Completar** → Completada, y la marca Vencida desaparece |
| 320 px | sin scroll horizontal (`scrollWidth 305`), campos en 1 columna, gráfico 273 px, tabla en tarjetas |
| 1920 px | 6 campos en una fila, gráfico limitado a 640 px, tabla clásica |

Nota: la captura de pantalla del navegador integrado sigue agotando el tiempo; la verificación visual es por geometría/estilos computados vía CDP.

## Hallazgos para el carril A (no parchados en el cliente)

1. **Transiciones de actividad sin validar (incumple el contrato):** `PATCH /tasks/{id}/status` aceptó `COMPLETED → PENDING` con 200; `openapi.yaml` documenta 400 "Estado fuera del flujo permitido". La UI solo ofrece el siguiente estado válido y está lista para mostrar el 400 con mensaje fijo (probado con mock), pero **el servidor debe imponer el flujo** (regla 3/4: la autorización y las reglas viven en el backend). La compuerta restaura el estado tras la prueba; con `GATE_STRICT=1 npm run gate:b3` este chequeo pasa a ser FAIL hasta que el backend lo corrija.
2. **Listados sin orden por fecha:** `/vital-sign-records` y `/clinical-notes` devuelven por `id`, no por `recordedAt`/`createdAt`. La UI ordena en el cliente, pero con más de 50 registros por episodio vería solo los primeros 50; conviene un orden descendente por fecha (o parámetro `sort`) en el contrato.
3. **Sin `GET /care-episodes/{id}`:** el encabezado del seguimiento busca el episodio dentro de la lista (máx. 100). Con más episodios no lo encontraría.
4. **Nombres de profesionales:** el contrato solo trae `professionalId`; la UI muestra "Profesional #id". Se necesita un endpoint de lectura (nombre/rol) o incluir el nombre en el detalle.
5. **`enfermera1` sin `episodes:read`/`patients:read`:** no puede listar episodios en `/care` (la UI lo explica y ofrece las actividades). Ya anotado en B-1; el rol de enfermería real debería poder abrir sus episodios.
6. Datos ficticios creados en la verificación (episodio 4): 1 registro de vitales, 1 nota y 1 actividad completada. Durante el desarrollo de la compuerta, dos actividades sembradas (ids 3 y 4) fueron alteradas por el hallazgo 1 y **restauradas a COMPLETED**.

## Notas técnicas

- `[maxlength]` no puede combinarse con `[formField]`: el límite lo impone `maxLength` del formulario de señales.
- Los helpers de pruebas (`care.testing.ts`) se duplican respecto a clinical a propósito: un remote no importa código de otro.
