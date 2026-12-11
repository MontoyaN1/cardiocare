import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  API_BASE_URL,
  EstadoTarea,
  Nota,
  NotaNueva,
  RegistroVital,
  RegistroVitalNuevo,
  Tarea,
  TareaNueva,
} from '@cardiocare/shared';
import { Observable } from 'rxjs';

export const EPISODES_URL = `${API_BASE_URL}/care-episodes`;
export const PATIENTS_URL = `${API_BASE_URL}/patients`;
export const VITALS_URL = `${API_BASE_URL}/vital-sign-records`;
export const NOTES_URL = `${API_BASE_URL}/clinical-notes`;
export const TASKS_URL = `${API_BASE_URL}/tasks`;

export const TASK_PAGE_SIZE = 10;

/** Flujo permitido por el contrato: PENDING → IN_PROGRESS → COMPLETED (sin retrocesos ni saltos). */
export const NEXT_STATUS: Record<EstadoTarea, { next: EstadoTarea; action: string } | null> = {
  PENDING: { next: 'IN_PROGRESS', action: 'Iniciar' },
  IN_PROGRESS: { next: 'COMPLETED', action: 'Completar' },
  COMPLETED: null,
};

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

  changeTaskStatus(id: number, status: EstadoTarea): Observable<Tarea> {
    return this.http.patch<Tarea>(`${TASKS_URL}/${id}/status`, { status });
  }
}
