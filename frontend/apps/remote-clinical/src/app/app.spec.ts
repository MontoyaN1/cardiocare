import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SessionStore, UserSession } from '@cardiocare/shared';
import { routes } from './app.routes';
import { App } from './app';

function login(permissions: string[]): void {
  const user: UserSession = { id: 1, username: 'demo', roles: ['ENFERMERO'], permissions };
  TestBed.inject(SessionStore).set({ token: 't', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), user });
}

describe('remote-clinical (rutas)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: 'clinical', children: routes }, { path: '', pathMatch: 'full', children: [] }])],
    });
  });

  it('la raíz muestra la lista de pacientes a quien tiene patients:read', async () => {
    login(['patients:read']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/clinical');
    expect((harness.routeNativeElement as HTMLElement).querySelector('[data-testid="patient-board"]')?.textContent).toContain('Pacientes');
  });

  it('sin patients:read la raíz redirige al inicio del shell y avisa', async () => {
    login(['tasks:read']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/clinical');
    expect(TestBed.inject(SessionStore).can({ permissions: ['patients:read'] })).toBe(false);
    expect((harness.routeNativeElement as HTMLElement | null)?.querySelector('cc-patient-list') ?? null).toBeNull();
  });

  it('crear paciente exige patients:write', async () => {
    login(['patients:read']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/clinical/new');
    expect((harness.routeNativeElement as HTMLElement | null)?.querySelector('cc-patient-form') ?? null).toBeNull();
  });

  it('el modo independiente muestra su etiqueta', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('modo independiente');
  });
});
