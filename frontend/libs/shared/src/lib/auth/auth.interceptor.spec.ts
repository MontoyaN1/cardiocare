import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NoticeService } from '../notice/notice.service';
import { authInterceptor } from './auth.interceptor';
import { fakeToken } from './auth.fixtures';
import { SessionStore } from './session.store';

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let store: SessionStore;
  let router: Router;
  let notice: NoticeService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', children: [] }]),
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    store = TestBed.inject(SessionStore);
    router = TestBed.inject(Router);
    notice = TestBed.inject(NoticeService);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => ctrl.verify());

  it('agrega Authorization a peticiones de la API cuando hay sesión', () => {
    store.set(fakeToken());
    http.get('/api/patients').subscribe();
    expect(ctrl.expectOne('/api/patients').request.headers.get('Authorization')).toBe('Bearer token-demo');
  });

  it('no manda el token al login ni a otros orígenes', () => {
    store.set(fakeToken());
    http.post('/api/auth/login', {}).subscribe();
    http.get('https://otro.example/datos').subscribe();
    expect(ctrl.expectOne('/api/auth/login').request.headers.has('Authorization')).toBe(false);
    expect(ctrl.expectOne('https://otro.example/datos').request.headers.has('Authorization')).toBe(false);
  });

  it('sin sesión no agrega encabezado', () => {
    http.get('/api/patients').subscribe();
    expect(ctrl.expectOne('/api/patients').request.headers.has('Authorization')).toBe(false);
  });

  it('401: cierra sesión, avisa y envía al login con returnUrl', () => {
    store.set(fakeToken());
    http.get('/api/patients').subscribe({ error: () => undefined });
    ctrl.expectOne('/api/patients').flush({ title: 'x' }, { status: 401, statusText: 'Unauthorized' });
    expect(store.isAuthenticated()).toBe(false);
    expect(notice.notice()?.kind).toBe('warning');
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: router.url } });
  });

  it('401 del login (credenciales malas) no redirige ni avisa', () => {
    http.post('/api/auth/login', {}).subscribe({ error: () => undefined });
    ctrl.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(router.navigate).not.toHaveBeenCalled();
    expect(notice.notice()).toBeNull();
  });

  it('403: avisa sin cerrar la sesión y propaga el error', () => {
    store.set(fakeToken());
    let status = 0;
    http.get('/api/patients').subscribe({ error: (e) => (status = e.status) });
    ctrl.expectOne('/api/patients').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(status).toBe(403);
    expect(store.isAuthenticated()).toBe(true);
    expect(notice.notice()?.kind).toBe('error');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('el aviso nunca incluye el cuerpo del error del servidor', () => {
    store.set(fakeToken());
    http.get('/api/patients').subscribe({ error: () => undefined });
    ctrl.expectOne('/api/patients').flush({ detail: 'Paciente Fulano con cédula 123' }, { status: 403, statusText: 'Forbidden' });
    expect(notice.notice()?.message).not.toContain('Fulano');
  });
});
