# Reporte Fase B-2 — Remote Clinical (carril B)

Fecha: 2026-12-10 · Rama: `feature/fasesB` · Plan: `docs/plan-carril-b.md` · Depende de: B-1 (`fase-b1.md`)

## Entregable

- **Lista de pacientes** (`/clinical`): tabla paginada en servidor (`page`, `size`, `q`) cuyo estado vive en la **URL** (enlazable, botón Atrás coherente). Búsqueda con pausa de 300 ms o al enviar; cambiar búsqueda o tamaño reinicia a la página 0; parámetros inválidos se sustituyen por valores seguros. Estados de carga, vacío (con mensaje específico si había búsqueda) y error con "Reintentar". "Nuevo paciente" solo con `patients:write`.
- **Alta de paciente** (`/clinical/new`, Signal Forms): obligatorios (tipo/número de documento, nombres, apellidos), longitudes, fecha de nacimiento no futura; cuerpo recortado; `409` → mensaje sobre el campo de documento; resto de errores con **mensajes fijos por estado** (nunca el cuerpo del servidor).
- **Detalle de paciente** (`/clinical/:id`): datos + episodios (`/care-episodes?patientId=`) con badge Activo/Cerrado; `404` → estado vacío; "Nuevo episodio" solo con `episodes:write` (fecha/hora local → ISO UTC); tras crear recarga la lista.
- **Componentes compartidos nuevos** (`libs/shared`): `Badge`, `State` (loading/error/empty), `Field`, `Paginator`, utilidades de formato `es-CO`, y primitiva CSS `cc-table` (tabla ↔ tarjetas según el **ancho del contenedor**, no del viewport).
- **Herramientas:** `npm run gate:b2`; chequeos de API reutilizables en `tools/gate-api.mjs` (B-1 refactorizado para usarlos).

## Compuerta B-2 (`npm run gate:b2`) — SUPERADA 29/29

| Grupo | Chequeos | Resultado |
|---|---|---|
| Regresión B-0/B-1 | build ×5, tests ×6 proyectos, lint UI, contrato, federation, runtime, API de sesión (proxy, login, 401, 403) | PASS |
| Tests unitarios nuevos | `remote-clinical` 23 (lista 9, formulario 5, detalle 5, rutas 4) · `shared` 50 | PASS |
| API real del dominio clínico (vía proxy) | lista con forma de página · paginación sin repetidos ni faltantes · búsqueda `q` · detalle 200 / 404 `problem+json` · filtro `patientId` · duplicado → 409 `problem+json` · cuerpo vacío → 400 | PASS |

## Verificación en navegador real (admin, shell + remote clinical + backend Docker)

| Escenario | Resultado |
|---|---|
| `/clinical` | 3 pacientes sembrados, paginador "Mostrando 1–3 de 3", selector 5/10/20/50 |
| Buscar "Pedro" | URL pasa a `?page=0&size=10&q=Pedro`; 1 fila; paginador actualizado |
| Alta con documento existente (`1000000001`) | mensaje "Ya existe un paciente con ese tipo y número de documento." en el campo, `aria-invalid=true`, sin alerta genérica |
| Corregir documento y guardar | navega a `/clinical/4`, aviso "Paciente registrado", cabecera con el nombre |
| "Nuevo episodio" → crear | formulario se cierra, tabla recargada con fila *Activo* |
| 320 px | filas como tarjetas apiladas con etiqueta por celda (`::before`), sin scroll horizontal (`scrollWidth 305 < 320`) |
| 1920 px | tabla clásica (`display: table-row`), sin etiquetas, sin scroll horizontal |

Nota: la captura de pantalla del navegador integrado agotó el tiempo; la verificación visual se hizo con geometría/estilos computados vía CDP.

## Hallazgos para el carril A (no parchados en el cliente)

1. **El backend permite varios episodios `ACTIVE` por paciente** (el segundo `POST /care-episodes` devolvió 201). El contrato no documenta un `409` para episodios; el cliente solo muestra un mensaje genérico si apareciera. Decidir regla de negocio (¿un solo episodio activo?) y reflejarla en el contrato.
2. **`sex` es texto libre** en contrato y seeds (`F`, `M`, `MASCULINO`). La UI mapea `F/M` a etiquetas y muestra cualquier otro valor tal cual; conviene un enum en el contrato.
3. Los datos de prueba creados en la verificación manual (paciente "Laura Navegador Ficticia", 2 episodios) son ficticios y quedan en la BD local de Docker (no existe endpoint de borrado, por diseño).
4. Pendientes ya anotados en B-1 siguen vigentes (volumen PG18 en `docker-compose.yml`, permisos de `enfermera1`, 400-antes-de-403, CORS fuera del proxy).

## Notas técnicas

- En modo independiente, un remote con guard que redirige a `/` y `/` protegida por el mismo guard entra en bucle; dentro del shell no ocurre (su `/` es el inicio). Los tests montan las rutas bajo `clinical` con una raíz neutra.
- Con `httpResource`, `whenStable()` no resuelve mientras haya una petición sin responder: los tests usan `settle` (tras `flush`) y `until`/`nextMatch` (con peticiones abiertas), en `pages.testing.ts`.
