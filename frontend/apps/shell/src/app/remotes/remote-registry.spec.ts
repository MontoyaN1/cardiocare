import { allowsAccess, UserSession } from '@cardiocare/shared';
import { availableRemotes, REMOTE_DEFINITIONS } from './remote-registry';

const user = (permissions: string[], roles = ['ENFERMERO']): UserSession => ({
  id: 1,
  username: 'demo',
  roles,
  permissions,
});

describe('remote-registry', () => {
  it('sin manifest no hay remotes disponibles', () => {
    expect(availableRemotes(undefined)).toEqual([]);
    expect(availableRemotes({})).toEqual([]);
  });

  it('solo expone los remotes presentes en el manifest, en el orden del catálogo', () => {
    const manifest = { 'remote-shifts': 'http://x/remoteEntry.json', 'remote-clinical': 'http://y/remoteEntry.json' };
    expect(availableRemotes(manifest).map((r) => r.name)).toEqual(['remote-clinical', 'remote-shifts']);
  });

  it('ignora claves del manifest que el shell no conoce', () => {
    expect(availableRemotes({ 'remote-fantasma': 'http://z/remoteEntry.json' })).toEqual([]);
  });

  it('catálogo: nombres y rutas únicos, y cuatro dominios', () => {
    const names = REMOTE_DEFINITIONS.map((r) => r.name);
    const paths = REMOTE_DEFINITIONS.map((r) => r.path);
    expect(new Set(names).size).toBe(names.length);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toEqual(['clinical', 'care', 'shifts', 'admin']);
  });

  it('cada remote declara quién lo ve (ninguno queda abierto a cualquier autenticado)', () => {
    for (const def of REMOTE_DEFINITIONS) {
      const hasRule = (def.access.permissions?.length ?? 0) + (def.access.roles?.length ?? 0) > 0;
      expect(hasRule, def.name).toBe(true);
    }
  });

  it('reglas de acceso por dominio', () => {
    const by = (name: string) => REMOTE_DEFINITIONS.find((r) => r.name === name)!.access;
    expect(allowsAccess(user(['patients:read']), by('remote-clinical'))).toBe(true);
    expect(allowsAccess(user(['tasks:read']), by('remote-clinical'))).toBe(false);
    expect(allowsAccess(user(['vitals:read']), by('remote-care'))).toBe(true);
    expect(allowsAccess(user(['handovers:read']), by('remote-shifts'))).toBe(true);
    expect(allowsAccess(user(['patients:read']), by('remote-admin'))).toBe(false);
    expect(allowsAccess(user([], ['ADMIN']), by('remote-admin'))).toBe(true);
  });
});
