import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL, Alta, AltaNueva, Episodio, EpisodioNuevo, Paciente, PacienteNuevo } from '@cardiocare/shared';
import { Observable } from 'rxjs';

export const PATIENTS_URL = `${API_BASE_URL}/patients`;
export const EPISODES_URL = `${API_BASE_URL}/care-episodes`;

/** Tamaño inicial del listado con scroll (el contrato admite 1–100). */
export const DEFAULT_PAGE_SIZE = 30;
export const PAGE_SIZE_STEP = 30;
export const PAGE_SIZE_MAX = 100;

/** El contrato deja `sex` como texto libre; se muestra legible sin descartar otros valores. */
export function sexLabel(value: string | null | undefined): string {
  if (!value) return '—';
  const known: Record<string, string> = { F: 'Femenino', M: 'Masculino' };
  return known[value.toUpperCase()] ?? value;
}

/** Escrituras del dominio clínico. Las lecturas usan `httpResource` en cada página. */
@Injectable({ providedIn: 'root' })
export class ClinicalApi {
  private readonly http = inject(HttpClient);

  createPatient(body: PacienteNuevo): Observable<Paciente> {
    return this.http.post<Paciente>(PATIENTS_URL, body);
  }

  createEpisode(body: EpisodioNuevo): Observable<Episodio> {
    return this.http.post<Episodio>(EPISODES_URL, body);
  }

  /** Detalle de un episodio por id (contrato GET /care-episodes/{id}). */
  getEpisode(id: number): Observable<Episodio> {
    return this.http.get<Episodio>(`${EPISODES_URL}/${id}`);
  }

  /** Alta hospitalaria: decisión médica definitiva (cierra el episodio). Requiere `episodes:discharge`. */
  discharge(episodeId: number, body: AltaNueva): Observable<Alta> {
    return this.http.post<Alta>(`${EPISODES_URL}/${episodeId}/discharge`, body);
  }

  /** Elimina un episodio ACTIVE creado por error. Requiere `episodes:write`. */
  deleteEpisode(id: number): Observable<void> {
    return this.http.delete<void>(`${EPISODES_URL}/${id}`);
  }
}
