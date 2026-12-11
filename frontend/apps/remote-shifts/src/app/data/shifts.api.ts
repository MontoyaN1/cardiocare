import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL, Handover, HandoverNuevo, Turno, TurnoNuevo } from '@cardiocare/shared';
import { Observable } from 'rxjs';

export const SHIFTS_URL = `${API_BASE_URL}/shifts`;
export const HANDOVERS_URL = `${API_BASE_URL}/shift-handovers`;
export const EPISODES_URL = `${API_BASE_URL}/care-episodes`;
export const TASKS_URL = `${API_BASE_URL}/tasks`;

export const PAGE_SIZE = 10;

/** Las 4 secciones SBAR, en orden, con la ayuda que ve quien entrega el turno. */
export const SBAR_SECTIONS = [
  { key: 'situation', letter: 'S', title: 'Situación', hint: 'Estado actual del paciente.' },
  { key: 'background', letter: 'B', title: 'Antecedentes', hint: 'Antecedentes relevantes del episodio.' },
  { key: 'assessment', letter: 'A', title: 'Evaluación', hint: 'Tu evaluación como profesional que entrega.' },
  { key: 'recommendation', letter: 'R', title: 'Recomendación', hint: 'Qué debe hacer el equipo entrante.' },
] as const;

export type SbarKey = (typeof SBAR_SECTIONS)[number]['key'];

/** Entrega pendiente = aún sin confirmar la recepción. */
export function isPending(h: Pick<Handover, 'receivedAt'>): boolean {
  return !h.receivedAt;
}

/** Escrituras del dominio de turnos. Las lecturas usan `httpResource` en cada componente. */
@Injectable({ providedIn: 'root' })
export class ShiftsApi {
  private readonly http = inject(HttpClient);

  createShift(body: TurnoNuevo): Observable<Turno> {
    return this.http.post<Turno>(SHIFTS_URL, body);
  }

  assign(shiftId: number, userId: number): Observable<Turno> {
    return this.http.post<Turno>(`${SHIFTS_URL}/${shiftId}/assignments`, { userId });
  }

  createHandover(body: HandoverNuevo): Observable<Handover> {
    return this.http.post<Handover>(HANDOVERS_URL, body);
  }

  /** La identidad de quien recibe la verifica el backend; aquí solo se informa la de la sesión. */
  confirmHandover(id: number, receivedBy: number): Observable<Handover> {
    return this.http.post<Handover>(`${HANDOVERS_URL}/${id}/confirm`, { receivedBy });
  }
}
