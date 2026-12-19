import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { SessionStore } from '@cardiocare/shared';
import { Login } from './login';

function setup(returnUrl: string | null = null) {
  sessionStorage.clear();
  TestBed.configureTestingModule({
    imports: [Login],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { queryParamMap: convertToParamMap(returnUrl ? { returnUrl } : {}) } },
      },
    ],
  });
  const fixture = TestBed.createComponent(Login);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const type = (id: string, value: string) => {
    const input = el.querySelector(`#${id}`) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const submit = async () => {
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return { fixture, el, type, submit, navigateByUrl, http: TestBed.inject(HttpTestingController) };
}

const okResponse = {
  token: 'jwt-demo',
  expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
  user: { id: 1, username: 'enfermera.demo', fullName: 'Enfermera Demo', roles: ['ENFERMERO'], permissions: ['tasks:read'] },
};

describe('Login', () => {
  it('el formulario de acceso no incluye la marca (vive en el shell)', () => {
    const { el } = setup();
    expect(el.querySelector('.login__brand')).toBeNull();
    expect(el.querySelector('.cc-auth')).not.toBeNull();
  });

  it('campos vacíos: muestra errores y NO llama a la API', async () => {
    const { el, submit, http } = setup();
    await submit();
    expect(el.querySelectorAll('.cc-error').length).toBe(2);
    http.expectNone('/api/auth/login');
  });

  it('credenciales válidas: llama a la API, guarda sesión y va a la ruta de retorno', async () => {
    const { type, submit, http, navigateByUrl, fixture } = setup('/care');
    type('login-username', 'enfermera.demo');
    type('login-password', 'secreto-demo');
    const pending = submit();
    await Promise.resolve();
    const req = http.expectOne('/api/auth/login');
    expect(req.request.body).toEqual({ username: 'enfermera.demo', password: 'secreto-demo' });
    req.flush(okResponse);
    await pending;
    await fixture.whenStable();
    expect(TestBed.inject(SessionStore).isAuthenticated()).toBe(true);
    expect(navigateByUrl).toHaveBeenCalledWith('/care');
  });

  it('un returnUrl externo se ignora y va al inicio', async () => {
    const { type, submit, http, navigateByUrl, fixture } = setup('https://malo.example');
    type('login-username', 'u');
    type('login-password', 'p');
    const pending = submit();
    await Promise.resolve();
    http.expectOne('/api/auth/login').flush(okResponse);
    await pending;
    await fixture.whenStable();
    expect(navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('401: mensaje fijo, sin sesión y la contraseña se limpia', async () => {
    const { el, type, submit, http, fixture } = setup();
    type('login-username', 'u');
    type('login-password', 'mala');
    const pending = submit();
    await Promise.resolve();
    http.expectOne('/api/auth/login').flush({ detail: 'texto del servidor' }, { status: 401, statusText: 'Unauthorized' });
    await pending;
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const error = el.querySelector('[data-testid="login-error"]')?.textContent ?? '';
    expect(error).toContain('incorrectos');
    expect(error).not.toContain('texto del servidor');
    expect(el.querySelectorAll('.cc-error').length, 'sin "requerido" espurio junto al error real').toBe(0);
    expect(TestBed.inject(SessionStore).isAuthenticated()).toBe(false);
    // La limpieza del <input> en el DOM se comprueba en el navegador real (gate B-1); aquí, el modelo.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((fixture.componentInstance as any).model().password).toBe('');
  });

  it('sin conexión con el backend: mensaje claro', async () => {
    const { el, type, submit, http, fixture } = setup();
    type('login-username', 'u');
    type('login-password', 'p');
    const pending = submit();
    await Promise.resolve();
    http.expectOne('/api/auth/login').error(new ProgressEvent('error'), { status: 0 });
    await pending;
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="login-error"]')?.textContent).toContain('No se pudo contactar');
  });
});
