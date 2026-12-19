import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Route,
  Router,
  RouterStateSnapshot,
  UrlSegment,
  UrlTree,
} from '@angular/router';
import { NoticeService } from '../notice/notice.service';
import { fakeToken, fakeUser } from './auth.fixtures';
import { authGuard, guestGuard, permissionGuard, permissionMatch } from './guards';
import { SessionStore } from './session.store';

const route = {} as ActivatedRouteSnapshot;
const state = (url: string) => ({ url }) as RouterStateSnapshot;

function run(guard: ReturnType<typeof permissionGuard>, url = '/clinical') {
  return TestBed.runInInjectionContext(() => guard(route, state(url)));
}

describe('guards', () => {
  let store: SessionStore;
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    store = TestBed.inject(SessionStore);
    router = TestBed.inject(Router);
  });

  it('authGuard: sin sesión redirige a /login con returnUrl', () => {
    const result = run(authGuard, '/care') as UrlTree;
    expect(router.serializeUrl(result)).toBe('/login?returnUrl=%2Fcare');
  });

  it('authGuard: con sesión deja pasar', () => {
    store.set(fakeToken());
    expect(run(authGuard)).toBe(true);
  });

  it('permissionGuard: con el permiso deja pasar', () => {
    store.set(fakeToken());
    expect(run(permissionGuard({ permissions: ['patients:read'] }))).toBe(true);
  });

  it('permissionGuard: sin el permiso avisa y vuelve al inicio', () => {
    store.set(fakeToken({ user: fakeUser({ permissions: ['tasks:read'] }) }));
    const result = run(permissionGuard({ permissions: ['shifts:read'] })) as UrlTree;
    expect(router.serializeUrl(result)).toBe('/');
    expect(TestBed.inject(NoticeService).notice()?.kind).toBe('warning');
  });

  it('permissionGuard: sin sesión manda al login, no al inicio', () => {
    const result = run(permissionGuard({ permissions: ['patients:read'] }), '/clinical') as UrlTree;
    expect(router.serializeUrl(result)).toContain('/login');
  });

  it('permissionGuard por rol', () => {
    store.set(fakeToken({ user: fakeUser({ roles: ['ADMIN'] }) }));
    expect(run(permissionGuard({ roles: ['ADMIN'] }))).toBe(true);
  });

  it('permissionMatch: con permiso deja pasar; sin permiso avisa y vuelve al inicio', () => {
    const match = (access: { permissions: string[] }, path = 'shifts') =>
      TestBed.runInInjectionContext(() => permissionMatch(access)({} as Route, [new UrlSegment(path, {})], {} as never));
    store.set(fakeToken({ user: fakeUser({ permissions: ['tasks:read'] }) }));
    expect(match({ permissions: ['tasks:read'] })).toBe(true);
    const denied = match({ permissions: ['shifts:write'] }) as UrlTree;
    expect(router.serializeUrl(denied)).toBe('/');
    expect(TestBed.inject(NoticeService).notice()?.kind).toBe('warning');
  });

  it('permissionMatch: sin sesión manda al login conservando la ruta pedida', () => {
    const result = TestBed.runInInjectionContext(() =>
      permissionMatch({ permissions: ['tasks:read'] })({} as Route, [new UrlSegment('care', {})], {} as never),
    ) as UrlTree;
    expect(router.serializeUrl(result)).toBe('/login?returnUrl=%2Fcare');
  });

  it('guestGuard: sin sesión deja ver el login; con sesión redirige al inicio', () => {
    expect(run(guestGuard)).toBe(true);
    store.set(fakeToken());
    expect(router.serializeUrl(run(guestGuard) as UrlTree)).toBe('/');
  });
});
