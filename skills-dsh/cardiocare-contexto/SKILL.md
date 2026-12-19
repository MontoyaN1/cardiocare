---
name: cardiocare-contexto
description: "Protocolo de contexto mínimo para CardioCare: qué leer, qué no leer, qué enviar al agente/herramientas y qué preguntar. Usar SIEMPRE al iniciar una tarea, al abrir archivos, al invocar otras skills, o cuando el usuario pida ahorro de tokens, alcance acotado, o 'solo lo necesario'."
---

# CardioCare — contexto mínimo (token economy)

Objetivo: resolver la tarea con el **menor contexto suficiente**. Cada archivo leído, cada skill abierta y cada pregunta al usuario cuestan tokens.

## 1. Arranque obligatorio (≤ 30 s de decisión)

Antes de leer código o la espec larga, responde en silencio estas 4 preguntas:

| # | Pregunta | Si no sabes |
|---|----------|-------------|
| 1 | ¿Qué **fase** del `PLAN_MAESTRO` afecta? | Lee solo §4.2 + la sección de esa fase (no el archivo entero). |
| 2 | ¿Qué **carril** soy (A/B) y soy **titular o relevo**? | Usa `/carril` o skill `cardiocare-proyecto`. |
| 3 | ¿Qué **artefacto** manda? (`openapi`, remote X, módulo Java Y, `ai/`) | Abre solo ese path. |
| 4 | ¿Qué skill de dominio aplica? | Abre **una** skill de dominio (+ esta si hace falta). |

Checkpoint: si no puedes nombrar fase + carril + artefacto, **pregunta una sola cosa** al usuario antes de escanear el repo.

## 2. Presupuesto de lectura

| Acción | Límite por turno de trabajo |
|--------|------------------------------|
| Skills de dominio abiertas | **1** (máx. 2 si hay cruce contrato↔código) |
| Archivos leídos completos | **≤ 5** salvo diff ya acotado |
| Preferir | `Grep` / `Glob` / `Read` con `offset`+`limit` |
| Prohibido por defecto | Volcar `docs/espec_estructurada.txt` entero; releer `PLAN_MAESTRO.md` completo si ya conoces la fase |
| Especificación | Solo el § citado (p. ej. §14, §17, §21) vía grep/offset |

**Mapa tarea → lectura mínima**

| Tipo de tarea | Abrir | No abrir |
|---------------|-------|----------|
| Alcance / fase / carril | `cardiocare-proyecto`, §fase en plan | backend + frontend juntos |
| Federation / remote / shared deps | `cardiocare-federation` + paths `frontend/apps/<app>` | `backend/`, `ai/` |
| CSS / layout / responsive / tokens UI | `cardiocare-ui` + `frontend/libs/shared` + componente tocado | espec §BD, Flyway |
| Endpoint / Flyway / JWT | `cardiocare-backend` + módulo `com.cardiocare.<x>` + contrato del endpoint | remotes Angular |
| Contrato OpenAPI | rule contrato + diff del yaml | implementar UI y backend en el mismo paso |
| IA / proxy / contexto clínico | `cardiocare-ia` + proxy backend acotado | seeds completos, UI remota no relacionada |
| Demo / aceptación | `cardiocare-demo-flujo` | reescribir arquitectura |

## 3. Qué enviar (contexto saliente)

Al llamar herramientas, subagentes o al resumir para el usuario:

1. **Incluir:** fase, carril, paths exactos, constraint duro relevante (1 línea), diff o snippet acotado.
2. **Excluir:** historial irrelevante, archivos de otro carril, seeds completos, OpenAPI entero, PLAN entero.
3. **Subagente / Task:** brief de ≤ 15 líneas con objetivo, paths, “no tocar”, criterio de hecho.
4. **IA de producto (FastAPI):** dominio distinto — contexto clínico **mínimo autorizado** (skill `cardiocare-ia`); no mezclar con este protocolo de agente.

## 4. Qué pedir (preguntas al usuario)

Pregunta **solo** si bloquea el siguiente paso físico. Máximo **1 pregunta** por bloqueo; opciones concretas > pregunta abierta.

| Preguntar | No preguntar |
|-----------|--------------|
| Fase/carril ambiguos y cambia el entregable | Preferencias de estilo ya fijadas en rules |
| ¿Titular o relevo? si redefine liderazgo | Confirmación de reglas duras ya en `AGENTS.md` |
| Breaking change de contrato (major) | “¿Leeo todo el plan?” — decide con §fase |

## 5. Anti-patrones (fallar aquí = skill rota)

- Abrir las 5 skills “por si acaso”.
- Leer `espec_estructurada.txt` de punta a punta para un bug de CSS.
- Tocar el carril contrario “ya que estoy”.
- Re-pegar reglas de `AGENTS.md` en cada respuesta.
- Pedir al usuario datos que están en el reporte de fase (`docs/reportes/`).

## 6. Cierre de turno

Antes de terminar: ¿cada archivo que abrí justificó un cambio o una decisión? Si no, anota el desperdicio y no lo repitas en el siguiente turno.
