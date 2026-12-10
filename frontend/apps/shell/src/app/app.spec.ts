import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { SessionStore, UserSession } from '@cardiocare/shared';
import { App } from './app';

const FULL_MANIFEST = {
  'remote-clinical': 'http://localhost:4201/remoteEntry.json',
  'remote-care': 'http://localhost:4202/remoteEntry.json',
  'remote-shifts': 'http://localhost:4203/remoteEntry.json',
  'remote-admin': 'http://localhost:4204/remoteEntry.json',
};

function user(overrides: Partial<UserSession> = {}): UserSession {
  return { id: 1, username: 'demo', fullName: 'Usuario Demo', roles: ['ENFERMERO'], permissions: [], ...overrides };
}

function login(u: UserSession): void {
  TestBed.inject(SessionStore).set({
    token: 't',
    expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    user: u,
  });
}

async function render(manifest: Record<string, string> | null, withSession?: UserSession) {
  if (withSession) login(withSession);
  const fixture = TestBed.createComponent(App);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  if (withSession) {
    // El shell revalida la sesión restaurada con el backend.
    http.expectOne('/api/auth/me').flush(withSession);
  }
  const req = http.expectOne('federation.manifest.json');
  if (manifest) req.flush(manifest);
  else req.flush('error', { status: 500, statusText: 'Server Error' });
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const links = (el: HTMLElement) => Array.from(el.querySelectorAll('.nav__link')).map((a) => a.textContent?.trim());

describe('App (shell)', () => {
  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
  });

  it('sin sesión: marca y aviso visibles, sin menú ni botón Salir', async () => {
    const el = await render(FULL_MANIFEST);
    expect(el.querySelector('.brand')?.textContent).toContain('CardioCare');
    expect(el.querySelector('.notice')?.textContent).toContain('datos ficticios');
    expect(el.querySelector('nav')).toBeNull();
    expect(el.querySelector('.session')).toBeNull();
  });

  it('enfermería: ve solo los módulos que sus permisos habilitan', async () => {
    const el = await render(
      FULL_MANIFEST,
      user({ permissions: ['patients:read', 'episodes:read', 'tasks:read', 'shifts:read'] }),
    );
    expect(links(el)).toEqual(['Inicio', 'Clínico', 'Cuidado', 'Turnos']);
  });

  it('un usuario sin permiso de turnos no ve la opción Turnos', async () => {
    const el = await render(FULL_MANIFEST, user({ permissions: ['patients:read'] }));
    expect(links(el)).toEqual(['Inicio', 'Clínico']);
  });

  it('el módulo Administración solo aparece para ADMIN', async () => {
    const el = await render(FULL_MANIFEST, user({ roles: ['ADMIN'], permissions: ['patients:read'] }));
    expect(links(el)).toContain('Administración');
  });

  it('no inventa remotes que el manifest no declara', async () => {
    const el = await render(
      { 'remote-clinical': FULL_MANIFEST['remote-clinical'] },
      user({ roles: ['ADMIN'], permissions: ['patients:read', 'tasks:read'] }),
    );
    expect(links(el)).toEqual(['Inicio', 'Clínico']);
  });

  it('si el manifest falla, solo queda Inicio', async () => {
    const el = await render(null, user({ permissions: ['patients:read'] }));
    expect(links(el)).toEqual(['Inicio']);
  });

  it('muestra el nombre del usuario y Salir cierra la sesión', async () => {
    const el = await render(FULL_MANIFEST, user({ permissions: ['patients:read'] }));
    expect(el.querySelector('[data-testid="session-name"]')?.textContent).toContain('Usuario Demo');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    (el.querySelector('.session button') as HTMLButtonElement).click();
    expect(TestBed.inject(SessionStore).isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});
