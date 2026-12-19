-- Actividades con guía de ejecución: qué hacer y cómo, qué no hacer y
-- información relevante. Contenido educativo y ficticio (no es protocolo
-- clínico real ni sustituye las indicaciones del equipo tratante).

ALTER TABLE tasks ADD COLUMN instructions  TEXT;
ALTER TABLE tasks ADD COLUMN precautions   TEXT;
ALTER TABLE tasks ADD COLUMN relevant_info TEXT;

UPDATE tasks SET
    instructions = E'1. Verifica identidad del paciente (nombre y documento) antes de iniciar.\n'
                || E'2. Pide al paciente que califique el dolor de 0 a 10 y regístralo con la hora.\n'
                || E'3. Administra solo la analgesia ya indicada en la orden vigente, en el horario indicado.\n'
                || E'4. Reevalúa la escala del dolor 30 a 60 minutos después y regístrala.\n'
                || E'5. Anota la respuesta, la tolerancia y cualquier efecto no deseado en la nota del turno.',
    precautions  = E'- No administres analgésicos sin orden vigente ni dupliques dosis registradas por el turno anterior.\n'
                || E'- No omitas la reevaluación: sin el segundo registro la actividad no se considera completa.\n'
                || E'- No minimices el dolor referido por el paciente.\n'
                || E'- Avisa al médico tratante si el dolor es mayor de 7/10 tras la analgesia, si aparece dolor torácico distinto al habitual, somnolencia marcada o caída de la saturación.',
    relevant_info = E'Dolor esperado en postoperatorio de reemplazo valvular: herida esternal y sitios de drenaje. '
                 || E'El paciente refirió 3/10 con analgesia habitual en la última evolución. '
                 || E'Registra ambas mediciones en Cuidado → Signos vitales / Notas para que el turno siguiente vea la tendencia.'
WHERE title = 'Control de dolor y analgesia';

UPDATE tasks SET
    instructions = E'1. Confirma con fisioterapia la hora de la caminata y que el paciente esté de acuerdo.\n'
                || E'2. Toma signos vitales antes de levantarlo (TA, FC, SpO2) y regístralos.\n'
                || E'3. Siéntalo al borde de la cama 2 a 3 minutos antes de ponerlo de pie.\n'
                || E'4. Camina a su lado por el pasillo con apoyo, a su ritmo, con pausas cuando lo pida.\n'
                || E'5. Al volver, toma de nuevo signos vitales y registra distancia, tiempo y tolerancia.',
    precautions  = E'- No inicies la caminata sin acompañamiento ni con el paciente mareado o con dolor no controlado.\n'
                || E'- No tires de los brazos ni del tórax: protege la herida esternal (sin empujar con los brazos).\n'
                || E'- No continúes si la SpO2 baja de 90 %, la FC supera 120 lpm, hay disnea, sudoración o palidez: detente, siéntalo y avisa.\n'
                || E'- No la reprogrames sin registrar el motivo.',
    relevant_info = E'Actividad vencida en la mañana por causa externa; priorizarla en este turno. '
                 || E'Drenaje torácico retirado: revisar el apósito antes y después. '
                 || E'Materiales: calzado antideslizante, silla de apoyo en el pasillo y pulsioxímetro portátil.'
WHERE title = 'Primera ambulación en pasillo';

UPDATE tasks SET
    instructions = E'Retiro realizado por el médico tratante con apoyo de enfermería. Vigilar apósito y patrón respiratorio después del retiro.',
    precautions  = E'- No retirar el apósito oclusivo antes de lo indicado.\n'
                || E'- Avisar si hay dificultad respiratoria, sangrado o fuga de aire en el sitio.',
    relevant_info = E'Actividad completada; se conserva como referencia del episodio.'
WHERE title = 'Retiro de drenaje torácico';

-- Pendientes sin responsable quedan a cargo de quien tiene el turno y entregó (enfermera1);
-- al confirmar una entrega SBAR pasan a quien la recibe.
INSERT INTO task_assignments (task_id, user_id)
SELECT t.id, u.id
FROM tasks t, users u
WHERE u.username = 'enfermera1'
  AND t.status <> 'COMPLETED'
  AND NOT EXISTS (SELECT 1 FROM task_assignments a WHERE a.task_id = t.id);
