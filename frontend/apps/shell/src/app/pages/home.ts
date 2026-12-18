import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '@cardiocare/shared';
import { ManifestService } from '../remotes/manifest.service';

@Component({
  selector: 'cc-home',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './home.css',
  template: `
    <section class="home cc-stack">
      <header class="cc-page-header">
        <div class="cc-page-header__lead">
          <h1 class="cc-display">Secciones</h1>
        </div>
      </header>

      @if (manifest.loading()) {
        <p class="cc-muted" role="status">Cargando módulos…</p>
      } @else if (manifest.failed()) {
        <p class="cc-card" role="alert">No se pudo leer la configuración de módulos.</p>
      } @else if (manifest.visible().length === 0) {
        <p class="cc-muted">Tu perfil no tiene módulos habilitados.</p>
      } @else {
        <ul class="cc-grid-auto modules">
          @for (remote of manifest.visible(); track remote.name) {
            <li>
              <a class="cc-tile" [routerLink]="['/', remote.path]">
                <span class="cc-tile__icon"><cc-icon [name]="remote.icon" /></span>
                <h2 class="cc-tile__title">{{ remote.label }}</h2>
                <p class="cc-tile__hint">{{ remote.hint }}</p>
                <span class="tile__go">
                  Abrir
                  <cc-icon name="arrow-right" />
                </span>
              </a>
            </li>
          }
        </ul>
      }

      <a class="cc-tile docs-tile" routerLink="/documentacion" data-testid="docs-tile">
        <span class="cc-tile__icon"><cc-icon name="clipboard" /></span>
        <h2 class="cc-tile__title">Documentación</h2>
        <p class="cc-tile__hint">Roles, módulos y procesos del prototipo</p>
        <span class="tile__go">
          Abrir
          <cc-icon name="arrow-right" />
        </span>
      </a>
    </section>
  `,
})
export class Home {
  protected readonly manifest = inject(ManifestService);
}
