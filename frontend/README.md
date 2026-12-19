# Frontend — CardioCare (Angular 22 + Native Federation)

Shell (4200) + 4 remotes: `remote-clinical` (4201), `remote-care` (4202), `remote-shifts` (4203), `remote-admin` (4204). Solo datos ficticios.

## Requisitos

- **Node ≥ 24.15** (Angular 22 lo exige; 24.14 no basta). Verifica con `node -v`.
- Backend en `:8080` (`docker compose up -d db ai backend` desde la raíz) para el proxy `/api`.

## Comandos habituales

| Comando | Qué hace |
|---|---|
| `npm ci` | instala dependencias |
| `npm run start:all` | levanta shell y los 4 remotes en desarrollo |
| `npm run lint:ui` | reglas de UI (tokens, responsive fluido) |
| `npx ng build <proyecto>` / `npx ng test <proyecto> --watch=false` | build / tests unitarios (`shell`, `shared`, `remote-*`) |
| `npm run e2e` | flujo de demostración §14 con Playwright (usa Edge instalado; requiere el sistema en marcha en `:4200`) |
| `npm run gate:b0` … `gate:b7` | compuertas de cada fase del carril B |

## Sistema completo en contenedores

Desde la raíz del repo, con `.env` creado a partir de `.env.example`:

```bash
docker compose up --build -d --wait
# abrir http://localhost:4200  (usuarios ficticios del seed; ver README de la raíz)
```

La imagen del frontend (`frontend/Dockerfile`, multi-stage: build con Node 24 + nginx) sirve todo en un único origen:
shell en `/`, cada remote en `/remotes/<dominio>/` y `/api/` con proxy al backend. El manifest de federation se genera al
arrancar con URLs absolutas a partir de `PUBLIC_BASE_URL` (por defecto `http://localhost:4200`); `BACKEND_URL` (por defecto
`http://backend:8080`) apunta al backend.

`npm run gate:b7` levanta ese sistema en un proyecto aislado (`cc-b7`, BD nueva), comprueba federation, proxy y API, corre el
E2E contra los contenedores y lo baja con sus volúmenes.

## Kubernetes local (kind)

Requiere [kind](https://kind.sigs.k8s.io/) y `kubectl`. Manifiestos unificados A+B en `infra/k8s/` (Postgres/ai/backend + frontend/Ingress; `PUBLIC_BASE_URL` absoluto). Detalle: `infra/k8s/README.md`.

```bash
npm run k8s:up     # cluster kind, Ingress, imágenes, Secret desde .env, Deployments
# abrir http://localhost
npm run gate:b8    # federation detrás del Ingress + demo §14 en el clúster
npm run k8s:down   # elimina el cluster kind
```

## CI

El job `frontend` de `.github/workflows/ci.yml` ejecuta: `npm ci`, lint de UI, build de shell y 4 remotes, tests unitarios de
los 6 proyectos y `docker build` de la imagen.

---

Proyecto generado con [Angular CLI](https://github.com/angular/angular-cli) 22.3.1.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
