import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Badge, BadgeTone } from './badge';
import { Field } from './field';
import { formatDate, formatDateTime, toDateTimeLocalValue } from './format';
import { Paginator } from './paginator';
import { State } from './state';

@Component({
  imports: [Badge, State, Field, Paginator],
  template: `
    <cc-badge [tone]="tone()">Activo</cc-badge>
    <cc-state [kind]="stateKind()" [message]="stateMessage()" (retry)="retries = retries + 1" />
    <cc-field label="Nombre" inputId="n" [required]="true" [error]="error()" hint="Como en el documento">
      <input id="n" class="cc-input" />
    </cc-field>
    <cc-paginator
      [page]="page()"
      [size]="size()"
      [total]="total()"
      (pageChange)="page.set($event)"
      (sizeChange)="size.set($event)"
    />
  `,
})
class Host {
  readonly tone = signal<BadgeTone>('success');
  readonly stateKind = signal<'loading' | 'error' | 'empty'>('loading');
  readonly stateMessage = signal('');
  readonly error = signal<string | null>(null);
  readonly page = signal(0);
  readonly size = signal(5);
  readonly total = signal(12);
  retries = 0;
}

function setup() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, host: fixture.componentInstance, el };
}

const click = (el: Element | null) => (el as HTMLButtonElement).click();

describe('cc-badge', () => {
  it('muestra el texto proyectado y expone el tono', () => {
    const { el, host, fixture } = setup();
    expect(el.querySelector('cc-badge')?.textContent?.trim()).toBe('Activo');
    expect(el.querySelector('.badge')?.getAttribute('data-tone')).toBe('success');
    host.tone.set('danger');
    fixture.detectChanges();
    expect(el.querySelector('.badge')?.getAttribute('data-tone')).toBe('danger');
    host.tone.set('admin');
    fixture.detectChanges();
    expect(el.querySelector('.badge')?.getAttribute('data-tone')).toBe('admin');
  });
});

describe('cc-state', () => {
  it('cargando: role=status con texto por defecto', () => {
    const { el } = setup();
    const p = el.querySelector('cc-state [role="status"]');
    expect(p?.textContent).toContain('Cargando');
  });

  it('error: role=alert, mensaje propio y botón Reintentar que emite', () => {
    const { el, host, fixture } = setup();
    host.stateKind.set('error');
    host.stateMessage.set('Falló la consulta.');
    fixture.detectChanges();
    expect(el.querySelector('cc-state [role="alert"]')?.textContent).toContain('Falló la consulta.');
    click(el.querySelector('cc-state button'));
    expect(host.retries).toBe(1);
  });

  it('vacío: mensaje por defecto', () => {
    const { el, host, fixture } = setup();
    host.stateKind.set('empty');
    fixture.detectChanges();
    expect(el.querySelector('cc-state')?.textContent).toContain('No hay resultados');
  });
});

describe('cc-field', () => {
  it('asocia la etiqueta al control, marca obligatorio y muestra pista', () => {
    const { el } = setup();
    expect(el.querySelector('cc-field label')?.getAttribute('for')).toBe('n');
    expect(el.querySelector('cc-field')?.textContent).toContain('(obligatorio)');
    expect(el.querySelector('cc-field .hint')?.textContent).toContain('Como en el documento');
  });

  it('muestra el error como alerta enlazable por id', () => {
    const { el, host, fixture } = setup();
    expect(el.querySelector('cc-field .cc-error')).toBeNull();
    host.error.set('Ingresa el nombre.');
    fixture.detectChanges();
    const err = el.querySelector('cc-field .cc-error');
    expect(err?.getAttribute('role')).toBe('alert');
    expect(err?.id).toBe('n-error');
  });
});

describe('cc-paginator', () => {
  const buttons = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLButtonElement>('cc-paginator nav button'));

  it('resume el rango y la página actual (base 0 → texto base 1)', () => {
    const { el } = setup();
    const text = el.querySelector('cc-paginator')?.textContent ?? '';
    expect(text).toContain('Mostrando 1–5 de 12');
    expect(text).toContain('Página 1 de 3');
  });

  it('Anterior deshabilitado en la primera página; Siguiente avanza', () => {
    const { el, host, fixture } = setup();
    const [prev, next] = buttons(el);
    expect(prev.disabled).toBe(true);
    next.click();
    fixture.detectChanges();
    expect(host.page()).toBe(1);
    expect(el.querySelector('cc-paginator')?.textContent).toContain('Mostrando 6–10 de 12');
  });

  it('en la última página Siguiente se deshabilita y el rango se recorta al total', () => {
    const { el, host, fixture } = setup();
    host.page.set(2);
    fixture.detectChanges();
    expect(buttons(el)[1].disabled).toBe(true);
    expect(el.querySelector('cc-paginator')?.textContent).toContain('Mostrando 11–12 de 12');
  });

  it('cambiar el tamaño emite el nuevo valor numérico', () => {
    const { el, host, fixture } = setup();
    const select = el.querySelector('cc-paginator select') as HTMLSelectElement;
    select.value = '10';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.size()).toBe(10);
  });

  it('sin registros: texto claro, sin rango', () => {
    const { el, host, fixture } = setup();
    host.total.set(0);
    fixture.detectChanges();
    const text = el.querySelector('cc-paginator')?.textContent ?? '';
    expect(text).toContain('Sin registros');
    expect(text).toContain('Página 1 de 1');
  });
});

describe('formato de fechas', () => {
  it('valores vacíos o inválidos devuelven guion', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate('no-es-fecha')).toBe('—');
    expect(formatDateTime(undefined)).toBe('—');
  });

  it('una fecha sin hora no se desplaza de día por la zona horaria', () => {
    expect(formatDate('2000-01-31')).toContain('31');
  });

  it('formatDateTime incluye la hora', () => {
    expect(formatDateTime('2026-12-05T21:41:00Z')).toMatch(/\d{1,2}:\d{2}/);
  });

  it('toDateTimeLocalValue produce el formato de datetime-local', () => {
    expect(toDateTimeLocalValue(new Date(2026, 11, 5, 9, 7))).toBe('2026-12-05T09:07');
  });
});
