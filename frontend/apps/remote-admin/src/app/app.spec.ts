import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SessionStore, UserSession } from '@cardiocare/shared';
import { routes } from './app.routes';
import { App } from './app';

function login(roles: string[], permissions: string[] = []): void {
  const user: UserSession = { id: 1, username: 'demo', fullName: 'Persona Ficticia', roles, permissions };
  TestBed.inject(SessionStore).set({ token: 't', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), user });
}

describe('remote-admin', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{ path: 'admin', children: routes }, { path: '', pathMatch: 'full', children: [] }])],
    });
  });

  it('el rol ADMIN ve su sesión y los permisos agrupados por módulo', async () => {
    login(['ADMIN'], ['patients:read', 'patients:write', 'tasks:read', 'handovers:receive']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin');
    const el = harness.routeNativeElement as HTMLElement;
    expect(el.textContent).toContain('Persona Ficticia (demo)');
    expect(el.textContent).toContain('ADMIN');
    const groups = Array.from(el.querySelectorAll('.groups > li')).map((li) => li.querySelector('h3')?.textContent?.trim());
    expect(groups).toEqual(['Actividades', 'Entregas de turno', 'Pacientes']);
    expect(el.querySelector('.groups > li:last-child')?.textContent).toContain('read');
    expect(el.querySelector('.groups > li:last-child')?.textContent).toContain('write');
  });

  it('aclara el alcance limitado: sin endpoints de usuarios/roles en el contrato', async () => {
    login(['ADMIN']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin');
    expect((harness.routeNativeElement as HTMLElement).querySelector('[data-testid="admin-scope"]')?.textContent).toContain('contrato');
  });

  it('quien no es ADMIN no ve el módulo aunque tenga permisos', async () => {
    login(['ENFERMERO'], ['patients:read']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin');
    expect((harness.routeNativeElement as HTMLElement | null)?.querySelector('cc-admin-home') ?? null).toBeNull();
  });

  it('el modo independiente muestra su etiqueta', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('modo independiente');
  });
});
