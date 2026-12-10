-- CardioCare — Fase 4: turnos y asignaciones de personal (RF-06/RF-07).
-- Un turno puede tener varios profesionales asignados (regla de negocio del spec).

CREATE TABLE shifts (
    id         BIGSERIAL PRIMARY KEY,
    name       VARCHAR(80) NOT NULL,
    starts_at  TIMESTAMPTZ NOT NULL,
    ends_at    TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (ends_at > starts_at)
);
CREATE INDEX idx_shifts_starts ON shifts (starts_at);

CREATE TABLE shift_assignments (
    id         BIGSERIAL PRIMARY KEY,
    shift_id   BIGINT      NOT NULL REFERENCES shifts(id),
    user_id    BIGINT      NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (shift_id, user_id)
);
