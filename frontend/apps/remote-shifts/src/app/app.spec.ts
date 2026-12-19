import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { App } from './app';
import { fakeShift, isGet, loginWith, nextMatch, page, settle } from './shifts.testing';

function configure() {
  sessionStorage.clear();
  TestBed.configureTestingModule({
    imports: [App],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      // El shell monta las rutas bajo /shifts; la raíz neutra imita su inicio (destino de las redirecciones de los guards).
      provideRouter([{ path: 'shifts', children: routes }, { path: '', pathMatch: 'full', children: [] }]),
    ],
  });
}

describe('remote-shifts (rutas)', () => {
  beforeEach(configure);

  it('la raíz muestra los turnos a quien tiene shifts:read, con navegación por permisos', async () => {
    loginWith(['shifts:read', 'handovers:read']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/shifts');
    const http = TestBed.inject(HttpTestingController);
    (await nextMatch(harness.fixture, http, isGet('/api/shifts'))).flush(page([fakeShift(1)]));
    (await nextMatch(harness.fixture, http, isGet('/api/shift-staff'))).flush([]);
    await settle(harness.fixture);
    const el = harness.routeNativeElement as HTMLElement;
    expect(el.querySelector('cc-shift-list')).not.toBeNull();
    expect(Array.from(el.querySelectorAll('nav a')).map((a) => a.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['Turnos', 'Entregas']);
  });

  it('sin shifts:read no se muestra la lista de turnos', async () => {
    loginWith(['handovers:read']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/shifts');
    const el = harness.routeNativeElement as HTMLElement | null;
    expect(el?.querySelector('cc-shift-list') ?? null).toBeNull();
  });

  it('crear entrega exige handovers:write', async () => {
    loginWith(['handovers:read']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/shifts/handovers/new');
    expect((harness.routeNativeElement as HTMLElement | null)?.querySelector('cc-handover-form') ?? null).toBeNull();
  });

  it('el modo independiente muestra su etiqueta', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('modo independiente');
  });
});
