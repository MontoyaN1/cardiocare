import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { fakeNote, isGet, isMethod, loginWith, nextMatch, page, settle, submitForm, typeInto, until } from '../care.testing';
import { NotesSection } from './notes-section';

const NOTES = '/api/clinical-notes';

async function loaded(permissions = ['notes:read', 'notes:write'], notes = [fakeNote(1), fakeNote(3), fakeNote(2)]) {
  sessionStorage.clear();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  loginWith(permissions);
  const fixture = TestBed.createComponent(NotesSection);
  fixture.componentRef.setInput('episodeId', 4);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const req = await nextMatch(fixture, http, isGet(NOTES));
  expect(req.request.params.get('episodeId')).toBe('4');
  req.flush(page(notes));
  await settle(fixture);
  return { fixture, http, el: fixture.nativeElement as HTMLElement };
}

const click = (el: HTMLElement, selector: string) => (el.querySelector(selector) as HTMLButtonElement).click();

async function openCreate(fixture: { detectChanges(): void }, el: HTMLElement) {
  click(el, '[data-testid="note-add"]');
  await until(fixture, () => el.querySelector('[data-testid="note-form-modal"] form') !== null);
}

describe('NotesSection', () => {
  it('lista las notas en tabla de la más reciente a la más antigua', async () => {
    const { el } = await loaded();
    const texts = Array.from(el.querySelectorAll('[data-testid="notes-table"] tbody .note-preview')).map((p) => p.textContent);
    expect(texts).toEqual(['Nota ficticia 3', 'Nota ficticia 2', 'Nota ficticia 1']);
  });

  it('sin notes:write no hay botón de agregar ni acciones de corrección', async () => {
    const { el } = await loaded(['notes:read']);
    expect(el.querySelector('[data-testid="note-add"]')).toBeNull();
    expect(el.querySelector('[data-testid="note-edit"]')).toBeNull();
    expect(el.querySelectorAll('[data-testid="note-view"]').length).toBe(3);
  });

  it('solo quien escribió la nota ve Corregir y Anular', async () => {
    const { el } = await loaded(undefined, [fakeNote(1, { professionalId: 1 }), fakeNote(2, { professionalId: 5 })]);
    expect(el.querySelectorAll('[data-testid="note-edit"]').length).toBe(1);
    expect(el.querySelectorAll('[data-testid="note-annul"]').length).toBe(1);
  });

  it('una nota vacía o solo con espacios no se envía', async () => {
    const { fixture, el, http } = await loaded();
    await openCreate(fixture, el);
    typeInto(el, '#note-content', '   ');
    submitForm(el);
    await until(fixture, () => el.textContent?.includes('Escribe el contenido de la nota') ?? false);
    http.expectNone(isMethod('POST', NOTES));
  });

  it('envía el contenido recortado, cierra el modal y recarga la lista', async () => {
    const { fixture, el, http } = await loaded();
    await openCreate(fixture, el);
    typeInto(el, '#note-content', '  Paciente estable.  ');
    submitForm(el);
    const post = await nextMatch(fixture, http, isMethod('POST', NOTES));
    expect(post.request.body).toEqual({ episodeId: 4, content: 'Paciente estable.' });
    post.flush(fakeNote(4), { status: 201, statusText: 'Created' });
    (await nextMatch(fixture, http, isGet(NOTES))).flush(page([fakeNote(4)]));
    await settle(fixture);
    expect(el.querySelector('[data-testid="note-form-modal"]')).toBeNull();
    expect(el.querySelectorAll('[data-testid="notes-table"] tbody tr').length).toBe(1);
  });

  it('un error del servidor muestra un mensaje fijo, nunca su cuerpo', async () => {
    const { fixture, el, http } = await loaded();
    await openCreate(fixture, el);
    typeInto(el, '#note-content', 'Texto');
    submitForm(el);
    (await nextMatch(fixture, http, isMethod('POST', NOTES))).flush({ detail: 'interno' }, { status: 500, statusText: 'Server Error' });
    await until(fixture, () => el.querySelector('[data-testid="note-error"]') !== null);
    expect(el.querySelector('[data-testid="note-error"]')?.textContent).toContain('No se pudo guardar la nota');
    expect(el.textContent).not.toContain('interno');
  });

  it('Ver muestra la nota completa en un modal', async () => {
    const { fixture, el } = await loaded(undefined, [fakeNote(1, { content: 'Texto largo de evolución', professionalName: 'Médico Demo' })]);
    click(el, '[data-testid="note-view"]');
    await until(fixture, () => el.querySelector('[data-testid="note-view-modal"]') !== null);
    expect(el.querySelector('[data-testid="note-view-content"]')?.textContent).toContain('Texto largo de evolución');
    expect(el.querySelector('[data-testid="note-view-modal"]')?.textContent).toContain('Médico Demo');
  });

  it('Corregir exige motivo y envía PUT con contenido y motivo', async () => {
    const { fixture, el, http } = await loaded(undefined, [fakeNote(1, { professionalId: 1 })]);
    click(el, '[data-testid="note-edit"]');
    await until(fixture, () => el.querySelector('#note-reason') !== null);
    expect((el.querySelector('#note-content') as HTMLTextAreaElement).value).toBe('Nota ficticia 1');
    typeInto(el, '#note-content', 'Nota corregida');
    submitForm(el);
    await until(fixture, () => el.textContent?.includes('motivo de la corrección') ?? false);
    http.expectNone(isMethod('PUT', `${NOTES}/1`));

    typeInto(el, '#note-reason', 'Dato incompleto');
    submitForm(el);
    const put = await nextMatch(fixture, http, isMethod('PUT', `${NOTES}/1`));
    expect(put.request.body).toEqual({ content: 'Nota corregida', reason: 'Dato incompleto' });
    put.flush(fakeNote(1, { content: 'Nota corregida', correctedAt: '2026-12-02T10:00:00Z' }));
    (await nextMatch(fixture, http, isGet(NOTES))).flush(page([fakeNote(1, { professionalId: 1, content: 'Nota corregida', correctedAt: '2026-12-02T10:00:00Z' })]));
    await settle(fixture);
    expect(el.querySelector('[data-testid="notes-table"] tbody tr')?.textContent).toContain('Corregido');
  });

  it('Anular pide motivo y la nota queda marcada como anulada', async () => {
    const { fixture, el, http } = await loaded(undefined, [fakeNote(1, { professionalId: 1 })]);
    click(el, '[data-testid="note-annul"]');
    await until(fixture, () => el.querySelector('[data-testid="note-annul-confirm"]') !== null);
    submitForm(el, '[data-testid="note-annul-confirm"] form');
    await until(fixture, () => el.textContent?.includes('Indica el motivo') ?? false);
    http.expectNone(isMethod('POST', `${NOTES}/1/annul`));

    typeInto(el, '#confirm-reason', 'Nota duplicada');
    submitForm(el, '[data-testid="note-annul-confirm"] form');
    const post = await nextMatch(fixture, http, isMethod('POST', `${NOTES}/1/annul`));
    expect(post.request.body).toEqual({ reason: 'Nota duplicada' });
    post.flush(fakeNote(1, { annulledAt: '2026-12-02T10:00:00Z' }));
    (await nextMatch(fixture, http, isGet(NOTES))).flush(page([fakeNote(1, { professionalId: 1, annulledAt: '2026-12-02T10:00:00Z' })]));
    await settle(fixture);
    expect(el.querySelector('[data-testid="notes-table"] tbody tr')?.getAttribute('data-annulled')).toBe('true');
  });
});
