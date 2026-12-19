# CardioCare — Plan Maestro de Implementación

**Proyecto:** prototipo educativo de gestión del cuidado postoperatorio cardiovascular (datos 100 % ficticios).
**Equipo:** 2 personas en carriles independientes, con **relevos intercalados por fase** (§4.2).
**Fuente de alcance:** `docs/espec_estructurada.txt` §17–27 (anexo, prevalece) y flujo demo §14. Criterios de aceptación §25.
**Versión:** 1.1 — 2026-12-07. Cambios: reparto de fases por relevos intercalados y estructura de carpetas explícita en la Fase 0.

---

## 1. Objetivo y alcance

Construir un prototipo funcional de punta a punta que demuestre: microfrontends Angular con Federation, backend modular Spring Boot, PostgreSQL con migraciones, servicio de IA asistida con revisión humana, y despliegue local con Docker y Kubernetes.

**MVP imprescindible:** Shell + 4 Remotes con Federation · autenticación JWT · roles y permisos · pacientes ficticios · episodios postoperatorios · signos vitales · actividades asistenciales · entrega de turno SBAR · auditoría básica.

**MVP ampliado (después del núcleo):** órdenes médicas y administración de medicamentos · paneles por rol · asistente de contexto clínico con IA (borrador con fuentes).

**Posterior / fuera de alcance:** alta hospitalaria completa, detección de tendencias con reglas clínicas, reportes avanzados, escalabilidad real, integración con sistemas hospitalarios, uso con datos reales.

**Brújula de alcance:** el flujo demo §14 (registrar → paciente → episodio → signos vitales → medicamentos → actividades → SBAR → alta → cierre). Si una tarea no acerca a ese flujo, no va en esta iteración.

## 2. Supuestos

- 2 personas, ~15 h/semana cada una, **aprendiendo** el stack (no expertos).
- Duración del núcleo: **~21–22 semanas** (≈ 5,5 meses). Con MVP ampliado: ~26 semanas.
- Todo corre en equipo local. Sin dominio, sin servidor público, sin datos reales.
- El prototipo **no** se presenta como sistema de producción ni toma decisiones clínicas.

## 3. Decisiones estructurales

| # | Decisión | Razón |
|---|----------|-------|
| D1 | **Monorepo único con estructura canónica** — creada una sola vez en la Fase 0 (árbol completo en §4.1): `contracts/`, `backend/`, `frontend/apps/{shell,remote-*}` + `frontend/libs/shared`, `ai/`, `infra/{db,docker,k8s}`, `docs/`, `.github/workflows/` | Un clon, PRs visibles para ambos, CI simple. Multirepo duplicaría el esfuerzo de coordinación que justamente queremos evitar. Crear la estructura al inicio evita gastar semanas de fases productivas reorganizando carpetas. |
| D2 | **Native Federation** (`@angular-architects/native-federation` 22.x, esbuild) | El plugin webpack `module-federation` no aplica a Angular 22. Native Federation usa estándares web y delega en el builder oficial. |
| D3 | **Contrato API-first:** `contracts/openapi.yaml` versionado es el único artefacto compartido. Cambio de contrato = PR que revisa el otro carril + bump de versión (minor/major). | Es el mecanismo que hace posible trabajar sin bloquearse: cada carril depende del archivo, no de la persona. |
| D4 | **Datos ficticios versionados:** seed SQL en Flyway (`infra/db/seed/`) + generación con Faker (Python) opcional. Los fixtures del frontend se derivan del mismo perfil de datos. | Misma "historia clínica ficticia" para demos de ambos carriles y para la evaluación de la IA. |
| D5 | **IA sin LLM primero.** Fase IA-1: resumen determinista por plantillas que cita registros fuente. IA-2 (opcional): LLM local vía Ollama. **Nunca** enviar datos a servicios externos. | IA-1 enseña la integración completa sin coste ni riesgo; IA-2 agrega valor sin depender de red ni de claves. |
| D6 | **CI con GitHub Actions, jobs filtrados por carpeta** (`backend/**`, `frontend/**`, `ai/**`). | Cada carril rompe solo su job; el verde de CI es el semáforo de integración continua sin ceremonias. |

