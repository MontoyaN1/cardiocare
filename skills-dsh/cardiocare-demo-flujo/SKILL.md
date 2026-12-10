---
name: cardiocare-demo-flujo
description: "Ejecutar, verificar o preparar la demo completa de CardioCare (flujo §14) y validar los criterios de aceptación del prototipo (§25). Usar al cerrar fases, antes de demostrar, o cuando se pida 'correr la demo' o 'verificar el flujo completo'."
---

# CardioCare — demo y criterios de aceptación

## Preparación

1. Entorno local sano: `docker compose up` con PostgreSQL, backend, servicio IA y frontends; seed v2 cargado; sin datos reales en ningún punto.
2. Usuarios ficticios por rol listos para login (admin, jefe de enfermería, enfermero, médico…).

## Guion (§14) — ejecutar en orden y verificar cada paso

1. Admin: registra usuarios, roles y turnos. → verifica auditoría del registro.
2. Registro de paciente ficticio y su procedimiento cardiovascular.
3. Creación del episodio postoperatorio.
4. Enfermero: consulta pacientes y actividades asignadas.
5. Registro de signos vitales, evolución y administración de medicamentos (si el ampliado está incluido).
6. CardioCare AI: solicita resumen del episodio → borrador con fuentes citadas, marcado pendiente de revisión; el profesional lo acepta/corrige/descarta.
7. Entrega de turno SBAR con transferencia de pendientes → confirmación de recepción por el equipo entrante.
8. Alta hospitalaria (demostrativa) y cierre del episodio.

## Resiliencia (obligatoria en la demo)

- `docker stop` del servicio IA en pleno flujo: la app sigue operando (RNF-12); el resumen falla con mensaje claro, no con error 500 en cadena.

## Criterios de aceptación (§25) — checklist final

- [ ] El Shell carga los 4 Remotes por Federation; cada remote corre y se prueba en su puerto por separado.
- [ ] Autenticación y permisos validados en el backend (intentar un endpoint con rol sin permiso → rechazo).
- [ ] Consulta paciente/episodio con trazabilidad de vitals y actividades.
- [ ] SBAR registrado con quién entrega, quién recibe y confirmación.
- [ ] Resumen IA con referencias a registros fuente y marcado de revisión humana.
- [ ] Todo el flujo corre local siguiendo el README (probar en máquina/estado limpio).
- [ ] Sin datos clínicos reales; el prototipo se presenta como prototipo.

## Reglas de demostración

- Solo dataset ficticio; jamás sugerir "probar con un caso real".
- Presentarlo como prototipo educativo: no es sistema de producción ni valida decisiones clínicas.
- Reportar cada paso OK/FALLO con evidencia (respuesta HTTP, captura) y dejar la lista de fallos para la fase de calidad.

Lectura mínima: este skill + README de arranque + guion §14 vía grep. No releer todas las skills de dominio. Protocolo: `cardiocare-contexto`.
