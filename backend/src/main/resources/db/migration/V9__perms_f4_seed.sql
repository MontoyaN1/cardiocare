-- CardioCare — Fase 4: permisos nuevos + seed ficticio para flujos de transferencia.
-- handovers:receive es un permiso propio (riesgo F4: "recibir turno" ≠ "crear entrega").

INSERT INTO permissions (code, description) VALUES
    ('tasks:read',       'Consultar actividades asistenciales'),
    ('tasks:write',      'Crear y actualizar actividades'),
    ('shifts:read',      'Consultar turnos y asignaciones'),
    ('shifts:write',     'Administrar turnos y asignaciones'),
    ('handovers:read',   'Consultar entregas de turno'),
    ('handovers:write',  'Preparar entregas de turno'),
    ('handovers:receive','Confirmar la recepción de una entrega de turno');

-- ADMIN obtiene solo los permisos nuevos (los viejos ya estaban asignados en V2)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'ADMIN'
  AND p.code IN ('tasks:read', 'tasks:write', 'shifts:read', 'shifts:write',
                 'handovers:read', 'handovers:write', 'handovers:receive');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'JEFE_ENFERMERIA'
  AND p.code IN ('tasks:read', 'tasks:write', 'shifts:read', 'shifts:write',
                 'handovers:read', 'handovers:write', 'handovers:receive');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'ENFERMERO'
  AND p.code IN ('tasks:read', 'tasks:write', 'shifts:read',
                 'handovers:read', 'handovers:write', 'handovers:receive');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'MEDICO'
  AND p.code IN ('tasks:read', 'tasks:write', 'handovers:read');

-- Segundo profesional ficticio (contraseña local: enfermera123 — hash BCrypt prefijado)
INSERT INTO users (username, password_hash, full_name) VALUES
    ('enfermera1', '{bcrypt}$2a$10$VmoTUnPBuqbvStGejnK5dOKPE7qxQO.E5Rq48GDKT3dTD2bbZtbKq', 'Laura Restrepo Mejía');

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u, roles r WHERE u.username = 'enfermera1' AND r.name = 'ENFERMERO';

-- Actividades demo del episodio 1: 2 pendientes (transferibles) + 1 completada
INSERT INTO tasks (episode_id, title, description, status) VALUES
    (1, 'Control de drenaje torácico', 'Registrar débito y características cada 4 horas', 'PENDING'),
    (1, 'Movilización temprana', 'Ambulación asistida en pasillo dos veces por turno', 'PENDING'),
    (1, 'Curación de herida quirúrgica', NULL, 'COMPLETED');

INSERT INTO task_assignments (task_id, user_id)
SELECT t.id, u.id FROM tasks t, users u WHERE u.username = 'admin';

-- Turno demo con ambos profesionales asignados
INSERT INTO shifts (name, starts_at, ends_at) VALUES
    ('Turno noche UCI 7-8 dic', '2026-12-07T19:00:00-05:00', '2026-12-08T07:00:00-05:00');

INSERT INTO shift_assignments (shift_id, user_id)
SELECT s.id, u.id FROM shifts s, users u
WHERE s.name = 'Turno noche UCI 7-8 dic' AND u.username IN ('admin', 'enfermera1');
