-- CardioCare — Fase 4: entregas de turno SBAR (RF-13).
-- received_at NULL = pendiente de confirmación de recepción; no se agrega
-- columna de estado redundante. Un episodio puede tener varias entregas.

CREATE TABLE shift_handovers (
    id             BIGSERIAL PRIMARY KEY,
    episode_id     BIGINT      NOT NULL REFERENCES care_episodes(id),
    delivered_by   BIGINT      NOT NULL REFERENCES users(id),
    received_by    BIGINT      REFERENCES users(id),
    situation      TEXT        NOT NULL,
    background     TEXT        NOT NULL,
    assessment     TEXT        NOT NULL,
    recommendation TEXT        NOT NULL,
    delivered_at   TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    received_at    TIMESTAMPTZ
);
CREATE INDEX idx_handovers_episode ON shift_handovers (episode_id);
CREATE INDEX idx_handovers_delivered ON shift_handovers (delivered_by);
