import { BadgeTone } from '@cardiocare/shared';

/** Estado visible de un registro clínico: vigente, corregido (con historial) o anulado. */
export function recordState(r: { correctedAt?: string | null; annulledAt?: string | null }): { label: string; tone: BadgeTone } {
  if (r.annulledAt) return { label: 'Anulado', tone: 'danger' };
  if (r.correctedAt) return { label: 'Corregido', tone: 'info' };
  return { label: 'Vigente', tone: 'success' };
}
