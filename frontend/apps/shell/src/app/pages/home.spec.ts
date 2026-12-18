import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionStore, UserSession } from '@cardiocare/shared';
import { Home } from './home';

const FULL_MANIFEST = {
  'remote-clinical': 'http://localhost:4201/remoteEntry.json',
  'remote-care': 'http://localhost:4202/remoteEntry.json',
  'remote-shifts': 'http://localhost:4203/remoteEntry.json',
  'remote-admin': 'http://localhost:4204/remoteEntry.json',
};

function user(overrides: Partial<UserSession> = {}): UserSession {
  return { id: 1, username: 'demo', fullName: 'Usuario Demo', roles: ['ENFERMERO'], permissions: [], ...overrides };
}

async function render(manifest: Record<string, string> | null, session: UserSession) {
  TestBed.inject(SessionStore).set({
    token: 't',
    expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    user: session,
  });
  const fixture = TestBed.createComponent(Home);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const req = http.expectOne('federation.manifest.json');
  if (manifest) req.flush(manifest);
  else req.flush('error', { status: 500, statusText: 'Server Error' });
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const tiles = (el: HTMLElement) =>
  Array.from(el.querySelectorAll('.modules .cc-tile__title')).map((title) => title.textContent?.trim());

describe('Home (hub de navegación)', () => {
  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
  });

  it('presenta el hub como Secciones y no repite el nombre de la sesión', async () => {
    const el = await render(FULL_MANIFEST, user({ fullName: 'Usuario Demo', permissions: ['patients:read'] }));
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Secciones');
    expect(el.textContent).not.toContain('Usuario Demo');
    expect(el.textContent).not.toContain('Panel');
  });

  it('enfermería: ve solo los módulos que sus permisos habilitan', async () => {
    const el = await render(
      FULL_MANIFEST,
      user({ permissions: ['patients:read', 'episodes:read', 'tasks:read', 'shifts:read'] }),
    );
    expect(tiles(el)).toEqual(['Clínico', 'Cuidado', 'Turnos']);
    expect(el.querySelector('[data-testid="docs-tile"]')?.textContent).toContain('Documentación');
  });

  it('un usuario sin permiso de turnos no ve la opción Turnos', async () => {
    const el = await render(FULL_MANIFEST, user({ permissions: ['patients:read'] }));
    expect(tiles(el)).toEqual(['Clínico']);
  });

  it('el módulo Administración solo aparece para ADMIN', async () => {
    const el = await render(FULL_MANIFEST, user({ roles: ['ADMIN'], permissions: ['patients:read'] }));
    expect(tiles(el)).toContain('Administración');
  });

  it('no inventa remotes que el manifest no declara', async () => {
    const el = await render(
      { 'remote-clinical': FULL_MANIFEST['remote-clinical'] },
      user({ roles: ['ADMIN'], permissions: ['patients:read', 'tasks:read'] }),
    );
    expect(tiles(el)).toEqual(['Clínico']);
  });

  it('si el manifest falla, avisa y no ofrece módulos', async () => {
    const el = await render(null, user({ permissions: ['patients:read'] }));
    expect(el.textContent).toContain('No se pudo leer la configuración de módulos.');
    expect(tiles(el)).toEqual([]);
    expect(el.querySelector('[data-testid="docs-tile"]')).not.toBeNull();
  });
});
