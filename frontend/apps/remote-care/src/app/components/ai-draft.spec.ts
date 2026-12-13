import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AiBorrador } from '@cardiocare/shared';
import { isMethod, loginWith, nextMatch, settle, until } from '../care.testing';
import { AiDraft } from './ai-draft';

const SUMMARY = '/api/ai/episodes/4/summary';

const draft: AiBorrador = {
  status: 'OK',
  generator: 'templates',
  episodeId: 4,
  createdAt: '2026-12-10T10:00:00Z',
  sections: [
    { title: 'Signos vitales', items: [{ text: 'FC 88 lpm', source: { table: 'vital_sign_records', id: 12 } }] },
    { title: 'Notas de evolución', items: [] },
  ],
};

async function setup(permissions = ['ai:read']) {
  sessionStorage.clear();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  loginWith(permissions);
  const fixture = TestBed.createComponent(AiDraft);
  fixture.componentRef.setInput('episodeId', 4);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const el = fixture.nativeElement as HTMLElement;
  const button = (label: string) =>
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === label) as HTMLButtonElement | undefined;
  const generate = async (body: AiBorrador | { detail: string }, status = 200) => {
    button('Generar borrador')?.click();
    const req = await nextMatch(fixture, http, isMethod('POST', SUMMARY));
    req.flush(body, { status, statusText: status === 200 ? 'OK' : 'Error' });
    await settle(fixture);
    return req;
  };
  return { fixture, http, el, button, generate };
}

describe('AiDraft (borrador pendiente de revisión humana)', () => {
  it('no pide nada hasta que la persona lo solicita', async () => {
    const { fixture, http, el } = await setup();
    fixture.detectChanges();
    http.expectNone(() => true);
    expect(el.querySelector('[data-testid="ai-draft"]')).toBeNull();
  });

  it('muestra el borrador marcado como pendiente de revisión, con fuentes y "sin información disponible"', async () => {
    const { el, generate } = await setup();
    const req = await generate(draft);
    expect(req.request.body).toBeNull();
    expect(el.querySelector('[data-testid="ai-marker"]')?.textContent).toContain('Generado por IA — pendiente de revisión humana');
    expect(el.textContent).toContain('FC 88 lpm');
    expect(el.textContent).toContain('Fuente: Signos vitales #12');
    expect(el.textContent).toContain('Sin información disponible.');
  });

  it('corregir marca el texto; aceptar registra CORRECTED/ACCEPTED y no guarda nota', async () => {
    const { fixture, http, el, button, generate } = await setup();
    await generate(draft);
    button('Corregir')?.click();
    await until(fixture, () => el.querySelector('textarea') !== null);
    const area = el.querySelector('textarea') as HTMLTextAreaElement;
    area.value = 'FC 90 lpm (revisada)';
    area.dispatchEvent(new Event('input', { bubbles: true }));
    button('Listo')?.click();
    await until(fixture, () => el.querySelector('textarea') === null);
    expect(el.textContent).toContain('FC 90 lpm (revisada)');
    expect(el.textContent).toContain('Corregido');
    button('Aceptar')?.click();
    const review = await nextMatch(fixture, http, isMethod('POST', `${SUMMARY}/review`));
    expect(review.request.body.decision).toBe('CORRECTED');
    review.flush({ id: 1, episodeId: 4, decision: 'CORRECTED', reviewedBy: 'admin', reviewedAt: '2026-12-12T12:00:00Z' }, { status: 201, statusText: 'Created' });
    await until(fixture, () => el.querySelector('[data-testid="ai-accepted"]') !== null);
    expect(el.querySelector('[data-testid="ai-marker"]')?.textContent).toContain('revisado por ti, no guardado');
    expect(el.textContent).toContain('no se guardó en el expediente');
    expect(button('Aceptar')).toBeUndefined();
  });

  it('descartar registra DISCARDED y limpia la pantalla', async () => {
    const { fixture, http, el, button, generate } = await setup();
    await generate(draft);
    button('Descartar')?.click();
    const review = await nextMatch(fixture, http, isMethod('POST', `${SUMMARY}/review`));
    expect(review.request.body.decision).toBe('DISCARDED');
    review.flush({ id: 2, episodeId: 4, decision: 'DISCARDED', reviewedBy: 'admin', reviewedAt: '2026-12-12T12:00:00Z' }, { status: 201, statusText: 'Created' });
    await until(fixture, () => el.querySelector('[data-testid="ai-draft"]') === null);
    expect(el.textContent).not.toContain('FC 88 lpm');
  });

  it('con la IA caída (UNAVAILABLE) avisa con un mensaje claro, sin borrador y sin mostrar texto del servidor', async () => {
    const { el, generate } = await setup();
    await generate({ status: 'UNAVAILABLE', episodeId: 4, message: 'detalle-interno' } as AiBorrador);
    expect(el.querySelector('[data-testid="ai-unavailable"]')?.textContent).toContain('El servicio de IA no está disponible');
    expect(el.querySelector('[data-testid="ai-draft"]')).toBeNull();
    expect(el.textContent).not.toContain('detalle-interno');
  });

  it('un error del servidor muestra un mensaje fijo, nunca su cuerpo, y deja reintentar', async () => {
    const { fixture, el, button, generate } = await setup();
    await generate({ detail: 'interno' }, 500);
    expect(el.querySelector('[data-testid="ai-error"]')?.textContent).toContain('No se pudo solicitar el borrador');
    expect(el.textContent).not.toContain('interno');
    fixture.detectChanges();
    expect(button('Generar borrador')?.disabled).toBe(false);
  });

  it('un 403 explica la falta de permiso', async () => {
    const { el, generate } = await setup();
    await generate({ detail: 'x' }, 403);
    expect(el.querySelector('[data-testid="ai-error"]')?.textContent).toContain('No tienes permiso');
  });
});
