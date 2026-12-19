// Sin imports a propósito: la compuerta B-3 carga este archivo con Node para compararlo con
// `contracts/openapi.yaml` (RegistroVitalNuevo) y detectar rangos desalineados con el contrato.

export type VitalKey =
  | 'systolicPressure'
  | 'diastolicPressure'
  | 'heartRate'
  | 'respiratoryRate'
  | 'oxygenSaturation'
  | 'temperature';

export interface VitalField {
  readonly key: VitalKey;
  readonly label: string;
  readonly unit: string;
  readonly min: number;
  readonly max: number;
}

/** Rangos fisiológicos aceptados; deben coincidir con `RegistroVitalNuevo` del contrato. */
export const VITAL_FIELDS: readonly VitalField[] = [
  { key: 'systolicPressure', label: 'Presión sistólica', unit: 'mmHg', min: 20, max: 300 },
  { key: 'diastolicPressure', label: 'Presión diastólica', unit: 'mmHg', min: 10, max: 200 },
  { key: 'heartRate', label: 'Frecuencia cardíaca', unit: 'lpm', min: 0, max: 300 },
  { key: 'respiratoryRate', label: 'Frecuencia respiratoria', unit: 'rpm', min: 0, max: 80 },
  { key: 'oxygenSaturation', label: 'Saturación de oxígeno', unit: '%', min: 0, max: 100 },
  { key: 'temperature', label: 'Temperatura', unit: '°C', min: 25, max: 45 },
];

/** Devuelve el mensaje de error de un valor escrito, o `null` si es válido o está vacío (campo opcional). */
export function vitalError(field: VitalField, raw: string): string | null {
  const text = raw.trim().replace(',', '.');
  if (text === '') return null;
  const value = Number(text);
  if (!Number.isFinite(value)) return `${field.label}: ingresa un número.`;
  if (value < field.min || value > field.max) {
    return `${field.label}: debe estar entre ${field.min} y ${field.max} ${field.unit}.`;
  }
  return null;
}
