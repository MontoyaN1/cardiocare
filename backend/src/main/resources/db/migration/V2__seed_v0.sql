-- CardioCare — Fase 0: seed v0 con datos 100% ficticios (regla dura 1).
-- Solo para smoke local y evaluación de la IA; nunca datos reales.

INSERT INTO roles (name, description) VALUES
    ('ADMIN',            'Administración de usuarios, roles y auditoría'),
    ('JEFE_ENFERMERIA',  'Pacientes, personal, turnos y actividades'),
    ('ENFERMERO',        'Seguimiento clínico, medicamentos, actividades y entrega de turno'),
    ('MEDICO',           'Historia clínica, órdenes, evolución y autorizaciones');

INSERT INTO permissions (code, description) VALUES
    ('patients:read',  'Consultar pacientes'),
    ('patients:write', 'Registrar pacientes'),
    ('episodes:read',  'Consultar episodios'),
    ('episodes:write', 'Crear episodios');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p WHERE r.name = 'ADMIN';

-- Usuario smoke local; Fase 1 usa BCrypt real
INSERT INTO users (username, password_hash, full_name) VALUES
    ('admin', '{noop}admin123', 'Administrador CardioCare');

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u, roles r WHERE u.username = 'admin' AND r.name = 'ADMIN';

-- Pacientes ficticios
INSERT INTO patients (document_type, document_number, first_name, last_name, birth_date, sex) VALUES
    ('CC', '1000000001', 'Ana María',   'Torres Gómez',   '1958-04-12', 'F'),
    ('CC', '1000000002', 'Carlos Enrique', 'Peña Rueda',  '1963-09-30', 'M');

-- Episodios postoperatorios ficticios
INSERT INTO care_episodes (patient_id, admission_date, discharge_date, status) VALUES
    (1, NOW() - INTERVAL '5 days', NULL, 'ACTIVE'),
    (2, NOW() - INTERVAL '3 days', NULL, 'ACTIVE'),
    (2, NOW() - INTERVAL '40 days', NOW() - INTERVAL '32 days', 'CLOSED');
