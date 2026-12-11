# Lista viva de bugs — Fase B-6 (integración E2E, carril B)

Criterio de la compuerta: **cero bugs críticos abiertos** (`| crítico | abierto |`). La compuerta B-6 lee las filas `| BUG-n | severidad | ... | estado |`.

| ID | Severidad | Hallazgo | Carril | Estado |
|---|---|---|---|---|
| BUG-1 | medio | Los listados (turnos, entregas, episodios) llegan ordenados por id ascendente: un turno o entrega nuevos quedan en la última página. El E2E los busca recorriendo páginas. Propuesta: orden por fecha descendente en el contrato/backend. | A | abierto |
| BUG-2 | medio | `PATCH /tasks/{id}/status` acepta `COMPLETED → PENDING` (el contrato exige 400). La UI solo ofrece el siguiente estado válido. | A | abierto |
| BUG-3 | medio | `POST /shift-handovers/{id}/confirm` acepta `receivedBy` distinto del usuario autenticado (el contrato dice que la identidad se verifica en backend). | A | abierto |
| BUG-4 | bajo | El seed no trae un usuario con rol MEDICO ni uno sin `handovers:receive`; los casos negativos de alta y de recepción solo se prueban con `enfermera1`/tests unitarios. | A | abierto |
| BUG-5 | bajo | No existen endpoints de administración (usuarios, roles, auditoría) en el contrato: el paso 1 del guion §14 ("registra usuarios, roles y turnos") solo cubre turnos; el remote Admin muestra la sesión. | A/B | abierto |
| BUG-6 | bajo | El contrato no modela el "procedimiento cardiovascular" del paso 2 del guion §14; el flujo registra paciente y episodio. | A/B | abierto |
| BUG-7 | bajo | No hay `GET /care-episodes/{id}` ni `GET /shift-handovers/{id}` ni listado de usuarios: las pantallas identifican profesionales por número. | A | abierto |
| BUG-8 | bajo | Sin `episodes:read` (enfermera1) la UI de seguimiento no sabe si el episodio está cerrado y mantiene abiertos los formularios; el backend es quien debe rechazar la escritura. | B | abierto |
| BUG-9 | medio | Entorno: Angular 22 exige Node ≥ 24.15 y el Node instalado (24.14) no basta; el Node portable de `%LOCALAPPDATA%\cc-tools` se había perdido y hubo que recuperarlo. Documentar en el README (B-7). | B | abierto |