## 4. Mapa de carriles, estructura y relevos

| | Persona A (Backend & Datos) | Persona B (Frontend & UX) |
|---|---|---|
| **Posee** | Spring Boot 4, módulos JPA, Flyway, seguridad JWT/RBAC, servicio FastAPI, Dockerfile backend/ai, seed SQL, Docker Compose | Shell + 4 Remotes Angular, Native Federation, diseño/UX, fixtures y mocks, tests e2e, Dockerfile frontend |
| **Valida su trabajo con** | peticiones HTTP (archivos `.http`/Bruno) y tests JUnit | fixtures TS generados desde `openapi.yaml` + servidor de mocks ligero |

**Compartido (y cómo se decide):**
- `contracts/openapi.yaml` — cualquiera propone el cambio; lo aprueba el otro en PR. Regla: *quien consume, revisa*.
- `infra/docker-compose.yml` — lo mantiene A; B abre issues si le falta algo.
- `README.md` — cada quien documenta su sección al cerrar fase.
- `AGENTS.md` / `.cursor/rules/` — convenciones; cambio por consenso en la sesión semanal.

**Reglas de independencia (las 4 de la casa):**
1. B **nunca espera** a A: consume fixtures derivados del contrato. Si falta un endpoint en el contrato, se agrega al contrato primero, no se espera el backend.
2. A **nunca espera** a B: valida con `.http` y tests; la UI no es su criterio de avance.
3. **Máximo 1 ceremonia de integración por fase**, al cierre (ver cada fase). El resto del tiempo, cero dependencias.
4. Un carril nunca toca el código del otro salvo emergencia acordada; si ocurre, se anota en el reporte de la fase.

### 4.1 Estructura de carpetas del proyecto (se crea en la Fase 0)

Árbol canónico, creado una vez por el titular de la Fase 0 (A) y validado por B. Ninguna fase posterior reorganiza carpetas; una carpeta nueva se propone en PR y la aprueba el otro.

```text
cardiocare/
├── contracts/                     # openapi.yaml (único artefacto compartido) + ejemplos por endpoint
├── backend/                       # Spring Boot 4 / Java 25; paquetes com.cardiocare.*
│   └── src/main/resources/db/migration/   # migraciones Flyway versionadas
├── frontend/                      # workspace Angular 22 con Native Federation
│   ├── apps/
│   │   ├── shell/                 # Host, puerto 4200
│   │   ├── remote-clinical/       # 4201
│   │   ├── remote-care/           # 4202
│   │   ├── remote-shifts/         # 4203
│   │   └── remote-admin/          # 4204
│   └── libs/shared/               # componentes, modelos y pipes reutilizables
├── ai/                            # servicio FastAPI (sin credenciales de BD)
├── infra/
│   ├── db/seed/                   # seeds ficticios versionados (D4)
│   ├── docker/                    # Dockerfiles y docker-compose.yml
│   └── k8s/                       # manifiestos de la Fase 8
├── docs/                          # guion de demo, decisiones, reportes de fase
├── .github/workflows/             # CI por carpeta (D6)
├── AGENTS.md                      # reglas del proyecto (las leen DSH y Cursor)
├── .cursor/                       # rules (*.mdc) y commands de Cursor
└── README.md                      # cómo levantar todo; cada carril documenta su sección
```

Nombres de apps, puertos y paquetes quedan fijos desde la Fase 0: los contratos de federation y la CI dejan de cambiar.

### 4.2 Reparto de fases por relevos intercalados

Cada fase tiene **un titular** (dueño del entregable) y **un relevo** (apoyo bajo su dirección). La titularidad alterna fase a fase:

| Fase | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|---|
| **Titular** | A | B | A | B | A | B | A | B | A |
| **Relevo** | B | A | B | A | B | A | B | A | B |

