import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  AiBorrador,
  Anulacion,
  API_BASE_URL,
  EstadoTarea,
  Nota,
  NotaCorreccion,
  NotaNueva,
  RegistroVital,
  RegistroVitalCorreccion,
  RegistroVitalNuevo,
  Tarea,
  TareaEdicion,
  TareaNueva,
} from '@cardiocare/shared';
import { Observable } from 'rxjs';

export const EPISODES_URL = `${API_BASE_URL}/care-episodes`;
export const PATIENTS_URL = `${API_BASE_URL}/patients`;
export const VITALS_URL = `${API_BASE_URL}/vital-sign-records`;
export const NOTES_URL = `${API_BASE_URL}/clinical-notes`;
export const TASKS_URL = `${API_BASE_URL}/tasks`;

export const TASK_PAGE_SIZE = 30;
export const TASK_PAGE_STEP = 30;
export const TASK_PAGE_MAX = 100;

/** Flujo permitido por el contrato: PENDING → IN_PROGRESS → COMPLETED (sin retrocesos ni saltos). */
export const NEXT_STATUS: Record<EstadoTarea, { next: EstadoTarea; action: string } | null> = {
  PENDING: { next: 'IN_PROGRESS', action: 'Iniciar' },
  IN_PROGRESS: { next: 'COMPLETED', action: 'Completar' },
  COMPLETED: null,
};

const SOURCE_LABELS: Record<string, string> = {
  vital_sign_records: 'Signos vitales',
  clinical_notes: 'Nota de evolución',
  tasks: 'Actividad',
  shift_handovers: 'Entrega de turno',
  care_episodes: 'Episodio',
  patients: 'Paciente',
};

/** Etiqueta legible de la tabla fuente que cita el borrador (si no se conoce, se muestra tal cual). */
export function sourceLabel(table: string): string {
  return SOURCE_LABELS[table] ?? table;
}

/** Vencida: tiene fecha límite pasada y aún no está completada (RF-12). */
export function isOverdue(task: Pick<Tarea, 'status' | 'dueDate'>, now: number = Date.now()): boolean {
  if (task.status === 'COMPLETED' || !task.dueDate) return false;
  const due = new Date(task.dueDate).getTime();
  return Number.isFinite(due) && due < now;
}

/** Escrituras del dominio de cuidado. Las lecturas usan `httpResource` en cada componente. */
@Injectable({ providedIn: 'root' })
export class CareApi {
  private readonly http = inject(HttpClient);

  createVital(body: RegistroVitalNuevo): Observable<RegistroVital> {
    return this.http.post<RegistroVital>(VITALS_URL, body);
  }

  createNote(body: NotaNueva): Observable<Nota> {
    return this.http.post<Nota>(NOTES_URL, body);
  }

  createTask(body: TareaNueva): Observable<Tarea> {
    return this.http.post<Tarea>(TASKS_URL, body);
  }

  /** Solicita un borrador de resumen (POST sin cuerpo). Con la IA caída responde 200 con status UNAVAILABLE. */
  requestSummary(episodeId: number): Observable<AiBorrador> {
    return this.http.post<AiBorrador>(`${API_BASE_URL}/ai/episodes/${episodeId}/summary`, null);
  }

  /** Registra la decisión humana sobre el borrador (no crea notas clínicas). */
  reviewAiDraft(episodeId: number, decision: 'ACCEPTED' | 'CORRECTED' | 'DISCARDED', comment?: string) {
    return this.http.post(`${API_BASE_URL}/ai/episodes/${episodeId}/summary/review`, {
      decision,
      comment: comment ?? null,
    });
  }

  changeTaskStatus(id: number, status: EstadoTarea): Observable<Tarea> {
    return this.http.patch<Tarea>(`${TASKS_URL}/${id}/status`, { status });
  }

  editTask(id: number, body: TareaEdicion): Observable<Tarea> {
    return this.http.put<Tarea>(`${TASKS_URL}/${id}`, body);
  }

  deleteTask(id: number): Observable<void> {
    return this.http.delete<void>(`${TASKS_URL}/${id}`);
  }

  /** Corrección auditada: el servidor guarda la versión anterior. */
  correctVital(id: number, body: RegistroVitalCorreccion): Observable<RegistroVital> {
    return this.http.put<RegistroVital>(`${VITALS_URL}/${id}`, body);
  }

  /** Anulación con motivo: el registro se conserva marcado como anulado. */
  annulVital(id: number, reason: string): Observable<RegistroVital> {
    return this.http.post<RegistroVital>(`${VITALS_URL}/${id}/annul`, { reason } satisfies Anulacion);
  }

  correctNote(id: number, body: NotaCorreccion): Observable<Nota> {
    return this.http.put<Nota>(`${NOTES_URL}/${id}`, body);
  }

  annulNote(id: number, reason: string): Observable<Nota> {
    return this.http.post<Nota>(`${NOTES_URL}/${id}/annul`, { reason } satisfies Anulacion);
  }
}
