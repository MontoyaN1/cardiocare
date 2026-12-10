# CardioCare — prototipo educativo

Gestión del cuidado postoperatorio cardiovascular, **solo con datos ficticios**.
Angular 22 (Native Federation) · Spring Boot 4 / Java 25 · PostgreSQL + Flyway · FastAPI · Docker/K8s local.

## Requisitos locales

- **Docker** — con tu usuario tras `sudo usermod -aG docker $USER` + reingresar sesión; mientras tanto funciona con `sudo`.
- **Java 25** — instalado en `/usr/lib/jvm/java-25-openjdk` (el `java` del sistema puede seguir siendo 21). Para compilar el backend:
  - bash: `export JAVA_HOME=/usr/lib/jvm/java-25-openjdk`
  - fish: `set -x JAVA_HOME /usr/lib/jvm/java-25-openjdk`
- **Maven** — no se instala: el backend trae Maven Wrapper (`./mvnw`), que descarga el Maven fijado en el repo.

- **Reglas del proyecto:** [AGENTS.md](AGENTS.md) — datos ficticios, contrato API-first, autorización en backend, IA aislada.
- **Plan por fases y relevos:** [PLAN_MAESTRO.md](PLAN_MAESTRO.md).
- **Contrato API (fuente de verdad):** [contracts/openapi.yaml](contracts/openapi.yaml) — v0 borrador, pendiente de revisión de B.

## Estructura del monorepo

| Carpeta | Contenido | Carril |
|---|---|---|
| `contracts/` | openapi.yaml + ejemplos (único artefacto compartido) | A+B |
| `backend/` | Spring Boot 4, paquetes `com.cardiocare.*`, migraciones Flyway | A |
| `frontend/apps/` | shell (4200) + 4 remotes (4201–4204) | B |
| `frontend/libs/shared/` | componentes, modelos y pipes reutilizables | B |
| `ai/` | servicio FastAPI CardioCare AI (sin acceso a BD) | A |
| `infra/docker/` | docker-compose (PostgreSQL desde la Fase 0) | A |
| `infra/db/seed/` | datos ficticios versionados | A |
| `infra/k8s/` | manifiestos de la Fase 8 | A+B |
| `docs/` | especificación fuente, guion de demo, reportes de fase | A+B |

## Levantar la base de datos (Fase 0)

```bash
make db-up     # levanta PostgreSQL y espera healthy (usa .env; pide sudo solo si tu usuario aún no está en el grupo docker)
make db-ps     # estado
```

## Operar el backend (Fase 0 completa)

```bash
make build     # compila el jar con Java 25 (mvnw; no necesitas Maven instalado)
make test      # tests (el de contexto valida contra la BD real y aplica Flyway)
make run       # arranca el backend: health en http://localhost:8080/api/actuator/health
make smoke     # todo junto: db-up + build + health UP + detiene
```

El backend y el servicio IA corren en el host durante el desarrollo (recarga rápida, anexo §23);
se contenerizan en la Fase 7 y pasan a Kubernetes local en la Fase 8.

> Si `docker compose` pide permisos: `sudo usermod -aG docker $USER`, cierra sesión y vuelve a entrar.

## Todo el sistema con Docker (Fase 7)

```bash
cp .env.example .env       # y define POSTGRES_PASSWORD + JWT_SECRET reales
docker compose up --build  # db + ai + backend con healthchecks; el backend espera a la BD
```

- Backend: http://localhost:8080/api/actuator/health — Ai: http://localhost:8000/health
- `GENERATOR_BACKEND=llm` en `.env` activa IA-2; con Ollama en el host, el contenedor la
  alcanza por `host.docker.internal` (configurado vía `host-gateway` para Linux).
- CI (GitHub Actions) al push/PR sobre `development` o `main`: tests backend contra
  PostgreSQL real + tests del servicio IA en Python.

## Equipo y relevos

Persona **A** (backend/datos, titular de las fases pares desde F0) y Persona **B** (frontend/UX, titular de las impares).
Reparto y reglas de relevo: [PLAN_MAESTRO.md §4.2](PLAN_MAESTRO.md).

## Modelo de ramas (GitFlow ligero)

| Rama | Contenido | Regla |
|---|---|---|
| `main` | Estado estable demostrable | Solo avanza por PR desde `development` (1 PR por fase cerrada) |
| `development` | Integración de las fases | Las features se abren desde aquí y vuelven aquí |
| `feature/fasesA` | Trabajo de la Persona A (backend/datos) | PR a `development`; revisa B cuando el cambio toca el contrato |
| `feature/fasesB` | Trabajo de la Persona B (frontend/UX) | Se crea cuando B arranca; PR a `development`; revisa A |
