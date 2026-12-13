-- Cierre de deuda empalme: permisos admin de usuarios, médico ficticio (sin handovers:receive)
-- y tabla de revisiones humanas del borrador IA (sin persistir el texto clínico).

INSERT INTO permissions (code, description) VALUES
    ('users:read',  'Consultar usuarios y roles del prototipo'),
    ('users:write', 'Registrar usuarios ficticios y asignar roles');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'ADMIN' AND p.code IN ('users:read', 'users:write');

-- Médico ficticio (contraseña local: medico123). Rol MEDICO no tiene handovers:receive (V9).
INSERT INTO users (username, password_hash, full_name) VALUES
    ('medico1', '{bcrypt}$2b$10$01duOq.KIIivEMfv8UGgGOA5f7OIfddQqly9JcpFzYY2HQV93Q22q', 'Andrés Duarte Salazar');

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u, roles r WHERE u.username = 'medico1' AND r.name = 'MEDICO';

CREATE TABLE ai_draft_reviews (
    id         BIGSERIAL PRIMARY KEY,
    episode_id BIGINT      NOT NULL REFERENCES care_episodes(id),
    user_id    BIGINT      NOT NULL REFERENCES users(id),
    decision   VARCHAR(20) NOT NULL,
    comment    VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_ai_draft_reviews_episode ON ai_draft_reviews (episode_id);
