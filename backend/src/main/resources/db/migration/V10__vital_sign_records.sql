-- CardioCare — Fase 3 (relevo A): signos vitales (RF-09). Solo crear/consultar:
-- los registros clínicos conservan trazabilidad y no se editan ni borran.

CREATE TABLE vital_sign_records (
    id                 BIGSERIAL PRIMARY KEY,
    episode_id         BIGINT       NOT NULL REFERENCES care_episodes(id),
    professional_id    BIGINT       NOT NULL REFERENCES users(id),
    systolic_pressure  NUMERIC(6,2),
    diastolic_pressure NUMERIC(6,2),
    heart_rate         NUMERIC(6,2),
    respiratory_rate   NUMERIC(6,2),
    oxygen_saturation  NUMERIC(5,2),
    temperature        NUMERIC(4,2),
    recorded_at        TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_vitals_episode ON vital_sign_records (episode_id);
CREATE INDEX idx_vitals_recorded ON vital_sign_records (recorded_at);
