import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Docs } from './docs';

describe('Docs', () => {
  async function render() {
    await TestBed.configureTestingModule({
      imports: [Docs],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(Docs);
    fixture.detectChanges();
    return fixture;
  }

  it('muestra el índice lateral y abre la comparación de roles', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;
    const nav = el.querySelector('[aria-label="Secciones de documentación"]')?.textContent ?? '';
    expect(nav).toContain('Administrador');
    expect(nav).toContain('Clínico');
    expect(nav).toContain('Cuidado');
    expect(nav).toContain('CardioCare AI');
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Cómo leer este libro');
    const compare = Array.from(el.querySelectorAll('.sidebar__link')).find((btn) =>
      btn.textContent?.includes('Comparar roles'),
    ) as HTMLButtonElement;
    compare.click();
    fixture.detectChanges();
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Comparar roles');
    expect(el.querySelector('[data-testid="docs-role-matrix"]')?.textContent).toContain('Autorizar alta demostrativa');
    expect(el.textContent).toContain('ADMIN');
    expect(el.textContent).toContain('JEFE_ENFERMERIA');
    expect(el.textContent).toContain('ENFERMERO');
    expect(el.textContent).toContain('MEDICO');
  });

  it('abre el capítulo de un módulo desde el índice', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;
    const clinico = Array.from(el.querySelectorAll('.sidebar__link')).find((btn) =>
      btn.textContent?.trim() === 'Clínico',
    ) as HTMLButtonElement;
    clinico.click();
    fixture.detectChanges();
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Clínico');
    expect(el.textContent).toContain('Paso a paso');
    expect(el.textContent).toContain('Agregar paciente');
  });
});
