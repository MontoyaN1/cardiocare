---
name: cardiocare-ui
description: "Diseño UI de CardioCare (Carril B): tokens, CSS modular, responsive fluido (clamp + container queries) para cualquier dispositivo y componente (contenedores, texto, imágenes, tablas, formularios). Usar al crear/editar estilos, layouts, design tokens, theming, o cuando la UI se rompe en móvil, tablet, desktop o contenedores estrechos."
---

# CardioCare — UI modular y responsive fluido

Aplica con `cardiocare-federation` si toca shell/remotes. **No** diseñar por “móvil / tablet / PC” como tres plantillas fijas: el layout y la tipografía **escalan en continuo**; los cambios de modo (nav, tabla↔cards) usan **container queries** del propio componente.

Detalle fino: [responsive.md](responsive.md).

## 1. Arquitectura de estilos

```
frontend/libs/shared/
  styles/
    _tokens.css         # color, espacio fluido, tipo fluido, radio, z, media, cq breakpoints
    _responsive.css     # primitives: .cc-stack, .cc-cluster, .cc-grid-auto, .cc-prose, .cc-media, …
    _reset.css
  components/...        # badge, table→cards, form-field, skeleton (usan primitives)

frontend/apps/<app>/src/app/**/*.{ts,css}   # :host + composition; sin CSS global en remotes
```

1. Tokens solo en `shared` (`--cc-*`). Remotes consumen; no redefinen paleta ni tipografía.
2. CSS por componente (`styleUrl`, `:host`). `::ng-deep` prohibido.
3. Patrón reutilizado → subir a `shared`, no copiar entre remotes.
4. Todo bloque visible de UI **debe** componer primitives responsive de `shared` (ver §3). No dejar anchos/fuentes/imágenes fijos en px “de desktop”.

## 2. Tokens (contrato visual)

| Grupo | Enfoque |
|-------|---------|
| Color | `--cc-color-*` fijos (no dependen del ancho) |
| Espacio | escala `--cc-space-1…8` + **fluidos** `--cc-space-fluid-s/m/l` con `clamp()` |
| Tipo | `--cc-fs-body/title/display` con **`clamp(min, preferido, max)`** (no 3 tamaños por breakpoint) |
| Layout | `--cc-content-max`, `--cc-shell-nav-width` (nav puede usar `clamp`) |
| Media | `--cc-media-radius`, ratios `--cc-aspect-ui`, `--cc-aspect-photo` |
| Contenedor | `--cc-cq-xs`…`--cc-cq-xl` (umbrales finos para `@container`, no para “device”) |
| Interacción | `--cc-touch-min: 44px`; en puntero fino puede bajar a 40px vía `@media (pointer: fine)` |

Prohibido hardcodear hex o `font-size: 14px` en componentes: siempre `var(--cc-*)` o primitives.

## 3. Responsive modular (prioridad)

Orden de preferencia al adaptar UI:

1. **Fluido** — `clamp`, `%`, `fr`, `minmax`, `min()`, `max()` para tipografía, padding, gaps, anchos de media.
2. **Container queries** — el componente reacciona a **su** ancho (`container-type: inline-size` en el host o wrapper), no al dispositivo. Así el mismo card se ve bien en drawer estrecho, panel 40 % o pantalla completa.
3. **Media queries de capacidad** — `pointer`, `hover`, `prefers-reduced-motion`, orientación; no como sustituto del fluido.
4. **Viewport breakpoints** — solo escape hatch del **shell** (chrome: drawer ↔ rail ↔ nav fija). Evitar `@media (min-width…)` dentro de remotes para tipografía o padding.

### Aplicación obligatoria por tipo de elemento

| Elemento | Debe usar |
|----------|-----------|
| Contenedores / secciones | `.cc-stack` / `.cc-cluster` / `.cc-grid-auto` o grid con `minmax(min(100%, var(--cc-card-min)), 1fr)` |
| Texto (títulos, body, labels) | tokens `--cc-fs-*` fluidos; `.cc-prose` para bloques largos; `text-wrap: pretty` donde aplique |
| Imágenes / avatares / logos | `.cc-media` o `img { max-width:100%; height:auto }`; ratio con `aspect-ratio`; no anchos fijos que desborden |
| Iconos | tamaño vía `em` o token; escalan con el texto del control |
| Tablas densas | contenedor con CQ: estrecho → cards/lista; ancho → tabla; mismos campos |
| Formularios | 1 col fluida; multi-col solo con CQ/`auto-fit`, no “si es tablet” |
| Botones / hits | `min-height/min-width: var(--cc-touch-min)`; full-width solo cuando el contenedor es estrecho (CQ) |
| Skeletons carga/error/vacío | mismas primitives que el contenido real |

## 4. Superficies de producto (modos, no devices)

| Superficie | Comportamiento |
|------------|----------------|
| Shell nav | Modo según **ancho del shell** (CQ o viewport del host): compacto (drawer) → rail → lateral |
| Listados | Siempre `.cc-grid-auto` o tabla↔cards por **CQ del listado** |
| Formularios (vitals, SBAR) | Apilado fluido; columnas solo si el form container lo permite |
| Detalle episodio | Secciones en stack; grid lateral cuando el contenedor de detalle es amplio |
| Federation | Probar shell+remote **y** remote solo; el remote no depende del chrome del shell para ser usable |

Reglas duras:

- Sin scroll horizontal indeseado; overflow explícito solo en gráficos etiquetados.
- Sin “encoger fuente hasta que quepa”: cambia layout (cards, wrap), no legibilidad.
- `prefers-reduced-motion`: apagar animaciones no esenciales.

## 5. Checklist al tocar UI

- [ ] ¿Tokens/`clamp`/`var(--cc-*)` (sin px mágicos de layout o tipo)?
- [ ] ¿El bloque usa primitive `shared` o CQ en `:host`?
- [ ] ¿Texto, contenedores e imágenes del componente escalan sin desbordar?
- [ ] ¿Tabla/form/nav cambian de **modo** por contenedor, no por “es un iPad”?
- [ ] ¿Sin `::ng-deep` / `!important` de layout?
- [ ] ¿Estados carga/error/vacío con el mismo sistema?
- [ ] ¿Sin datos clínicos en consola?

## 6. Lectura mínima

Componente(s) + `shared/styles` (+ `federation.config` si aplica). No backend ni espec §BD. Protocolo: `cardiocare-contexto`.
