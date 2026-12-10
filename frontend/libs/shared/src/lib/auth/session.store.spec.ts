import { TestBed } from '@angular/core/testing';
import { fakeToken, fakeUser } from './auth.fixtures';
import { SessionStore } from './session.store';

describe('SessionStore', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  it('empieza sin sesión', () => {
    const store = TestBed.inject(SessionStore);
    expect(store.isAuthenticated()).toBe(false);
    expect(store.token()).toBeNull();
    expect(store.user()).toBeNull();
  });

  it('set guarda usuario y token, y persiste para recargas', () => {
    const store = TestBed.inject(SessionStore);
    store.set(fakeToken());
    expect(store.isAuthenticated()).toBe(true);
    expect(store.token()).toBe('token-demo');
    expect(store.user()?.username).toBe('usuario.demo');

    TestBed.resetTestingModule();
    expect(TestBed.inject(SessionStore).isAuthenticated()).toBe(true);
  });

  it('un token vencido se descarta al restaurar', () => {
    sessionStorage.setItem(
      'cc.session',
      JSON.stringify({ token: 'x', expiresAt: new Date(Date.now() - 1000).toISOString(), user: fakeUser() }),
    );
    expect(TestBed.inject(SessionStore).isAuthenticated()).toBe(false);
  });

  it('si el token vence con la sesión abierta, token() cierra la sesión', () => {
    const store = TestBed.inject(SessionStore);
    store.set(fakeToken({ expiresAt: new Date(Date.now() - 1).toISOString() }));
    expect(store.token()).toBeNull();
    expect(store.isAuthenticated()).toBe(false);
  });

  it('almacenamiento corrupto no rompe la app', () => {
    sessionStorage.setItem('cc.session', '{no-es-json');
    expect(TestBed.inject(SessionStore).isAuthenticated()).toBe(false);
  });

  it('clear borra memoria y almacenamiento', () => {
    const store = TestBed.inject(SessionStore);
    store.set(fakeToken());
    store.clear();
    expect(store.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem('cc.session')).toBeNull();
  });

  it('updateUser refresca permisos sin cambiar el token', () => {
    const store = TestBed.inject(SessionStore);
    store.set(fakeToken());
    store.updateUser(fakeUser({ permissions: ['shifts:read'] }));
    expect(store.token()).toBe('token-demo');
    expect(store.can({ permissions: ['shifts:read'] })).toBe(true);
    expect(store.can({ permissions: ['patients:read'] })).toBe(false);
  });
});
