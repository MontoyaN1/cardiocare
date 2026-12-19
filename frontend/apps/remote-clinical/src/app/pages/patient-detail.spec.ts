import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Episodio } from '@cardiocare/shared';
import { fakePatient, loginWith, nextMatch, settle, submitForm, typeInto, until } from './pages.testing';
import { PatientDetail } from './patient-detail';

const fakeEpisode = (id: number, overrides: Partial<Episodio> = {}): Episodio => ({
  id,
  patientId: 5,
  admissionDate: '2026-11-20T08:30:00Z',
  status: 'CLOSED',
  dischargeDate: '2026-11-25T12:00:00Z',
  ...overrides,
});

const getPatient = (r: { method: string; url: string }) => r.method === 'GET' && r.url === '/api/patients/5';
const getEpisodes = (r: { method: string; url: string }) => r.method === 'GET' && r.url === '/api/care-episodes';
const postEpisode = (r: { method: string; url: string }) => r.method === 'POST' && r.url === '/api/care-episodes';

async function setup(permissions: string[] = ['patients:read', 'episodes:read']) {
  sessionStorage.clear();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: ':id', component: PatientDetail }, { path: '', children: [] }])],
  });
  loginWith(permissions);
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl('/5', PatientDetail);
  harness.detectChanges();
  const el = harness.routeNativeElement as HTMLElement;
  const http = TestBed.inject(HttpTestingController);
  const patientReq = () => nextMatch(harness, http, getPatient);
  const episodesReq = () => nextMatch(harness, http, getEpisodes);
  return { harness, el, http, patientReq, episodesReq };
}

const page = (content: Episodio[]) => ({ content, page: 0, size: 50, totalElements: content.length });

