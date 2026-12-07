 Prepara y ejecuta el flujo demo completo del prototipo (especificación §14, sobre datos ficticios):

1. Verifica prerrequisitos: `docker compose up` sano, seed v2 cargado, IA disponible.
2. Guion en orden, con verificación en cada paso:
   - [ ] Login como administrador y registro de usuario/rol/turno.
   - [ ] Registro de paciente ficticio y su procedimiento cardiovascular.
   - [ ] Creación del episodio postoperatorio.
   - [ ] Login como enfermero: consulta pacientes y actividades asignadas.
   - [ ] Registro de signos vitales, evolución y administración de medicamentos (si el MVP ampliado está incluido).
   - [ ] Solicitud del resumen CardioCare AI: borrador con fuentes, marcado pendiente de revisión; aceptarlo como profesional.
   - [ ] Entrega de turno SBAR con transferencia de pendientes; confirmación de recepción.
   - [ ] Alta hospitalaria (demostrativa) y cierre del episodio.
3. Prueba de resiliencia: `docker stop` del servicio IA y verifica que el resto de la app sigue operando.
4. Reporta cada paso como OK/FALLO con evidencia (respuesta HTTP, captura), y deja la lista de fallos encontrados para la fase de calidad.
5. Nunca propongas usar datos reales para "probar mejor": solo dataset ficticio.
