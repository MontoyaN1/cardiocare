-- CardioCare — Fase 3 (relevo A): notas clínicas de evolución (RF-09/RF-14).
-- Igual que los vitales: solo crear/consultar, sin ediciones silenciosas.

CREATE TABLE clinical_notes (
    id          BIGSERIAL PRIMARY KEY,
    episode_id  BIGINT      NOT NULL REFERENCES care_episodes(id),
    professional_id BIGINT  NOT NULL REFERENCES users(id),
    content     TEXT        NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_notes_episode ON clinical_notes (episode_id);
