# Reporte Fase 3 — Seguimiento clínico y actividades (parte del relevo A)

**Titular de la fase:** B · **Relevo (esta entrega):** A · **Rama:** `feature/fasesA` · **Estado:** endpoints clínicos verdes

## Qué quedó hecho (carril A)

- **Contrato v0.3.0** (bump minor): `/vital-sign-records`, `/clinical-notes`, tag `clinical` y parámetro `overdue` en `/tasks`. Pendiente el PR para revisión de B (regla dura 3).
- **Signos vitales (`vital-sign-records`)**: POST + GET filtrable por episodio. Cada medida es opcional pero **validada en rango fisiológico** si viene (TA sistólica 20–300, diastólica 10–200, FC 0–300, FR 0–80, SpO2 0–100, temperatura 25–45) → 400 si se sale. `professionalId` queda grabado para trazabilidad (regla de convenciones: registros clínicos con usuario y fecha).
- **Notas clínicas (`clinical-notes`)**: POST + GET por episodio, contenido obligatorio. **Sin endpoints de edición ni borrado por diseño** — las correcciones se documentan con una nota nueva (sin borrados silenciosos).
- **RF-12 — actividades vencidas:** parámetro `overdue=true` en `GET /tasks` (dueDate pasada y aún no COMPLETED) + **job programado cada 5 minutos** (`TasksOverdueJob`) que registra el conteo de vencidas en el log de la aplicación, sin datos clínicos (regla dura 1).
- **Auditoría:** `VITAL_RECORDED` y `NOTE_ADDED` en cada escritura.
- **Seed V12:** permisos `vitals:read/write`, `notes:read/write` para los 4 roles (filtrando solo códigos nuevos — lección de V9), 2 registros vitales demo y 1 nota de evolución del episodio 1.

## Verificación (TDD)

- **RED:** 7/8 fallando (el que espera 404 pasa trivial sin endpoints).
- **GREEN:** `make test` → **29/29** (Fase 2: 9, Fase 4: 11, Fase 3: 8, contexto: 1) contra PostgreSQL real.
- **Smoke punta a punta** (jar real + curl): vitales 201, fuera de rango 400, listado 200 (3 = 2 seed + 1), nota 201, notas 200 (2), `overdue=true` 200 (0 sin vencidas), sin token 401, 0 errores en log.

## Decisiones y hallazgos (para el titular B y la ceremonia de integración)

1. **La regla 7.5 ("las pendientes no desaparecen al cerrar el turno") ya vive en F4:** la confirmación del handover transfiere las PENDING al receptor sin borrarlas. Este módulo agrega la mitad de consulta (RF-12: verlas marcadas/filtrables) y el job de monitoreo.
2. **Hallazgo SQL nuevo (generalizable):** en PostgreSQL, un placeholder **null** enlazado en un predicado `IS FALSE` llega como `bytea` (error) y `NULL IS FALSE` evalúa UNKNOWN — no false. La solución correcta es que el service **nunca pase null** para ese parámetro (normaliza a `Boolean.TRUE.equals(...)`). Se suma al patrón documentado en fase-2 (hallazgo 4): los placeholders en JPQL contra PG exigen inferencia de tipo desde el contexto.
3. **Vitales y notas son append-only por diseño:** sin PATCH/DELETE. La UI de B debe ofrecer "agregar registro", no "editar registro" — si necesita corregir, se agrega un nuevo registro.
4. **El job es de monitoreo, no de escritura:** cada 5 minutos deja el conteo en el log. Si más adelante se quiere notificación o reasignación automática, es un cambio de contrato (PR primero).

## Qué falta para cerrar la fase

- Titular B: vistas de Seguimiento clínico en Remote Clinical (registro de vitals con validaciones, gráfico de tendencia) y Gestión de actividades con badges de estado — primero con fixtures, luego API real.
- Ceremonia de integración: flujo manual completo en la UI con datos reales (30 min conjuntos) y revisión del PR del contrato v0.3.0.
