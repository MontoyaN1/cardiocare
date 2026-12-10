# CardioCare — operación local sin comandos manuales
# Uso: make <objetivo>   (desde la raíz del repo)
# Requisitos ya resueltos: Java 25 (JAVA_HOME fijado aquí), Docker, .env en la raíz.

JAVA_HOME ?= /usr/lib/jvm/java-25-openjdk
export JAVA_HOME

include .env
export

# docker sin sudo si el usuario está en el grupo; si no, sudo (pide autenticación)
DOCKER ?= $(shell docker info >/dev/null 2>&1 && echo docker || echo "sudo docker")
COMPOSE = $(DOCKER) compose -f infra/docker/docker-compose.yml --env-file .env
JAR     = backend/target/backend-0.0.1-SNAPSHOT.jar

.PHONY: help db-up db-down db-logs db-ps build test run clean smoke help-estado validate-skills sync-skills

help:
	@echo "db-up        levanta PostgreSQL en contenedor (espera healthy)"
	@echo "db-down      baja la BD (conserva volumen)"
	@echo "db-logs      logs de la BD"
	@echo "build        compila el backend (mvnw, Java 25)"
	@echo "test         corre los tests del backend"
	@echo "run          arranca el backend en primer plano ( puerto 8080, /api )"
	@echo "smoke        build + BD arriba + verifica /api/actuator/health == UP"
	@echo "validate-skills  valida skills/rules (routing multi-contexto)"
	@echo "behavior-skills  prueba comportamiento real por skill (tmp auto-limpio)"
	@echo "sync-skills      copia skills-dsh/ -> .cursor/skills/"

db-up:
	$(COMPOSE) up -d --wait

db-down:
	$(COMPOSE) down

db-logs:
	$(COMPOSE) logs -f db

db-ps:
	$(COMPOSE) ps

build:
	cd backend && ./mvnw -q -DskipTests package

test:
	cd backend && ./mvnw test

run: $(JAR)
	$(JAVA_HOME)/bin/java -jar $(JAR)

clean:
	cd backend && ./mvnw -q clean

# CardioCare AI (FastAPI) — Fase 6. Tests de F6 requieren ai-up, igual que los
# demás tests requieren PostgreSQL.
ai-install:
	cd ai && python3 -m venv .venv && ./.venv/bin/pip install -q -r requirements.txt

ai-up: ai-install
	@nohup ai/.venv/bin/uvicorn --app-dir ai app:app --host 127.0.0.1 --port 8000 > /tmp/cardiocare-ai.log 2>&1 & echo $$! > /tmp/cardiocare-ai.pid
	@for i in $$(seq 1 20); do sleep 1; curl -sf http://127.0.0.1:8000/health > /dev/null 2>&1 && break; done; curl -s http://127.0.0.1:8000/health; echo

ai-stop:
	@kill $$(cat /tmp/cardiocare-ai.pid) 2>/dev/null || true; rm -f /tmp/cardiocare-ai.pid

# Verificación punta a punta de la Fase 0: BD arriba + jar compilado + health UP
smoke: db-up build
	@set -a; . ./.env; set +a; \
	($(JAVA_HOME)/bin/java -jar $(JAR) > /tmp/cardiocare-run.log 2>&1 & echo $$! > /tmp/cardiocare.pid); \
	for i in $$(seq 1 30); do \
	  sleep 2; \
	  if curl -sf http://localhost:8080/api/actuator/health > /dev/null 2>&1; then break; fi; \
	done; \
	curl -s http://localhost:8080/api/actuator/health && echo; \
	kill $$(cat /tmp/cardiocare.pid) 2>/dev/null || true

# Canonical: skills-dsh/. Mirror for Cursor discovery: .cursor/skills/
sync-skills:
	@mkdir -p .cursor/skills
	@for d in skills-dsh/*/SKILL.md; do \
	  name=$$(basename $$(dirname $$d)); \
	  mkdir -p .cursor/skills/$$name; \
	  cp $$d .cursor/skills/$$name/SKILL.md; \
	done
	@echo "synced skills-dsh -> .cursor/skills"

validate-skills:
	python docs/herramientas/validate_skills.py

behavior-skills:
	python docs/herramientas/behavior_skills.py
