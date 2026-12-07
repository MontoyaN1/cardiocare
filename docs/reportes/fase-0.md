# Reporte de Fase 0 — estructura del monorepo

**Titular:** A (Juan Pablo) · **Fecha:** 2026-12-07 · **Alcance de esta ejecución:** creación de la estructura de carpetas (§4.1) + docker-compose base con PostgreSQL + contrato OpenAPI v0 borrador.

## Hecho

- Árbol de carpetas §4.1 completo (contracts, backend con Flyway, frontend/apps + libs/shared, ai, infra/{db/seed,docker,k8s}, docs, .github/workflows) con `.gitkeep` en carpetas vacías.
- Repositorio git inicializado; commit inicial con la estructura.
- `infra/docker/docker-compose.yml`: PostgreSQL 18 en contenedor con volumen persistente y healthcheck (decisión del equipo: DB contenerizada desde la Fase 0).
- `.gitignore` (secretos fuera del repo) y `.env.example`.
- `contracts/openapi.yaml` v0 borrador: auth (login/me), pacientes, episodios, errores ProblemDetail, paginación estándar. **Pendiente de revisión de B.**
- `README.md` raíz con quickstart y mapa de la estructura.
- Especificación fuente movida a `docs/espec_estructurada.txt` (con su script de extracción en `docs/herramientas/`).
- **Verificado:** `docker compose config --quiet` pasa con `.env` de la raíz (`--env-file .env`); sintaxis de ambos YAML validada. El usuario levantó el contenedor con sudo (`cardiocare-db` started, health: starting); **pendiente confirmar que quede `healthy`** — minutos después el puerto 5432 rechazaba conexiones, señal de que el contenedor se detuvo.
- **BD resuelta (2026-12-07 tarde):** el crash-loop se debía al nuevo layout de la imagen postgres:18 (los datos van en `/var/lib/postgresql`, no en `/var/lib/postgresql/data`); compose corregido, volumen recreado y contenedor **healthy** (PostgreSQL 18.6). Verificado con consultas reales.
- **Esqueleto backend generado (start.spring.io):** Spring Boot 4.2.0, Java 25, Maven Wrapper (mvnw 3.9.x — no se necesita Maven host), web/data-jpa/security/validation/actuator/flyway/postgresql. `BackendApplicationTests` verde contra la BD real; `make smoke` verificó `/api/actuator/health` → `{"status":"UP"}`; seed confirmado por JDBC: 2 pacientes, 3 episodios, 4 roles, 1 usuario.

## Decisiones (rulings)

1. **Ejecución directa sin la maquinaria SDD completa** (worktree/briefs/RED-GREEN): la Fase 0 es andamiaje sin código testeable; se aplica verificación al cierre (YAML/compose/tree). Costo si está mal: nada estructural; la F1 sí entrará en flujo TDD.
2. **PostgreSQL 18-alpine** como imagen de la Fase 0: versión estable actual; si el equipo prefiere otra, cambiar `image:` en el compose y regenerar el volumen.
3. **Seeds vía Flyway, no por `initdb.d`**: evita doble carga y mantiene el schema versionado en el backend. El montaje de seed en el compose quedó comentado a propósito.
4. **El contrato v0 se entregó como borrador funcional**, no solo esqueleto: ahorra media sesión; B lo corrige por PR (regla: quien consume, revisa).
5. **Maven Wrapper en lugar de SDKMAN/Maven host**: la instalación de SDKMAN falló (faltaba `zip`/`unzip` y fish no carga su init de bash); mvnw descarga el Maven exacto fijado en el repo, funciona en fish y sin sudo. Costo si está mal: ninguno estructural; cambiar a Maven host después es trivial.
6. **Boot 4.2.0 sin sufijo `.RELEASE`**: el id de start.spring.io (`4.2.0.RELEASE`) no existe en Maven Central; el pom usa `4.2.0` (verificado HTTP 200 en central). Costo si está mal: cero; es solo notación.
7. **SecurityConfig placeholder**: por ahora solo permite `/actuator/**`; la Fase 1 la reemplaza por JWT + RBAC. Costo si se olvida: endpoints sin proteger en F2 — el checklist de la F1 lo cubre.
8. **Verificación F0 = contexto + health real** (no TDD completo): el andamiaje no tiene lógica de negocio que probar; la F1 arranca TDD estricto. Costo: nulo si F1 cumple.
9. **Makefile con `DOCKER` auto-detectado** (docker sin sudo si el usuario está en el grupo; si no, sudo): el grupo se agregó con `usermod` y aplica al reingresar sesión.

## Entorno verificado (requisitos del stack)

| Requisito | Estado en esta máquina | Acción |
|---|---|---|
| Docker (RNF-10) | v29, funciona con sudo; `cardiocare-db` arrancó con el quickstart | Opcional: `sudo usermod -aG docker $USER` + reingresar sesión para dejar de usar sudo |
| Java 25 LTS (objetivo del stack) | **Instalado** en `/usr/lib/jvm/java-25-openjdk` (25.0.5.1, vía apt); compilación `--release 25` probada (hola-mundo OK). El `java` por defecto del sistema sigue siendo 21 — no cambiarlo | Para el backend exportar `JAVA_HOME=/usr/lib/jvm/java-25-openjdk` (bash) / `set -x JAVA_HOME /usr/lib/jvm/java-25-openjdk` (fish) |
| Maven ≥ 3.6.3 (Fase 1) | No instalado; SDKMAN descartado por ruling 5 | **No se necesita**: el backend llevará Maven Wrapper (`./mvnw`) que descarga el Maven fijado en el repo |
| CPU/RAM/disco para Docker y K8s (F8) | 18 CPUs, 15 GB RAM, 331 GB libres | Sobra para Minikube/kind (necesitan ~2 CPU y ~4 GB) |

Nota de versiones (verificado contra la documentación oficial): Spring Boot 4.x funciona desde Java 17 y es compatible hasta Java 27 — el Java 21 instalado SÍ corre Boot 4, pero el objetivo de aprendizaje del proyecto es Java 25 (anexo §18), la LTS recomendada por Spring Framework 7. Las versiones exactas (Boot 4.x actual y `java.version=25`) se fijan en el `pom.xml` al crear el esqueleto, con prueba de compilación antes de cerrar la Fase 0.

### Pendiente de la BD (Fase 0)

El contenedor arrancó con sudo, pero minutos después el puerto 5432 rechaza conexiones: el contenedor se detuvo. Diagnóstico (requiere sudo del usuario):

```bash
sudo docker compose -f infra/docker/docker-compose.yml --env-file .env ps -a
sudo docker logs cardiocare-db --tail 30
```

## Pendiente para cerrar la Fase 0

- **B:** validar este árbol por PR y montar el workspace Angular 22 + Native Federation (shell + remote-clinical demo en 4200/4201).
- **Conjunto (única sesión de decisión, ~2 h):** recorrer estructura + contrato línea por línea y congelar.

> Estado A: **completo** (estructura + BD + contrato v0 + esqueleto + seed + verificación E2E). Fase 0 queda abierta solo por la validación de B y la sesión conjunta.

## Repo y ramas

- Repo remoto: `github.com/MontoyaN1/cardiocare` (privado).
- Modelo GitFlow ligero: `main` (estable, solo por PR) ← `development` (integración) ← `feature/fasesA|B`.
- **PR #1 abierto:** `development → main` con toda la Fase 0; queda pendiente de aprobación y merge junto con la validación de B y la sesión conjunta de cierre de fase.
