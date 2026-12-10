# Responsive fluido CardioCare — referencia

Companion de `SKILL.md`. Leer solo al implementar tokens o primitives.

## 1. Por qué no “móvil / tablet / desktop”

Esos nombres describen **dispositivos**, no el problema real: el mismo remote puede vivir en un panel estrecho del shell, un iframe de demo o pantalla completa. Por eso:

- Tipografía y espacio → **fluido** (`clamp`).
- Cambio de estructura (1 col ↔ N col, tabla ↔ cards) → **`@container`**.
- Viewport `@media` → casi solo **shell chrome** y preferencias (`pointer`, `prefers-*`).

## 2. Tokens fluidos (ejemplo canónico)

```css
:root {
  /* Tipo: continuo entre mínimo legible y máximo de display */
  --cc-fs-body: clamp(0.9375rem, 0.9rem + 0.25vw, 1.0625rem);
  --cc-fs-title: clamp(1.25rem, 1.1rem + 0.8vw, 1.75rem);
  --cc-fs-display: clamp(1.5rem, 1.2rem + 1.5vw, 2.25rem);

  /* Espacio fluido para secciones (además de la escala fija 1…8) */
  --cc-space-fluid-s: clamp(0.5rem, 0.4rem + 0.4vw, 0.75rem);
  --cc-space-fluid-m: clamp(1rem, 0.8rem + 0.8vw, 1.5rem);
  --cc-space-fluid-l: clamp(1.5rem, 1.2rem + 1.2vw, 2.5rem);

  --cc-content-max: 72rem;
  --cc-card-min: 16rem;
  --cc-touch-min: 44px;

  /* Umbrales de CONTENEDOR (finos), no “marcas de teléfono” */
  --cc-cq-xs: 20rem;   /* ~320px */
  --cc-cq-sm: 24rem;
  --cc-cq-md: 36rem;
  --cc-cq-lg: 48rem;
  --cc-cq-xl: 64rem;
}
```

## 3. Primitives obligatorias (`_responsive.css`)

### Contenedor con queries

```css
.cc-cq {
  container-type: inline-size;
  container-name: cc;
}
```

Todo listado, form o detalle que cambie de modo envuelve su contenido en `.cc-cq` (o `container-type` en `:host`).

### Stack / cluster / grid auto

```css
.cc-stack { display: flex; flex-direction: column; gap: var(--cc-space-fluid-m); }
.cc-cluster {
  display: flex; flex-wrap: wrap; gap: var(--cc-space-fluid-s);
  align-items: center;
}
.cc-grid-auto {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--cc-card-min)), 1fr));
  gap: var(--cc-space-fluid-m);
}
```

### Texto

```css
.cc-prose {
  font-size: var(--cc-fs-body);
  line-height: 1.5;
  max-width: 65ch;
  text-wrap: pretty;
}
.cc-title { font-size: var(--cc-fs-title); line-height: 1.25; text-wrap: balance; }
```

### Imágenes y media

```css
.cc-media {
  display: block;
  max-width: 100%;
  height: auto;
  border-radius: var(--cc-media-radius, 0.5rem);
}
.cc-media--photo { width: 100%; aspect-ratio: var(--cc-aspect-photo, 16 / 9); object-fit: cover; }
.cc-media--avatar {
  width: clamp(2rem, 1.5rem + 2cqw, 3rem);
  height: auto;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: 50%;
}
```

### Tabla ↔ cards (mismo componente, CQ)

```css
.cc-collection { container-type: inline-size; }
.cc-collection .as-table { display: none; }
.cc-collection .as-cards { display: grid; gap: var(--cc-space-fluid-s); }

@container (min-width: 36rem) {
  .cc-collection .as-cards { display: none; }
  .cc-collection .as-table { display: table; width: 100%; }
}
```

Usar `36rem` vía token `--cc-cq-md` cuando el bundler/CSS lo permita (`min-width: var(--cc-cq-md)` en motores que lo soporten; si no, documentar el rem equivalente en el primitive).

### Controles

```css
.cc-hit {
  min-height: var(--cc-touch-min);
  min-width: var(--cc-touch-min);
  padding-inline: var(--cc-space-fluid-s);
}
@container (max-width: 24rem) {
  .cc-hit--block { width: 100%; }
}
@media (pointer: fine) {
  :root { --cc-touch-min: 40px; }
}
```

## 4. Shell vs remotes

| Capa | Qué puede usar viewport `@media` | Qué debe usar CQ/fluido |
|------|----------------------------------|-------------------------|
| Shell chrome (nav, topbar) | Sí, para drawer/rail/lateral | Tipografía y gaps fluidos igual |
| Remotes / `shared` components | Evitar; solo `pointer` / `prefers-*` | Todo layout interno |

## 5. Checklist de calidad fina

- Redimensionar la ventana **de continuo** (no solo 375 / 768 / 1280): no debe haber “saltos” bruscos de tipo o padding.
- Meter el remote en un panel al 30 % del shell: cards/forms siguen usables (CQ).
- Imagen hero/avatar nunca provoca scroll horizontal.
- Zoom de texto del navegador al 200 %: no rompe hits ni labels (evitar alturas fijas en px salvo touch-min).
- `prefers-reduced-motion: reduce` honrado.

## 6. Anti-patrones

- Tres hojas `mobile.css` / `tablet.css` / `desktop.css`.
- `font-size` distinto solo en `@media (max-width: 768px)`.
- Ancho fijo `width: 1200px` en contenedores.
- `height` fijo en imágenes de contenido.
- Duplicar breakpoints distintos por remote.
