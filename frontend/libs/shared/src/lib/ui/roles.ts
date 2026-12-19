const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Administración',
  JEFE_ENFERMERIA: 'Jefatura de enfermería',
  ENFERMERO: 'Enfermería',
  MEDICO: 'Medicina',
};

/** Etiqueta legible de los roles de un profesional (p. ej. `ENFERMERO` → «Enfermería»). */
export function roleLabel(roles: readonly string[] | null | undefined): string {
  if (!roles?.length) return 'Rol no disponible';
  return roles.map((role) => ROLE_LABELS[role] ?? role).join(', ');
}
