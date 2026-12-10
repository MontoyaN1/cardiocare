import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PROTOTYPE_NOTICE } from '@cardiocare/shared';

/** Raíz del modo independiente (el remote debe poder probarse solo, sin shell). */
@Component({
  selector: 'cc-root',
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.css',
  template: `
    <div class="cc-page cc-stack">
      <p class="cc-muted">remote-clinical · modo independiente · {{ notice }}</p>
      <router-outlet />
    </div>
  `,
})
export class App {
  protected readonly notice = PROTOTYPE_NOTICE;
}
