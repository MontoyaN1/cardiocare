/**
 * Catálogo de remotes conocidos por el shell. Qué remotes están DISPONIBLES lo decide
 * `federation.manifest.json` (URLs por entorno, nunca hardcodeadas aquí): el menú y las
 * rutas se construyen a partir del cruce catálogo ↔ manifest.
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
}

export const REMOTE_DEFINITIONS: readonly RemoteDefinition[] = [
  { name: 'remote-clinical', path: 'clinical', label: 'Clínico', exposedModule: './Routes' },
  { name: 'remote-care', path: 'care', label: 'Cuidado', exposedModule: './Routes' },
  { name: 'remote-shifts', path: 'shifts', label: 'Turnos', exposedModule: './Routes' },
  { name: 'remote-admin', path: 'admin', label: 'Administración', exposedModule: './Routes' },
];

/** Remotes presentes en el manifest, en el orden del catálogo. */
export function availableRemotes(manifest: Record<string, string> | undefined): RemoteDefinition[] {
  if (!manifest) {
    return [];
  }
  return REMOTE_DEFINITIONS.filter((def) => Object.hasOwn(manifest, def.name));
}
