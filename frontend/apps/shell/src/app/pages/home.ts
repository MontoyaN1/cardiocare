import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ManifestService } from '../remotes/manifest.service';

@Component({
  selector: 'cc-home',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './home.css',
  template: `
    <section class="cc-stack">
      <h1 class="cc-display">CardioCare</h1>
      <p class="cc-prose">
        Prototipo educativo de gestión del cuidado postoperatorio cardiovascular. Todos los datos son ficticios.
      </p>

      @if (manifest.loading()) {
        <p class="cc-muted" role="status">Cargando módulos…</p>
      } @else if (manifest.failed()) {
        <p class="cc-card" role="alert">No se pudo leer la configuración de módulos.</p>
      } @else if (manifest.remotes().length === 0) {
        <p class="cc-muted">No hay módulos configurados.</p>
      } @else {
        <ul class="cc-grid-auto modules">
          @for (remote of manifest.remotes(); track remote.name) {
            <li class="cc-card">
              <a class="cc-title" [routerLink]="['/', remote.path]">{{ remote.label }}</a>
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class Home {
  protected readonly manifest = inject(ManifestService);
}
