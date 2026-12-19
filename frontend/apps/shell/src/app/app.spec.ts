import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { SessionStore, UserSession } from '@cardiocare/shared';
import { App } from './app';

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

async function render(withSession?: UserSession) {
  if (withSession) login(withSession);
  const fixture = TestBed.createComponent(App);
  fixture.detectChanges();
  if (withSession) {
    TestBed.inject(HttpTestingController).expectOne('/api/auth/me').flush(withSession);
  }
  await fixture.whenStable();
  fixture.detectChanges();
  return { el: fixture.nativeElement as HTMLElement, fixture };
}

describe('App (shell)', () => {
  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: '', children: [] },
          { path: 'clinical', children: [] },
          { path: 'documentacion', children: [] },
        ]),
      ],
    }).compileComponents();
  });

  it('sin sesión: marca en esquina, sin menú, Inicio ni Salir', async () => {
    const { el } = await render();
    expect(el.querySelector('.topbar')).toBeNull();
    expect(el.querySelector('.auth-brand')?.textContent).toContain('CardioCare');
    expect(el.querySelector('.cc-brand-mark__logo')?.getAttribute('src')).toContain('logo.png');
    expect(el.querySelector('.notice')).toBeNull();
    expect(el.querySelector('nav')).toBeNull();
    expect(el.querySelector('[data-testid="home-nav"]')).toBeNull();
    expect(el.querySelector('.session')).toBeNull();
    expect(el.querySelector('.frame--login')).not.toBeNull();
  });

  it('con sesión no muestra panel lateral ni aviso de prototipo', async () => {
    const { el } = await render(user({ permissions: ['patients:read'] }));
    expect(el.querySelector('.topbar')).not.toBeNull();
    expect(el.querySelector('nav')).toBeNull();
    expect(el.querySelector('.notice')).toBeNull();
    expect(el.textContent).not.toContain('Prototipo educativo');
    expect(el.querySelector('[data-testid="home-nav"]')).toBeNull();
    expect(el.querySelector('.topbar .cc-brand-mark')?.textContent).toContain('CardioCare');
  });

  it('fuera de inicio muestra el botón Inicio que vuelve al hub', async () => {
    const { el, fixture } = await render(user({ permissions: ['patients:read'] }));
    await TestBed.inject(Router).navigateByUrl('/clinical');
    fixture.detectChanges();
    const home = el.querySelector('[data-testid="home-nav"]') as HTMLAnchorElement | null;
    expect(home).not.toBeNull();
    expect(home?.getAttribute('href')).toBe('/');
    expect(home?.textContent).toContain('Inicio');
    expect(el.querySelector('.topbar .cc-brand-mark')?.textContent).toContain('Clínico');
    expect(el.querySelector('.topbar .cc-brand-mark')?.textContent).not.toContain('CardioCare');
  });

  it('en documentación oculta la barra superior y deja Inicio', async () => {
    const { el, fixture } = await render(user({ permissions: ['patients:read'] }));
    await TestBed.inject(Router).navigateByUrl('/documentacion');
    fixture.detectChanges();
    expect(el.querySelector('.topbar')).toBeNull();
    expect(el.querySelector('[data-testid="home-nav"]')).toBeNull();
    expect(el.querySelector('.session')).toBeNull();
    expect(el.querySelector('.content--docs')).not.toBeNull();
  });

  it('muestra el nombre del usuario y Salir cierra la sesión', async () => {
    const { el } = await render(user({ permissions: ['patients:read'] }));
    expect(el.querySelector('[data-testid="session-name"]')?.textContent).toContain('Usuario Demo');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    (el.querySelector('.session button') as HTMLButtonElement).click();
    expect(TestBed.inject(SessionStore).isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});
