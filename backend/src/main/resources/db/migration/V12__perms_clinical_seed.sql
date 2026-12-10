-- CardioCare — Fase 3: permisos clínicos + seed demo (datos 100% ficticios).

INSERT INTO permissions (code, description) VALUES
    ('vitals:read',  'Consultar signos vitales'),
    ('vitals:write', 'Registrar signos vitales'),
    ('notes:read',   'Consultar notas clínicas'),
    ('notes:write',  'Registrar notas clínicas');

-- Solo los códigos nuevos para cada rol (lección de V9: nunca cross join sin filtro)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'ADMIN'
  AND p.code IN ('vitals:read', 'vitals:write', 'notes:read', 'notes:write');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'JEFE_ENFERMERIA'
  AND p.code IN ('vitals:read', 'vitals:write', 'notes:read', 'notes:write');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'ENFERMERO'
  AND p.code IN ('vitals:read', 'vitals:write', 'notes:read', 'notes:write');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'MEDICO'
  AND p.code IN ('vitals:read', 'vitals:write', 'notes:read', 'notes:write');

-- Registros demo del episodio 1 (dos tomas y una nota de evolución)
INSERT INTO vital_sign_records
    (episode_id, professional_id, systolic_pressure, diastolic_pressure,
     heart_rate, respiratory_rate, oxygen_saturation, temperature, recorded_at)
SELECT 1, u.id, v.systolic, v.diastolic, v.hr, v.rr, v.spo2, v.temp, NOW() - v.hace
FROM users u,
     (VALUES
        (118.00::numeric, 76.00::numeric, 72.00::numeric, 16.00::numeric, 98.00::numeric, 36.60::numeric, INTERVAL '1 day'),
        (126.00::numeric, 82.00::numeric, 88.00::numeric, 20.00::numeric, 95.00::numeric, 37.40::numeric, INTERVAL '3 days')
     ) AS v(systolic, diastolic, hr, rr, spo2, temp, hace)
WHERE u.username = 'admin';

INSERT INTO clinical_notes (episode_id, professional_id, content)
SELECT 1, u.id, 'Evolución sin complicaciones quirúrgicas. Dolor controlado con analgesia habitual. Se mantiene plan de movilización temprana.'
FROM users u WHERE u.username = 'admin';
