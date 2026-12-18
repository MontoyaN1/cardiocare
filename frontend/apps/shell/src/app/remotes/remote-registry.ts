import type { Access, CcIconName } from '@cardiocare/shared';

/**
 * Catálogo de remotes conocidos por el shell. Qué remotes están DISPONIBLES lo decide
 * `federation.manifest.json` (URLs por entorno, nunca hardcodeadas aquí): las tiles de
 * inicio y las rutas se construyen a partir del cruce catálogo ↔ manifest ↔ permisos.
 */
export interface RemoteDefinition {
  /** Nombre federado; debe coincidir con `name` en el federation.config del remote y con la clave del manifest. */
  readonly name: string;
  /** Segmento de ruta del shell. */
  readonly path: string;
  /** Etiqueta del menú. */
  readonly label: string;
  /** Texto corto para tiles de inicio. */
  readonly hint: string;
  /** Icono del menú / tile. */
  readonly icon: CcIconName;
  /** Módulo expuesto por el remote (rutas). */
  readonly exposedModule: string;
  /** Quién ve la opción (al menos un permiso/rol). Solo UI: el backend autoriza de verdad. */
  readonly access: Access;
}

export const REMOTE_DEFINITIONS: readonly RemoteDefinition[] = [
  {
    name: 'remote-clinical',
    path: 'clinical',
    label: 'Clínico',
    hint: 'Pacientes y episodios',
    icon: 'clinical',
    exposedModule: './Routes',
    access: { permissions: ['patients:read', 'episodes:read'] },
  },
  {
    name: 'remote-care',
    path: 'care',
    label: 'Cuidado',
    hint: 'Vitales, notas y actividades',
    icon: 'care',
    exposedModule: './Routes',
    access: { permissions: ['vitals:read', 'notes:read', 'tasks:read', 'ai:read'] },
  },
  {
    name: 'remote-shifts',
    path: 'shifts',
    label: 'Turnos',
    hint: 'Turnos y entregas SBAR',
    icon: 'shifts',
    exposedModule: './Routes',
    access: { permissions: ['shifts:read', 'handovers:read'] },
  },
  {
    name: 'remote-admin',
    path: 'admin',
    label: 'Administración',
    hint: 'Usuarios y roles',
    icon: 'admin',
    exposedModule: './Routes',
    access: { roles: ['ADMIN'] },
  },
];

/** Remotes presentes en el manifest, en el orden del catálogo. */
export function availableRemotes(manifest: Record<string, string> | undefined): RemoteDefinition[] {
  if (!manifest) {
    return [];
  }
  return REMOTE_DEFINITIONS.filter((def) => Object.hasOwn(manifest, def.name));
}
