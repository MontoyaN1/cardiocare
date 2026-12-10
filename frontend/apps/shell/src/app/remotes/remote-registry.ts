import type { Access } from '@cardiocare/shared';

/**
 * Catálogo de remotes conocidos por el shell. Qué remotes están DISPONIBLES lo decide
 * `federation.manifest.json` (URLs por entorno, nunca hardcodeadas aquí): el menú y las
 * rutas se construyen a partir del cruce catálogo ↔ manifest ↔ permisos de la sesión.
 */
export interface RemoteDefinition {
  /** Nombre federado; debe coincidir con `name` en el federation.config del remote y con la clave del manifest. */
  readonly name: string;
  /** Segmento de ruta del shell. */
  readonly path: string;
  /** Etiqueta del menú. */
  readonly label: string;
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
    exposedModule: './Routes',
    access: { permissions: ['patients:read', 'episodes:read'] },
  },
  {
    name: 'remote-care',
    path: 'care',
    label: 'Cuidado',
    exposedModule: './Routes',
    access: { permissions: ['vitals:read', 'notes:read', 'tasks:read', 'ai:read'] },
  },
  {
    name: 'remote-shifts',
    path: 'shifts',
    label: 'Turnos',
    exposedModule: './Routes',
    access: { permissions: ['shifts:read', 'handovers:read'] },
  },
  {
    name: 'remote-admin',
    path: 'admin',
    label: 'Administración',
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
