import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { fakeToken, fakeUser } from './auth.fixtures';
import { SessionStore } from './session.store';

describe('AuthService', () => {
  let service: AuthService;
  let ctrl: HttpTestingController;
  let store: SessionStore;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    ctrl = TestBed.inject(HttpTestingController);
    store = TestBed.inject(SessionStore);
  });

  afterEach(() => ctrl.verify());

  it('login envía credenciales a /api/auth/login y guarda la sesión', () => {
    let username = '';
    service.login({ username: 'u', password: 'p' }).subscribe((user) => (username = user.username));
    const req = ctrl.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ username: 'u', password: 'p' });
    req.flush(fakeToken());
    expect(username).toBe('usuario.demo');
    expect(store.isAuthenticated()).toBe(true);
  });

  it('login fallido no deja sesión', () => {
    service.login({ username: 'u', password: 'mala' }).subscribe({ error: () => undefined });
    ctrl.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(store.isAuthenticated()).toBe(false);
  });

  it('refresh actualiza roles y permisos desde /api/auth/me', () => {
    store.set(fakeToken());
    service.refresh().subscribe();
    ctrl.expectOne('/api/auth/me').flush(fakeUser({ permissions: ['shifts:read'] }));
    expect(store.can({ permissions: ['shifts:read'] })).toBe(true);
  });

  it('logout limpia la sesión y navega al login', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    store.set(fakeToken());
    service.logout();
    expect(store.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});