describe('PatientDetail', () => {
  it('muestra datos del paciente y sus episodios con estado legible', async () => {
    const { harness, el, patientReq, episodesReq } = await setup();
    const [p, e]: TestRequest[] = [await patientReq(), await episodesReq()];
    expect(e.request.params.get('patientId')).toBe('5');
    p.flush(fakePatient(5, { firstName: 'Luis', lastName: 'Ficticio' }));
    e.flush(page([fakeEpisode(1, { status: 'ACTIVE', dischargeDate: null }), fakeEpisode(2)]));
    await settle(harness);
    expect(el.querySelector('h1')?.textContent).toContain('Luis Ficticio');
    const rows = Array.from(el.querySelectorAll('tbody tr'));
    expect(rows.length).toBe(2);
    expect(rows[0].querySelector('cc-badge')?.textContent).toContain('Activo');
    expect(rows[1].querySelector('cc-badge')?.textContent).toContain('Cerrado');
  });

  it('paciente inexistente (404) muestra estado vacío, no un error genérico', async () => {
    const { harness, el, patientReq, episodesReq } = await setup();
    const [p, e] = [await patientReq(), await episodesReq()];
    p.flush({ detail: 'x' }, { status: 404, statusText: 'Not Found' });
    e.flush(page([]));
    await settle(harness);
    expect(el.textContent).toContain('El paciente no existe');
  });

  it('sin episodes:write no hay botón Episodio', async () => {
    const { harness, el, patientReq, episodesReq } = await setup();
    (await patientReq()).flush(fakePatient(5));
    (await episodesReq()).flush(page([]));
    await settle(harness);
    expect(el.textContent).toContain('aún no tiene episodios');
    expect(el.querySelector('button.cc-btn--primary')).toBeNull();
  });

  it('con episodes:write crea un episodio con fecha ISO, recarga la lista y cierra el formulario', async () => {
    const { harness, el, http, patientReq, episodesReq } = await setup(['patients:read', 'episodes:read', 'episodes:write']);
    (await patientReq()).flush(fakePatient(5));
    (await episodesReq()).flush(page([]));
    await settle(harness);
    const open = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.replace(/\s+/g, ' ').includes('Agregar episodio'),
    ) as HTMLButtonElement;
    open.click();
    await until(harness, () => el.querySelector('cc-episode-form') !== null);
    submitForm(el, 'cc-episode-form form');
    const req = await nextMatch(harness, http, postEpisode);
    expect(req.request.body.patientId).toBe(5);
    expect(req.request.body.admissionDate).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    req.flush(fakeEpisode(9, { status: 'ACTIVE', dischargeDate: null }), { status: 201, statusText: 'Created' });
    const reload = await episodesReq();
    reload.flush(page([fakeEpisode(9, { status: 'ACTIVE', dischargeDate: null })]));
    await settle(harness);
    expect(el.querySelector('cc-episode-form')).toBeNull();
    expect(el.querySelectorAll('tbody tr').length).toBe(1);
  });

  describe('alta hospitalaria', () => {
    const DISCHARGE = '/api/care-episodes/1/discharge';
    const postDischarge = (r: { method: string; url: string }) => r.method === 'POST' && r.url === DISCHARGE;
    const PERMS = ['patients:read', 'episodes:read', 'episodes:discharge'];

    async function open(permissions = PERMS) {
      const ctx = await setup(permissions);
      (await ctx.patientReq()).flush(fakePatient(5));
      (await ctx.episodesReq()).flush(page([fakeEpisode(1, { status: 'ACTIVE', dischargeDate: null }), fakeEpisode(2)]));
      await settle(ctx.harness);
      const button = () =>
        Array.from(ctx.el.querySelectorAll('tbody button')).find((b) => b.textContent?.replace(/\s+/g, ' ').includes('Alta')) as
          | HTMLButtonElement
          | undefined;
      const openForm = async () => {
        button()?.click();
        await until(ctx.harness, () => ctx.el.querySelector('cc-discharge-form') !== null);
      };
      const confirm = () => (ctx.el.querySelector('#dc-confirm') as HTMLInputElement).click();
      return { ...ctx, button, openForm, confirm };
    }

    it('sin episodes:discharge no hay acción de alta', async () => {
      const { el, button } = await open(['patients:read', 'episodes:read', 'episodes:write']);
      expect(button()).toBeUndefined();
      expect(el.textContent).toContain('Acciones');
      expect(el.querySelector('[data-testid="episode-delete"]')).not.toBeNull();
    });

    it('solo los episodios activos ofrecen el alta', async () => {
      const { el } = await open();
      expect(el.querySelectorAll('tbody button').length).toBe(1);
      expect(el.querySelectorAll('tbody tr')[1].querySelector('button')).toBeNull();
    });

    it('exige confirmar el alta y no envía nada sin confirmación', async () => {
      const { harness, el, http, openForm } = await open();
      await openForm();
      submitForm(el, 'cc-discharge-form form');
      await until(harness, () => el.textContent?.includes('Confirma el alta para continuar') ?? false);
      http.expectNone(postDischarge);
    });

    it('registra el alta con fecha ISO y textos recortados, cierra el formulario y recarga los episodios', async () => {
      const { harness, el, http, episodesReq, openForm, confirm } = await open();
      await openForm();
      typeInto(el, '#dc-instructions', '  Reposo relativo.  ');
      confirm();
      submitForm(el, 'cc-discharge-form form');
      const req = await nextMatch(harness, http, postDischarge);
      expect(req.request.body.dischargeDate).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
      expect(req.request.body.instructions).toBe('Reposo relativo.');
      expect('followUp' in req.request.body).toBe(false);
      req.flush({ id: 1, episodeId: 1, authorizedBy: 1, dischargeDate: '2026-12-10T12:00:00Z' }, { status: 201, statusText: 'Created' });
      (await episodesReq()).flush(page([fakeEpisode(1), fakeEpisode(2)]));
      await settle(harness);
      expect(el.querySelector('cc-discharge-form')).toBeNull();
      expect(el.querySelectorAll('tbody button').length).toBe(0);
    });

    it('alta duplicada (409) muestra un mensaje fijo, recarga el estado real y conserva el aviso', async () => {
      const { harness, el, http, episodesReq, openForm, confirm } = await open();
      await openForm();
      confirm();
      submitForm(el, 'cc-discharge-form form');
      (await nextMatch(harness, http, postDischarge)).flush({ detail: 'interno' }, { status: 409, statusText: 'Conflict' });
      (await episodesReq()).flush(page([fakeEpisode(1), fakeEpisode(2)]));
      await settle(harness);
      await until(harness, () => el.querySelector('[data-testid="discharge-error"]') !== null);
      expect(el.querySelector('[data-testid="discharge-error"]')?.textContent).toContain('ya está cerrado o ya tiene un alta registrada');
      expect(el.textContent).not.toContain('interno');
      expect(el.querySelector('cc-discharge-form')).not.toBeNull();
      expect(el.querySelectorAll('tbody button').length).toBe(0);
    });

    it('403 indica que el rol no puede autorizar altas', async () => {
      const { harness, el, http, openForm, confirm } = await open();
      await openForm();
      confirm();
      submitForm(el, 'cc-discharge-form form');
      (await nextMatch(harness, http, postDischarge)).flush({ detail: 'x' }, { status: 403, statusText: 'Forbidden' });
      await until(harness, () => el.querySelector('[data-testid="discharge-error"]') !== null);
      expect(el.querySelector('[data-testid="discharge-error"]')?.textContent).toContain('Tu rol no puede autorizar altas');
    });
  });

  describe('eliminar episodio activo', () => {
    const deleteEpisode = (r: { method: string; url: string }) =>
      r.method === 'DELETE' && r.url === '/api/care-episodes/1';
    const PERMS = ['patients:read', 'episodes:read', 'episodes:write'];

    async function openDelete() {
      const ctx = await setup(PERMS);
      (await ctx.patientReq()).flush(fakePatient(5));
      (await ctx.episodesReq()).flush(page([fakeEpisode(1, { status: 'ACTIVE', dischargeDate: null }), fakeEpisode(2)]));
      await settle(ctx.harness);
      const deleteBtn = () => ctx.el.querySelector('[data-testid="episode-delete"]') as HTMLButtonElement | null;
      return { ...ctx, deleteBtn };
    }

    it('sin episodes:write no ofrece eliminar', async () => {
      const { harness, el, patientReq, episodesReq } = await setup(['patients:read', 'episodes:read', 'episodes:discharge']);
      (await patientReq()).flush(fakePatient(5));
      (await episodesReq()).flush(page([fakeEpisode(1, { status: 'ACTIVE', dischargeDate: null })]));
      await settle(harness);
      expect(el.querySelector('[data-testid="episode-delete"]')).toBeNull();
      expect(el.textContent).toContain('Acciones');
    });

    it('confirma y elimina el activo, recarga la lista', async () => {
      const { harness, el, http, episodesReq, deleteBtn } = await openDelete();
      expect(deleteBtn()).not.toBeNull();
      deleteBtn()!.click();
      await until(harness, () => el.querySelector('[data-testid="episode-delete-confirm"]') !== null);
      (el.querySelector('[data-testid="episode-delete-confirm-btn"]') as HTMLButtonElement).click();
      const req = await nextMatch(harness, http, deleteEpisode);
      expect(req.request.method).toBe('DELETE');
      req.flush(null, { status: 204, statusText: 'No Content' });
      (await episodesReq()).flush(page([fakeEpisode(2)]));
      await settle(harness);
      expect(el.querySelector('[data-testid="episode-delete-confirm"]')).toBeNull();
      expect(el.querySelectorAll('tbody tr').length).toBe(1);
    });

    it('409 muestra mensaje fijo y conserva el diálogo', async () => {
      const { harness, el, http, episodesReq, deleteBtn } = await openDelete();
      deleteBtn()!.click();
      await until(harness, () => el.querySelector('[data-testid="episode-delete-confirm"]') !== null);
      (el.querySelector('[data-testid="episode-delete-confirm-btn"]') as HTMLButtonElement).click();
      (await nextMatch(harness, http, deleteEpisode)).flush({ detail: 'interno' }, { status: 409, statusText: 'Conflict' });
      (await episodesReq()).flush(page([fakeEpisode(1), fakeEpisode(2)]));
      await settle(harness);
      await until(harness, () => el.querySelector('[data-testid="episode-delete-error"]') !== null);
      expect(el.querySelector('[data-testid="episode-delete-error"]')?.textContent).toContain('ya está cerrado');
      expect(el.textContent).not.toContain('interno');
      expect(el.querySelector('[data-testid="episode-delete-confirm"]')).not.toBeNull();
    });
  });

  it('409 al crear episodio muestra un mensaje fijo y deja el formulario abierto', async () => {
    const { harness, el, http, patientReq, episodesReq } = await setup(['patients:read', 'episodes:write']);
    (await patientReq()).flush(fakePatient(5));
    (await episodesReq()).flush(page([]));
    await settle(harness);
    (Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.replace(/\s+/g, ' ').includes('Agregar episodio'),
    ) as HTMLButtonElement).click();
    await until(harness, () => el.querySelector('cc-episode-form') !== null);
    submitForm(el, 'cc-episode-form form');
    (await nextMatch(harness, http, postEpisode)).flush({ detail: 'interno' }, { status: 409, statusText: 'Conflict' });
    await until(harness, () => el.querySelector('[data-testid="episode-error"]') !== null);
    expect(el.querySelector('[data-testid="episode-error"]')?.textContent).toContain('conflicto con los datos existentes');
    expect(el.textContent).not.toContain('interno');
    expect(el.querySelector('cc-episode-form')).not.toBeNull();
  });
});
