-- CardioCare — Fase 4: modelo de actividades (el plan §6 permite a A avanzar
-- tasks en paralelo con F3: el handover transfiere pendientes, que nacen aquí).
-- medical_order_id queda para el MVP ampliado (órdenes médicas).

CREATE TABLE tasks (
    id          BIGSERIAL PRIMARY KEY,
    episode_id  BIGINT      NOT NULL REFERENCES care_episodes(id),
    title       VARCHAR(150) NOT NULL,
    description TEXT,
    status      VARCHAR(30) NOT NULL DEFAULT 'PENDING'
                CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED')),
    due_date    TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_tasks_episode ON tasks (episode_id);
CREATE INDEX idx_tasks_status ON tasks (status);

-- Historial de asignaciones: la última fila por task es la vigente.
-- Transferir una actividad crea una fila nueva; nunca borra las previas (regla 7.5).
CREATE TABLE task_assignments (
    id          BIGSERIAL PRIMARY KEY,
    task_id     BIGINT     NOT NULL REFERENCES tasks(id),
    user_id     BIGINT     NOT NULL REFERENCES users(id),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_task_assignments_task ON task_assignments (task_id);
CREATE INDEX idx_task_assignments_user ON task_assignments (user_id);
