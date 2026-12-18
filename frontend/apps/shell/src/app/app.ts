import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { AuthService, Icon, NoticeKind, NoticeService, SessionStore } from '@cardiocare/shared';
import { filter, map, startWith } from 'rxjs';
import { REMOTE_DEFINITIONS } from './remotes/remote-registry';

function pathOf(url: string): string {
  return url.split('?')[0].split('#')[0];
}

function isHomeUrl(url: string): boolean {
  const path = pathOf(url);
  return path === '/' || path === '';
}

function isDocsUrl(url: string): boolean {
  return pathOf(url).split('/').filter(Boolean)[0] === 'documentacion';
}

function brandLabelFor(url: string): string {
  if (isHomeUrl(url)) return 'CardioCare';
  const section = pathOf(url).split('/').filter(Boolean)[0];
  if (section === 'documentacion') return 'Documentación';
  return REMOTE_DEFINITIONS.find((def) => def.path === section)?.label ?? 'CardioCare';
}

@Component({
  selector: 'cc-root',
  imports: [RouterOutlet, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly session = inject(SessionStore);
  protected readonly notices = inject(NoticeService);
  /** Cola de un elemento: `track` por id reinicia la animación del temporizador. */
  protected readonly toastQueue = computed(() => {
    const n = this.notices.notice();
    return n ? [n] : [];
  });

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  protected readonly atHome = computed(() => isHomeUrl(this.url()));
  protected readonly atDocs = computed(() => isDocsUrl(this.url()));
  protected readonly brandLabel = computed(() => brandLabelFor(this.url()));
  protected readonly showHomeNav = computed(
    () => this.session.isAuthenticated() && !this.atHome() && !this.atDocs(),
  );
  protected readonly showTopbar = computed(() => this.session.isAuthenticated() && !this.atDocs());

  constructor() {
    // Con sesión restaurada, el backend confirma roles/permisos vigentes (401 → el interceptor cierra sesión).
    if (this.session.isAuthenticated()) {
      this.auth.refresh().subscribe({ error: () => undefined });
    }
  }

  protected logout(): void {
    this.auth.logout();
  }

  protected toastIcon(kind: NoticeKind): 'check' | 'alert' {
    return kind === 'info' ? 'check' : 'alert';
  }
}
