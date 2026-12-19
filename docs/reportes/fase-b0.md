# Reporte Fase B-0 — Cimientos del frontend (carril B)

Fecha: 2026-12-10 · Rama: `feature/fasesB` · Plan: `docs/plan-carril-b.md`

## Entregable

Workspace Angular 22 + Native Federation en `frontend/`:

- **Shell** (`apps/shell`, puerto 4200): marco con cabecera, menú construido desde `federation.manifest.json` y rutas que cargan remotes en runtime. Si un remote no responde, degrada a la página "Módulo no disponible" sin romper el resto.
- **remote-clinical** (`apps/remote-clinical`, puerto 4201): expone `./Routes`; también corre en modo independiente.
- **`libs/shared`**: tokens CSS fluidos y primitivas responsive (`styles/`), tipos de la API generados desde `contracts/openapi.yaml` (`src/lib/api`) y constantes transversales. Se comparte como singleton vía `sharedMappings`.
- **Proxy dev** `/api` → `http://localhost:8080` (`proxy.conf.json`).
- **Herramientas**: `tools/lint-ui.mjs` (reglas de la skill `cardiocare-ui`) y `tools/gate-b0.mjs` (esta compuerta). Scripts: `npm run lint:ui`, `npm run gate:b0`.

## Compuerta B-0 (`npm run gate:b0`) — SUPERADA 9/9

| Id | Chequeo | Resultado |
|---|---|---|
| G-build-shell / G-build-remote | `ng build` de ambos proyectos sin errores ni avisos | PASS |
| G-test-shell / G-test-remote | Vitest: shell 10 tests, remote 2 tests | PASS |
| G-lint-ui | sin `::ng-deep`, `console.log`, estilos inline, hex, px mágicos, `@media` de viewport ni `--cc-*` declarados fuera de `libs/shared` | PASS |
| G-contrato / G-contrato-gen | `schema.d.ts` idéntico a regenerar desde `contracts/openapi.yaml` | PASS |
| G-federation-artefactos | `remoteEntry.json` expone `./Routes`; `@angular/core` y `@cardiocare/shared` singleton; misma versión de core en shell y remote; manifest apunta a 4201 | PASS |
| G-runtime | ambos dev servers sirven app, manifest y `remoteEntry.json` | PASS |

El linter se validó con prueba negativa (archivo temporal con violaciones, eliminado después): detecta las 5 reglas.

## Verificación manual en navegador (no automatizable aún; se automatiza con Playwright en B-6)

1. `http://localhost:4200/clinical` → el shell renderiza "Módulo clínico" y el badge `remote-clinical cargado`. En la red, `Routes.js` viene del 4201 y `@angular/core` se descarga **una sola vez** (singleton real).
2. Con el remote detenido, recargar `/clinical` → el shell sigue operativo y muestra "Módulo no disponible" (resiliencia).

## Hallazgos para el carril A / el contrato

- `contracts/openapi.yaml`: se entrecomillaron dos textos (líneas ~225 y ~259) que rompían el parseo YAML (`:` sin comillas en `description`/`summary`). **Sin cambio semántico**; avisar a A en el PR.
- Pendientes ya listados en `docs/plan-carril-b.md`: CORS/proxy en entornos no-dev, endpoints admin de usuarios/roles, accept/discard de borrador IA, `GET /care-episodes/{id}`.

## Notas de entorno

- Angular 22 requiere Node >= 24.15; se usa un Node portable fuera del repo (`%LOCALAPPDATA%\cc-tools`), solo en la sesión.
- `ng test` emite un aviso informativo porque el builder de unit-test no reconoce `native-federation:build`; las pruebas corren correctamente.