- **Titular:** lidera la fase, ejecuta las tareas de su dominio más coordinación, demo y verificación del entregable (~60 % del trabajo), y responde por el resultado.
- **Relevo:** ejecuta las tareas del dominio opuesto bajo el liderazgo del titular (~40 %) y revisa los PRs del titular.
- La alternancia A→B→A reparte entre los dos el liderazgo de backend, frontend, IA, Docker y Kubernetes: al terminar, ambos han tocado todo el stack y cada uno lideró la mitad de las fases.
- Las tareas de cada fase siguen listadas por dominio ("Carril A" = backend/datos, "Carril B" = frontend/UX); titular y relevo solo definen quién lidera y quién apoya esa fase.

## 5. Fases

> Cada fase termina con un **entregable verificable**: algo que se puede demostrar ejecutando comandos del README. Si el proyecto se detuviera al final de cualquier fase, queda algo coherente y funcional.

### Fase 0 — Preparación, estructura de carpetas y contrato API (2 semanas) ✅ COMPLETADA
- **Objetivo:** estructura de carpetas del monorepo creada y el contrato v0 escrito a cuatro manos.
- **Titular A** (crea el árbol §4.1, esqueleto backend, docker-compose); **relevo B** (valida el árbol y monta el workspace Angular dentro de él).
- **Entregable verificable:** estructura de carpetas completa según §4.1; `docker compose up` levanta PostgreSQL; shell Angular sirve "hello world" con Federation; `contracts/openapi.yaml` v0 (auth + pacientes + episodios) revisado y aprobado por ambos.
- **Carril A:** crear la estructura de carpetas completa del monorepo según §4.1 (con `.gitkeep` y README mínimo por carpeta, `.gitignore` y `.env.example`); luego esqueleto Spring Boot 4 + Flyway + `/actuator/health`; docker-compose con Postgres; borrador de seed ficticio (2 pacientes, 3 episodios).
- **Carril B:** validar el árbol propuesto por A (vía PR, no en reuniones) y poblar el subárbol `frontend/`: workspace Angular 22 + Native Federation (shell + `remote-clinical` demo en 4200/4201); convenciones de UI (tokens, layout base, OnPush + signals).
- **Integración (única sesión conjunta de decisión, ~2 h):** recorrer juntos la estructura de carpetas, el tamaño de las fases y el contrato línea por línea.
- **Riesgos:** versión de Native Federation incompatible con la Angular instalada → fijar versiones probadas en `package.json` y documentar en README (el propio anexo §17.4 lo exige). Mitigación: probar el "hello world" en la semana 1, no al final. Discusión interminable sobre carpetas → propone A, objeta B solo con PR concreto; decisión en la sesión conjunta y se congela.

### Fase 1 — Federation real + esqueleto de seguridad (3 semanas) ✅ COMPLETADA
- **Objetivo:** los dos mundos avanzan en paralelo: federation funcionando de verdad y login JWT vivo.
- **Titular B** (federation, login UI, navegación por roles); **relevo A** (módulo auth backend).
- **Entregable verificable:** shell carga un remote en runtime (carga dinámica) y navega entre rutas; `POST /auth/login` devuelve JWT y `GET /auth/me` resuelve roles, probado con `.http`.
- **Carril A:** módulo `auth` + `users/roles` mínimo (usuarios seed con roles fijos); filtro JWT; autorización por permisos en endpoints de prueba; estructura de paquetes `com.cardiocare.*`.
- **Carril B:** shell con login UI, interceptor, guards por permiso; los 4 Remotes esqueleto (Clinical, Care, Shifts, Admin) cargados por federation; navegación según rol.
- **Integración:** B conecta el login UI al endpoint real de A (media sesión). El resto: B usa mock de auth.
- **Riesgos:** shared dependencies de Angular mal declaradas (doble instancia de `@angular/core`) → checklist de singleton en la configuración federation; sesión larga de debugging compartida solo si ambos están bloqueados.

