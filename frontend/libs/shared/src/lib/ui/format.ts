const EMPTY = '—';
const dateFmt = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' });
const dateTimeFmt = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' });

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Fecha sin hora (p. ej. nacimiento `2000-01-31`): se interpreta como fecha local, sin desfase de zona. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return EMPTY;
  const date = DATE_ONLY.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return Number.isNaN(date.getTime()) ? EMPTY : dateFmt.format(date);
}

/** Instante ISO-8601 mostrado en la zona local del usuario. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return EMPTY;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? EMPTY : dateTimeFmt.format(date);
}

/** Valor para `<input type="datetime-local">` (hora local, sin zona). */
export function toDateTimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
