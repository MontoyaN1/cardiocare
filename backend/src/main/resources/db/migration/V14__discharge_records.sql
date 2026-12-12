-- Fase 5 (relevo A): alta hospitalaria — documenta el egreso y cierra el episodio
-- (flujo demo §14: "El médico autorizado registra la decisión de alta").
CREATE TABLE discharge_records (
    id             BIGSERIAL PRIMARY KEY,
    episode_id     BIGINT      NOT NULL UNIQUE REFERENCES care_episodes(id),
    authorized_by  BIGINT      NOT NULL REFERENCES users(id),
    discharge_date TIMESTAMPTZ NOT NULL,
    instructions   TEXT,
    follow_up      TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_discharge_episode ON discharge_records (episode_id);

-- Decisión médica: solo MEDICO y ADMIN autorizan el alta (insert filtrado, lección V9)
INSERT INTO permissions (code, description) VALUES
    ('episodes:discharge', 'Autorizar el alta hospitalaria y cierre del episodio');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE p.code = 'episodes:discharge' AND r.name IN ('MEDICO', 'ADMIN');