### Fase 2 — Dominio clínico núcleo: pacientes y episodios (3 semanas) ✅ COMPLETADA
- **Objetivo:** primer ciclo completo contrato → backend → UI.
- **Titular A** (entidades, endpoints, migraciones, auditoría); **relevo B** (vistas Clinical, primero con fixtures).
- **Entregable verificable:** desde la UI, un usuario autorizado ve la lista de pacientes ficticios, abre el detalle con su episodio, y crea un episodio nuevo; los datos vienen de PostgreSQL.
- **Carril A:** entidades JPA + repositorios + endpoints `patients` y `care_episodes` (con paginación y filtros básicos); migraciones Flyway; auditoría mínima en escritura (`audit_logs`); seed v1.
- **Carril B:** vistas Login→Dashboard→Pacientes→Detalle del paciente (Remotes Clinical); estados de carga/error/vacío; tablas y formularios reutilizables (la librería interna `shared/` del shell).
- **Integración:** se cambia el mock de pacientes por la API real; se valida paginado y filtros contra el seed.
- **Riesgos:** el contrato v0 no calza con lo que la UI necesita (campos, formatos de fecha) → corregir contrato en PR, regenerar fixtures; NO parchear de lado. Es el ensayo general del mecanismo D3.

### Fase 3 — Seguimiento clínico y actividades (3 semanas) ✅ COMPLETADA
- **Objetivo:** el corazón asistencial: vitals, notas, tareas con estados.
- **Titular B** (UI de seguimiento y actividades); **relevo A** (endpoints vitals/notes/tasks).
- **Entregable verificable:** se registran signos vitales y notas en un episodio; se crean/actualizan actividades (PENDING → IN_PROGRESS → COMPLETED); las vencidas aparecen marcadas; todo queda en auditoría.
- **Carril A:** endpoints `vital_sign_records`, `clinical_notes`, `tasks` (con `task_assignments`), regla "las pendientes no desaparecen al cerrar el turno"; job simple de OVERDUE; tests de integración de las reglas.
- **Carril B:** vista Seguimiento clínico (registro de vitals con validaciones, gráfico simple de tendencia) en Remote Clinical; vista Gestión de actividades en Remote Care; componente de badges de estado.
- **Integración:** flujo manual completo en la UI con datos reales (30 min conjuntos).
- **Riesgos:** sobrediseño de gráficos o de "planes de cuidado" → recortar a lo imprescindible; care_plans queda para después (anexo §20 lo saca del MVP).

### Fase 4 — Turnos y entrega SBAR (2,5 semanas) ✅ COMPLETADA
- **Objetivo:** continuidad del cuidado entre turnos.
- **Titular A** (turnos, handovers, transacción de pendientes); **relevo B** (Remote Shifts UI).
- **Entregable verificable:** se registra una entrega de turno con las 4 secciones SBAR, con quién entrega, quién recibe y confirmación; las actividades pendientes se transfieren al equipo entrante.
- **Carril A:** endpoints `shifts`, `shift_assignments`, `shift_handovers` (con confirmación de recepción); traslado de pendientes como transacción.
- **Carril B:** Remote Shifts: vista de turnos, vista Entrega de turno con formulario SBAR guiado y confirmación.
- **Integración:** demo del handover completo UI→BD→UI.
- **Riesgos:** el modelo SBAR mal interpretado como campos libres sin estructura → el contrato define los 4 campos obligatorios + metadatos; permiso "recibir turno" distinto de "crear entrega".

### Fase 5 — Integración E2E del flujo demo sin IA (2 semanas) ✅ COMPLETADA
- **Objetivo:** el flujo demo §14 corre completo con datos reales del prototipo (sin IA todavía).
- **Titular B** (depuración de UI, e2e, demo guiada); **relevo A** (bugs de API, seed v2, cierre de episodio).
- **Entregable verificable:** script/demo guiada: admin registra usuario → paciente → episodio → vitals → actividades → entrega SBAR → (alta simplificada o marcado de cierre de episodio, versión demostrativa).
- **Carril A:** correcciones de bugs de API, `discharge_records` mínimo (campo de cierre de episodio), dataset demo final (seed v2 coherente con el guion).
- **Carril B:** corrección de bugs de UI, pulido de la navegación por roles, test e2e feliz del flujo demo (Playwright o equivalente Angular).
- **Integración (la ceremonia mayor):** 1–2 sesiones conjuntas de depuración punta a punta. Es la fase con más contacto deliberado: se planificó así a propósito.
- **Riesgos:** la deuda acumulada de 4 fases estalla aquí → mantener una lista viva de "bugs conocidos" desde la F2; recortar alcance antes que estirar la fase.

