-- CardioCare — Fase 6: registro de solicitudes IA (RF-16 / anexo §20).
-- Solo metadatos: usuario, episodio, versión del generador y estado.
-- El contexto enviado y el borrador NO se persisten (sin volcar contenido clínico).

CREATE TABLE ai_requests (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES users(id),
    episode_id BIGINT      REFERENCES care_episodes(id),
    generator  VARCHAR(40),
    status     VARCHAR(20) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_ai_requests_user ON ai_requests (user_id);
CREATE INDEX idx_ai_requests_episode ON ai_requests (episode_id);

INSERT INTO permissions (code, description) VALUES
    ('ai:read', 'Solicitar borradores de resumen a CardioCare AI');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name IN ('ADMIN', 'JEFE_ENFERMERIA', 'ENFERMERO', 'MEDICO')
  AND p.code = 'ai:read';
