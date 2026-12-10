---
name: cardiocare-proyecto
description: "Brújula del proyecto CardioCare: contexto, alcance, carriles de trabajo A/B, fases y reglas duras. Usar SIEMPRE antes de proponer o escribir cualquier cambio del proyecto CardioCare, incluidas dudas de arquitectura o alcance."
---

# CardioCare — brújula del proyecto

Antes de actuar sobre cualquier parte de CardioCare:

1. Lee `PLAN_MAESTRO.md` (fases, carriles, decisiones estructurales D1–D6) y `AGENTS.md` (reglas duras). El alcance vigente es el MVP del anexo de la especificación (`docs/espec_estructurada.txt` §20); el flujo demo (§14) es la brújula: si una tarea no acerca a ese flujo, postérgala.
2. Identifica la fase vigente y quién la lidera (relevos intercalados, `PLAN_MAESTRO.md` §4.2: la titularidad alterna A→B→A→B fase a fase):
   - **Carril A (backend y datos):** Spring Boot 4 / Java 25, Flyway, seguridad JWT, FastAPI, Dockerfiles backend/ai, seed SQL.
   - **Carril B (frontend y UX):** Shell + Remotes Angular 22, Native Federation, fixtures, tests e2e, Dockerfile frontend.
   - **Titular:** lidera la fase, responde por el entregable verificable y conduce la demo de cierre. **Relevo:** apoya bajo su dirección y revisa sus PRs; ambos alternan rol en cada fase.
   - Lo compartido es solo `contracts/openapi.yaml`. Un carril jamás toca el código del otro; lo que necesite del otro se anota para la ceremonia de integración del cierre de fase.
3. Verifica si estás en una fase de integración: solo entonces se conecta lo real; el resto del tiempo cada carril avanza con contrato + fixtures (B) o `.http` + tests (A).
4. Aplica las reglas duras sin excepción: datos 100% ficticios, autorización en backend, IA aislada de la base y siempre pendiente de revisión humana, resiliencia ante caída de IA, secretos fuera del repo, nada sale a Internet.
5. Stack fijado: Angular 22 con `@angular-architects/native-federation` (NO webpack module federation), Spring Boot 4 (Framework 7, Java 25), PostgreSQL + Flyway, FastAPI. No propongas cambios de stack sin justificar contra el plan; versiones se fijan probando compatibilidad real (anexo §17.4).
6. Al cerrar una tarea: deja el test mínimo y actualiza el estado de la fase en el plan. Al cerrar una fase: ejecuta la verificación del entregable y anota los riesgos materializados.

Checkpoint antes de responder: ¿sabes qué fase es, qué carril eres y qué artifacto del contrato te afecta? Si no, lee antes de proponer.

## Contexto mínimo

Tras este checkpoint, aplica `cardiocare-contexto`: una skill de dominio, lecturas acotadas a la fase/artefacto, sin volcar la espec ni el plan enteros. UI/CSS/responsive → `cardiocare-ui`; Federation → `cardiocare-federation`; backend → `cardiocare-backend`; IA → `cardiocare-ia`.
