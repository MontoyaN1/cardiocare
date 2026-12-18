import { Route } from '@angular/router';
import { loadRemoteModule } from '@angular-architects/native-federation';
import { remoteRoute, routes } from './app.routes';
import { REMOTE_UNAVAILABLE_ROUTES } from './pages/remote-unavailable';
import { REMOTE_DEFINITIONS } from './remotes/remote-registry';

vi.mock('@angular-architects/native-federation', () => ({ loadRemoteModule: vi.fn() }));

describe('rutas del shell', () => {
  const clinical = REMOTE_DEFINITIONS[0];

  afterEach(() => vi.mocked(loadRemoteModule).mockReset());

  it('registra una ruta por cada remote del catálogo', () => {
    const paths = routes.map((r) => r.path);
    for (const def of REMOTE_DEFINITIONS) {
      expect(paths).toContain(def.path);
    }
  });

  it('toda ruta de remote usa canMatch (antes de descargar el remote); inicio y login tienen su guard', () => {
    for (const def of REMOTE_DEFINITIONS) {
      const route = routes.find((r) => r.path === def.path)!;
      expect(route.canMatch?.length, def.path).toBe(1);
      expect(route.canActivate, `${def.path} no debe depender de canActivate`).toBeUndefined();
    }
    expect(routes.find((r) => r.path === '')?.canActivate?.length).toBe(1);
    expect(routes.find((r) => r.path === 'documentacion')?.canActivate?.length).toBe(1);
    expect(routes.find((r) => r.path === 'login')?.canActivate?.length).toBe(1);
  });

  it('carga las rutas del remote en runtime', async () => {
    const remoteRoutes = [{ path: '' }];
    vi.mocked(loadRemoteModule).mockResolvedValue({ routes: remoteRoutes });
    const route: Route = remoteRoute(clinical);
    const loaded = await (route.loadChildren as () => Promise<unknown>)();
    expect(loadRemoteModule).toHaveBeenCalledWith('remote-clinical', './Routes');
    expect(loaded).toBe(remoteRoutes);
  });

  it('si el remote no responde, degrada a la página de aviso en vez de romper el shell', async () => {
    vi.mocked(loadRemoteModule).mockRejectedValue(new Error('remote caído'));
    const route: Route = remoteRoute(clinical);
    const loaded = await (route.loadChildren as () => Promise<unknown>)();
    expect(loaded).toBe(REMOTE_UNAVAILABLE_ROUTES);
  });
});
