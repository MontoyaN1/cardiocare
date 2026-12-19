-- Correcciones y anulaciones de registros clínicos (trazabilidad, AGENTS.md):
-- nada se borra. Corregir guarda la versión anterior; anular marca el registro
-- con motivo, fecha y usuario, y lo excluye de tendencias e IA.

ALTER TABLE vital_sign_records
    ADD COLUMN corrected_at      TIMESTAMPTZ,
    ADD COLUMN corrected_by      BIGINT REFERENCES users(id),
    ADD COLUMN correction_reason TEXT,
    ADD COLUMN annulled_at       TIMESTAMPTZ,
    ADD COLUMN annulled_by       BIGINT REFERENCES users(id),
    ADD COLUMN annul_reason      TEXT;

ALTER TABLE clinical_notes
    ADD COLUMN corrected_at      TIMESTAMPTZ,
    ADD COLUMN corrected_by      BIGINT REFERENCES users(id),
    ADD COLUMN correction_reason TEXT,
    ADD COLUMN annulled_at       TIMESTAMPTZ,
    ADD COLUMN annulled_by       BIGINT REFERENCES users(id),
    ADD COLUMN annul_reason      TEXT;

-- Versión previa a cada corrección (una fila por corrección).
CREATE TABLE vital_sign_record_versions (
    id                 BIGSERIAL PRIMARY KEY,
    record_id          BIGINT      NOT NULL REFERENCES vital_sign_records(id),
    systolic_pressure  NUMERIC(6, 2),
    diastolic_pressure NUMERIC(6, 2),
    heart_rate         NUMERIC(6, 2),
    respiratory_rate   NUMERIC(6, 2),
    oxygen_saturation  NUMERIC(5, 2),
    temperature        NUMERIC(4, 2),
    replaced_by        BIGINT      NOT NULL REFERENCES users(id),
    replaced_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reason             TEXT        NOT NULL
);
CREATE INDEX idx_vital_versions_record ON vital_sign_record_versions (record_id);

CREATE TABLE clinical_note_versions (
    id          BIGSERIAL PRIMARY KEY,
    note_id     BIGINT      NOT NULL REFERENCES clinical_notes(id),
    content     TEXT        NOT NULL,
    replaced_by BIGINT      NOT NULL REFERENCES users(id),
    replaced_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reason      TEXT        NOT NULL
);
CREATE INDEX idx_note_versions_note ON clinical_note_versions (note_id);
