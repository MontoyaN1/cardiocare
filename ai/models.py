from pydantic import BaseModel


class Fuente(BaseModel):
    table: str
    id: int


class Item(BaseModel):
    text: str
    source: Fuente


class Seccion(BaseModel):
    title: str
    items: list[Item]


class EpisodeBrief(BaseModel):
    id: int
    patientName: str
    admissionDate: str
    dischargeDate: str | None = None
    status: str


class VitalBrief(BaseModel):
    id: int
    recordedAt: str
    heartRate: float | None = None
    systolicPressure: float | None = None
    diastolicPressure: float | None = None
    oxygenSaturation: float | None = None
    temperature: float | None = None


class NoteBrief(BaseModel):
    id: int
    createdAt: str
    content: str


class TaskBrief(BaseModel):
    id: int
    title: str
    status: str
    dueDate: str | None = None
    overdue: bool = False


class HandoverBrief(BaseModel):
    id: int
    deliveredAt: str
    receivedAt: str | None = None


class EpisodeContext(BaseModel):
    """Contexto limitado que arma Spring: solo lo necesario para el resumen.
    FastAPI nunca ve credenciales ni consultas directas a la BD (regla dura 5)."""

    episode: EpisodeBrief
    vitals: list[VitalBrief] = []
    notes: list[NoteBrief] = []
    pendingTasks: list[TaskBrief] = []
    completedTasks: list[TaskBrief] = []
    handovers: list[HandoverBrief] = []


class SummaryDraft(BaseModel):
    status: str = "OK"
    generator: str
    sections: list[Seccion]