### Fase 6 — CardioCare AI (IA-1, sin LLM) (2,5 semanas) ✅ COMPLETADA
- **Objetivo:** asistente de contexto clínico determinista, con fuentes y revisión humana.
- **Titular A** (servicio FastAPI, proxy, registro de solicitudes IA); **relevo B** (UI CardioCare AI).
- **Entregable verificable:** un profesional autorizado pide el resumen de un episodio; recibe un borrador estructurado donde cada dato cita su registro fuente; puede aceptar/corregir/descartar; si el servicio IA está caído, el resto de la app funciona igual (RNF-12).
- **Carril A:** servicio FastAPI (`ai/`) que recibe contexto limitado del backend (nunca credenciales de BD) y genera el resumen por plantillas, sección por sección, con referencias; endpoint proxy en Spring Boot con timeout y fallback; tabla de registro de solicitudes IA (usuario, episodio, versión, resultado — sin volcar contexto sensible).
- **Carril B:** UI CardioCare AI: selector de episodio, borrador con badges de "generado por IA — pendiente de revisión", botones aceptar/corregir/descartar, vista de las fuentes citadas.
- **Integración:** probar el circuito completo + probar deliberadamente la caída del servicio IA (docker stop) y verificar degradación.
- **Riesgos:** tentación de conectar FastAPI directo a PostgreSQL → prohibido por diseño (anexo §19); el resumen "inventa" algo → la plantilla determinista solo reformatea lo recibido; si un campo no viene, imprime "sin información disponible".
- **(IA-2 opcional, +2 semanas):** reemplazar el generador por LLM local vía Ollama, mismo contrato de contexto y de salida; solo si IA-1 quedó sólida.

### Fase 7 — Calidad, Docker completo y CI (2 semanas) ✅ COMPLETADA
- **Objetivo:** reproducibilidad: `docker compose up` levanta TODO y CI está verde.
- **Titular B** (Dockerfile y pipeline frontend, limpieza de consola); **relevo A** (Dockerfiles backend/ai, compose con healthchecks, pipeline backend).
- **Entregable verificable:** en una máquina limpia, `docker compose up` sirve el sistema completo; GitHub Actions ejecuta por carpeta: tests backend, build de los 5 apps Angular, tests frontend, lint.
- **Carril A:** Dockerfiles backend + ai, compose completo con healthchecks, pipeline backend/ai, cobertura mínima en reglas de negocio.
- **Carril B:** Dockerfile(s) frontend (build federation de los 4 remotes + shell), pipeline frontend, corrección de warnings de consola.
- **Integración:** ensayo del README en limpio: cada uno sigue el README del otro y corrige lo que no funciona ("prueba del amigo").
- **Riesgos:** imágenes gigantes o builds no reproducibles → multi-stage build; secretos en el repo → `.env` fuera de git (anexo §22).

### Fase 8 — Kubernetes local (2 semanas) ✅ COMPLETADA (empalme A+B en `feature/fasesB`) 🚧 EN CURSO (carril A verificado en minikube)
- **Objetivo:** practicar orquestación sin publicar nada.
- **Titular A** (manifiestos backend/ai/Postgres, probes, Secret); **relevo B** (frontend en K8s, Ingress, URLs de federation).
- **Entregable verificable:** en Minikube o kind: Deployments de frontend/backend/ai, Services, ConfigMap, Secret, Ingress, probes; PostgreSQL con volumen persistente; demo documentada paso a paso.
- **Carril A:** manifiestos de backend, ai y Postgres; probes; Secret.
- **Carril B:** manifiesto de frontend, Ingress, verificación de que la federation resuelve bien las URLs de los remotes detrás del Ingress (el punto técnico más interesante).
- **Integración:** demo final conjunta siguiendo §25 (criterios de aceptación).
- **Riesgos:** federation rompe con rutas relativas detrás de Ingress → configurar `remoteEntry` con URLs absolutas configurables por entorno.

