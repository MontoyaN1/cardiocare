import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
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
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'admin', children: routes }, { path: '', pathMatch: 'full', children: [] }]),
      ],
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
  });

  it('con users:read carga la lista de usuarios del contrato', async () => {
    login(['ADMIN'], ['users:read', 'users:write']);
    const harness = await RouterTestingHarness.create();
    const http = TestBed.inject(HttpTestingController);
    await harness.navigateByUrl('/admin');
    http.expectOne('/api/users').flush([{ id: 1, username: 'admin', fullName: 'Admin', enabled: true, roles: ['ADMIN'] }]);
    http.expectOne('/api/roles').flush([{ name: 'ENFERMERO', description: 'x' }]);
    await harness.detectChanges();
    const el = harness.routeNativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="admin-users"]')).toBeTruthy();
    expect(el.querySelector('[data-testid="admin-user-list"]')?.textContent).toContain('admin');
    expect(el.querySelector('[data-testid="admin-scope"]')).toBeNull();
  });

  it('sin users:read aclara que falta el permiso', async () => {
    login(['ADMIN']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin');
    expect((harness.routeNativeElement as HTMLElement).querySelector('[data-testid="admin-scope"]')?.textContent).toContain(
      'users:read',
    );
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
