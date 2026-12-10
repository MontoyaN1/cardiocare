import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService, NoticeService, PROTOTYPE_NOTICE, SessionStore } from '@cardiocare/shared';
import { ManifestService } from './remotes/manifest.service';

@Component({
  selector: 'cc-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly auth = inject(AuthService);
  protected readonly manifest = inject(ManifestService);
  protected readonly session = inject(SessionStore);
  protected readonly notices = inject(NoticeService);
  protected readonly notice = PROTOTYPE_NOTICE;

  constructor() {
    // Con sesión restaurada, el backend confirma roles/permisos vigentes (401 → el interceptor cierra sesión).
    if (this.session.isAuthenticated()) {
      this.auth.refresh().subscribe({ error: () => undefined });
    }
  }

  protected logout(): void {
    this.auth.logout();
  }
}
