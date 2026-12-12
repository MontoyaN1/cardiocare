-- Fase 5 (relevo A): dataset demo v2 — guion completo del flujo demo §14
-- Paciente ficticio postoperatorio con episodio vivo: vitales mejorantes,
-- evolución documentada, actividades pendientes (una vencida para el flujo de
-- transferencia), turno del día y entrega SBAR sin confirmar (lista para la demo).

INSERT INTO patients (document_type, document_number, first_name, last_name, birth_date, sex) VALUES
    ('CC', '1010200444', 'Pedro', 'Demo Salazar', '1978-03-14', 'MASCULINO');

INSERT INTO care_episodes (patient_id, admission_date, status)
SELECT id, CURRENT_TIMESTAMP - INTERVAL '2 days', 'ACTIVE'
FROM patients WHERE document_number = '1010200444';

-- Serie de vitales con tendencia mejorante (última hace 2 horas)
INSERT INTO vital_sign_records (episode_id, professional_id, systolic_pressure, diastolic_pressure,
                                heart_rate, oxygen_saturation, temperature, recorded_at)
SELECT e.id, u.id, v.systolic, v.diastolic, v.hr, v.spo2, v.temp, CURRENT_TIMESTAMP - v.hace
FROM care_episodes e, users u,
     (VALUES (138.0, 88.0, 101.0, 92.0, 38.1, INTERVAL '36 hours'),
             (128.0, 82.0, 94.0, 95.0, 37.6, INTERVAL '24 hours'),
             (120.0, 78.0, 88.0, 97.0, 37.0, INTERVAL '2 hours'))
     AS v(systolic, diastolic, hr, spo2, temp, hace)
WHERE e.patient_id = (SELECT id FROM patients WHERE document_number = '1010200444')
  AND u.username = 'enfermera1';

-- Evolución documentada
INSERT INTO clinical_notes (episode_id, professional_id, content, created_at)
SELECT e.id, u.id, n.contenido, CURRENT_TIMESTAMP - n.hace
FROM care_episodes e, users u,
     (VALUES ('Postoperatorio de reemplazo valvular aórtico sin complicaciones. Dolor 3/10 con analgesia habitual. Drenaje torácico con débito serohemático en disminución.', INTERVAL '30 hours'),
             ('Paciente ambula en habitación con apoyo. Retiro de drenaje programado. Continúa plan de movilización temprana y control de signos vitales por turno.', INTERVAL '6 hours'))
     AS n(contenido, hace)
WHERE e.patient_id = (SELECT id FROM patients WHERE document_number = '1010200444')
  AND u.username = 'admin';

-- Actividades: 1 completada + 2 pendientes (una vencida, motor de la transferencia SBAR)
INSERT INTO tasks (episode_id, title, description, status, due_date)
SELECT e.id, t.titulo, t.descripcion, t.estado, t.vence
FROM care_episodes e,
     (VALUES ('Retiro de drenaje torácico', 'Retiro programado por médico tratante', 'COMPLETED', CURRENT_TIMESTAMP - INTERVAL '8 hours'),
             ('Control de dolor y analgesia', 'Registrar escala del dolor antes y después de cada administración', 'PENDING', CURRENT_TIMESTAMP + INTERVAL '6 hours'),
             ('Primera ambulación en pasillo', 'Acompañar con fisioterapia y registrar tolerancia', 'PENDING', CURRENT_TIMESTAMP - INTERVAL '4 hours'))
     AS t(titulo, descripcion, estado, vence)
WHERE e.patient_id = (SELECT id FROM patients WHERE document_number = '1010200444');

-- Turno demo del día con ambos profesionales asignados
INSERT INTO shifts (name, starts_at, ends_at)
VALUES ('Turno demo v2 (día)', CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP + INTERVAL '6 hours');

INSERT INTO shift_assignments (shift_id, user_id)
SELECT s.id, u.id FROM shifts s, users u
WHERE s.name = 'Turno demo v2 (día)' AND u.username IN ('admin', 'enfermera1');

-- Entrega SBAR pendiente de confirmación (paso de la demo §14: transferir actividades)
INSERT INTO shift_handovers (episode_id, delivered_by, received_by, situation, background,
                             assessment, recommendation, delivered_at)
SELECT e.id, u.id, NULL,
       'Pedro Demo Salazar, día 2 postoperatorio de reemplazo valvular aórtico. Hemodinámicamente estable.',
       'Sin complicaciones quirúrgicas. Drenaje retirado hace 8 horas. Analgesia con mejor respuesta.',
       'Evolución favorable. Pendiente ambulación completa en pasillo; actividad vencida por lluvia de la mañana.',
       'Mantener controles de vitales por turno, priorizar la ambulación pendiente y vigilar TA por si reaparece taquicardia.',
       CURRENT_TIMESTAMP - INTERVAL '1 hour'
FROM care_episodes e, users u
WHERE e.patient_id = (SELECT id FROM patients WHERE document_number = '1010200444')
  AND u.username = 'enfermera1';
