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

describe('NotesSection (append-only)', () => {
  it('lista las notas de la más reciente a la más antigua', async () => {
    const { el } = await loaded();
    const texts = Array.from(el.querySelectorAll('li .note')).map((p) => p.textContent);
    expect(texts).toEqual(['Nota ficticia 3', 'Nota ficticia 2', 'Nota ficticia 1']);
  });

  it('no ofrece editar ni borrar: el único botón es "Agregar"', async () => {
    const { el } = await loaded();
    expect(Array.from(el.querySelectorAll('button')).map((b) => b.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['Agregar']);
    expect(el.querySelectorAll('li button, li a').length).toBe(0);
  });

  it('sin notes:write no hay formulario', async () => {
    const { el } = await loaded(['notes:read']);
    expect(el.querySelector('form')).toBeNull();
  });

  it('una nota vacía o solo con espacios no se envía', async () => {
    const { fixture, el, http } = await loaded();
    typeInto(el, '#note-content', '   ');
    submitForm(el);
    await until(fixture, () => el.textContent?.includes('Escribe el contenido de la nota') ?? false);
    http.expectNone(isMethod('POST', NOTES));
  });

  it('envía el contenido recortado, vacía el campo y recarga la lista', async () => {
    const { fixture, el, http } = await loaded();
    typeInto(el, '#note-content', '  Paciente estable.  ');
    submitForm(el);
    const post = await nextMatch(fixture, http, isMethod('POST', NOTES));
    expect(post.request.body).toEqual({ episodeId: 4, content: 'Paciente estable.' });
    post.flush(fakeNote(4), { status: 201, statusText: 'Created' });
    (await nextMatch(fixture, http, isGet(NOTES))).flush(page([fakeNote(4)]));
    await settle(fixture);
    expect(el.querySelectorAll('li').length).toBe(1);
  });

  it('un error del servidor muestra un mensaje fijo, nunca su cuerpo', async () => {
    const { fixture, el, http } = await loaded();
    typeInto(el, '#note-content', 'Texto');
    submitForm(el);
    (await nextMatch(fixture, http, isMethod('POST', NOTES))).flush({ detail: 'interno' }, { status: 500, statusText: 'Server Error' });
    await until(fixture, () => el.querySelector('[data-testid="note-error"]') !== null);
    expect(el.querySelector('[data-testid="note-error"]')?.textContent).toContain('No se pudo guardar la nota');
    expect(el.textContent).not.toContain('interno');
  });
});
