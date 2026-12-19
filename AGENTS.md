# CardioCare — Reglas del proyecto

Prototipo educativo de gestión del cuidado postoperatorio cardiovascular, **solo con datos ficticios**.
Stack: Angular 22 (Native Federation) · Spring Boot 4 / Java 25 · PostgreSQL + Flyway · FastAPI · Docker + Kubernetes local.
El plan por fases y los carriles de trabajo están en `PLAN_MAESTRO.md`. Léelo antes de proponer trabajo nuevo.

## Reglas duras (nunca se negocian)

1. **Solo datos ficticios.** Prohibido usar datos reales de pacientes de la Fundación Cardiovascular o de cualquier institución. Nada de datos clínicos en logs, errores ni trazas.
2. **No es un sistema de producción.** No simula autoridad clínica real; el alta hospitalaria es funcionalidad demostrativa.
3. **El contrato manda.** Todo endpoint se define primero en `contracts/openapi.yaml` (PR aprobado por el otro carril). Prohibido "parchear de lado" el cliente o el backend para evitar un cambio de contrato.
4. **Autorización siempre en el backend.** El frontend solo oculta opciones; nunca es la barrera de seguridad.
5. **La IA jamás toca la base de datos.** FastAPI no recibe credenciales de PostgreSQL; el backend es el intermediario, valida permisos y envía un contexto limitado.
6. **La IA no decide.** Su salida es un borrador marcado "pendiente de revisión humana"; nunca se incorpora automáticamente como nota clínica, no diagnostica, no prescribe y no inventa: si falta un dato, dice "sin información disponible".
7. **Resiliencia:** la caída del servicio IA no rompe las funciones principales (RNF-12); todo proxy tiene timeout y fallback.
8. **Local y privado:** secretos fuera del repo (`.env` ignorado); sin dominio ni servidor público; todo corre en el equipo.

## Convenciones de código

- **Backend:** paquetes `com.cardiocare.<módulo>` con capas controller / service / repository / entity / dto. DTOs en la frontera HTTP; nunca exponer entidades JPA. Migraciones Flyway incrementales; prohibido editar una migración ya aplicada. Registros clínicos confirmados conservan trazabilidad (usuario, fecha); las correcciones se auditan, sin borrados silenciosos.
- **Frontend:** componentes standalone, OnPush + signals. Formularios con Signal Forms. Un remote por dominio (clinical / care / shifts / admin); un remote no importa código de otro: lo compartido vive en `shared` del shell o en contratos explícitos de eventos. Tokens CSS (`--cc-*`) solo en `frontend/libs/shared`; estilos por componente; responsive **fluido** (`clamp` + container queries) aplicable a contenedores, texto e imágenes — no plantillas fijas móvil/tablet/desktop (detalle en skill `cardiocare-ui`). El agente aplica contexto mínimo (skill `cardiocare-contexto`): leer/enviar/preguntar solo lo necesario.
- **IA:** el generador determinista solo reformatea lo recibido; prohibido completar huecos con contenido generado.
- **Cierre de módulo:** cada módulo deja su test mínimo (regla de negocio o flujo feliz) antes de darse por terminado.

## Carriles

- **Persona A (backend y datos):** Spring Boot, Flyway, seguridad, FastAPI, Dockerfiles backend/ai, seed SQL.
- **Persona B (frontend y UX):** Shell + Remotes, Federation, fixtures derivados del contrato, tests e2e, Dockerfile frontend.
- **Relevos intercalados:** cada fase tiene un **titular** que la lidera y responde por su entregable, alternando A→B→A→B fase a fase (reparto en `PLAN_MAESTRO.md` §4.2); el otro actúa como **relevo** (apoyo bajo dirección del titular). Nadie queda etiquetado de por vida a un solo lado del stack.
- El único artefacto compartido es `contracts/openapi.yaml`. Máximo una ceremonia de integración por fase.
