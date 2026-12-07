 Audita el estado actual contra las reglas duras de CardioCare y reporta sin cambiar nada:

1. Datos ficticios: busca en seeds, fixtures, tests y logs cualquier nombre/documento/fecha que parezca dato real de persona.
2. Secretos: verifica que no haya credenciales, tokens ni cadenas de conexión commiteados; `.env` fuera de git.
3. Autorización: lista endpoints sin anotación/verificación de permiso explícita.
4. Frontera DTO: busca entidades JPA expuestas directamente en controllers.
5. Aislamiento de IA: verifica que `ai/` no tenga driver ni credenciales de PostgreSQL y que el proxy tenga timeout y fallback.
6. Salida de IA: verifica marcado de "pendiente de revisión humana" y que no exista escritura directa a notas clínicas.
7. Logs: busca `console.log`, `System.out` o logs que puedan contener datos clínicos.
8. Entrega un reporte por severidad (crítico / importante / menor) con archivo y línea, y la corrección sugerida para cada hallazgo. No apliques correcciones.
