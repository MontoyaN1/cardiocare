import { availableRemotes, REMOTE_DEFINITIONS } from './remote-registry';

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
});