### MVP ampliado (opcional, +4 semanas, tras la Fase 5 o en paralelo si sobra capacidad)
- Órdenes médicas + administración de medicamentos ligada a orden válida (A: endpoints; B: vistas Remote Care) — 2 sem.
- Paneles por rol (dashboard diferenciado) — 1 sem.
- IA-2 con LLM local (Ollama) — 1–2 sem.

## 6. Matriz de dependencias

| Fase | ¿Puede empezar sin terminar…? |
|------|------------------------------|
| 0 | — (punto de partida conjunto; A crea la estructura §4.1 y B la valida por PR) |
| 1 | Titular B: requiere F0. A (relevo) puede iniciar su módulo auth apenas exista el contrato de auth de la F0 |
| 2 | Titular A: requiere F1 (login) para probar endpoints autenticados; B (relevo) maqueta vistas con fixtures desde F1 |
| 3 | Titular B: requiere F2 (vitals/notas/tareas cuelgan de un episodio real); A (relevo) avanza el modelo de tasks en paralelo |
| 4 | Titular A: requiere F3 (existen actividades para transferirlas en el handover); B (relevo) avanza la UI de turnos con fixtures |
| 5 | Titular B: requiere F1–F4 completas — es la convergencia de ambos relevos |
| 6 | Titular A: puede correr en paralelo con F5 (contrato de contexto IA); B (relevo) monta la UI con mock del proxy; el circuito real se prueba al cierre |
| 7 | Titular B: requiere F5; F6 que llegue tarde se integra aquí |
| 8 | Titular A: requiere F7 (imágenes construidas) |
| Ampliado | Requiere F5; se reparte por relevos igual que el núcleo; no bloquea F7/F8 |

## 7. Calendario resumen (~22 semanas núcleo)

```
Semana:     1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20 21 22
F0 (A)      ██ ██
F1 (B)            ██ ██ ██
F2 (A)                  ██ ██ ██
F3 (B)                        ██ ██ ██
F4 (A)                              ██ ██ ██
F5 (B)                                    ██ ██
F6 (A)                                          ██ ██ ██
F7 (B)                                                ██ ██
F8 (A)                                                      ██ ██
Ceremonias  ▲0        ▲1        ▲2        ▲3  ▲▲5   ▲6    ▲7   ▲▲8
```

(A/B) = titular de la fase (§4.2). Las flechas marcan los únicos puntos de contacto deliberado entre carriles; en cada relevo, el titular entrante hereda el entregable del saliente en la ceremonia de cierre.

## 8. Criterios de aceptación final (del anexo §25)

- El Shell carga los 4 Remotes mediante Federation; cada remote corre en su puerto y se prueba solo.
- Autenticación y permisos validados en el backend (el frontend solo oculta, nunca autoriza).
- Un usuario autorizado consulta paciente y episodio de prueba; registra vitals y actividades con trazabilidad.
- Entrega de turno SBAR registrada con confirmación.
- El asistente genera borrador con referencias y lo marca pendiente de revisión; la app sigue funcionando si la IA cae.
- Todo corre local siguiendo el README; en una máquina limpia con `docker compose up`.
- Sin datos clínicos reales; sin presentarse como sistema de producción.

## 9. Cómo saber que algo va mal (señales de re-planificación)

1. **Las ceremonias de integración se vuelven frecuentes** → el contrato está mal definido o se está parcheando "de lado": volver a D3, congelar cambios fuera de PR.
2. **Los fixtures divergen del backend real en la F5** → hubo cambios de contrato sin versión: auditar diffs de `openapi.yaml` desde la F2.
3. **Una fase se estira >50 % de su duración** → recortar alcance al imprescindible de esa fase, no estirar el calendario.
4. **Aparece una funcionalidad "bonita" que no está en el flujo demo** → postergarla a la lista "posterior" sin discusión.
5. **CI roto más de 2 días** → congelar features, arreglar primero; el semáforo es la confianza de ambos carriles.
6. **La F6 (IA) muestra resultados que no se pueden rastrear a registros** → bajar la ambición: menos resumen, más citas literales.
