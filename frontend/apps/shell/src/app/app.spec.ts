import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

async function render(manifest: Record<string, string> | null) {
  const fixture = TestBed.createComponent(App);
  fixture.detectChanges();
  const req = TestBed.inject(HttpTestingController).expectOne('federation.manifest.json');
  if (manifest) {
    req.flush(manifest);
  } else {
    req.flush('error', { status: 500, statusText: 'Server Error' });
  }
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('App (shell)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
  });

  it('muestra la marca y el aviso de datos ficticios', async () => {
    const el = await render({});
    expect(el.querySelector('.brand')?.textContent).toContain('CardioCare');
    expect(el.querySelector('.notice')?.textContent).toContain('datos ficticios');
  });

  it('arma el menú desde el manifest y no inventa remotes ausentes', async () => {
    const el = await render({ 'remote-clinical': 'http://localhost:4201/remoteEntry.json' });
    const links = Array.from(el.querySelectorAll('.nav__link')).map((a) => a.textContent?.trim());
    expect(links).toEqual(['Inicio', 'Clínico']);
  });

  it('si el manifest falla, el shell sigue funcionando solo con Inicio', async () => {
    const el = await render(null);
    const links = Array.from(el.querySelectorAll('.nav__link')).map((a) => a.textContent?.trim());
    expect(links).toEqual(['Inicio']);
  });
});
