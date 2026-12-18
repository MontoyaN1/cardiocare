import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Iconos SVG inline del prototipo (sin dependencia externa). */
export type CcIconName =
  | 'home'
  | 'clinical'
  | 'care'
  | 'shifts'
  | 'admin'
  | 'logout'
  | 'plus'
  | 'search'
  | 'check'
  | 'x'
  | 'user'
  | 'users'
  | 'heart'
  | 'clipboard'
  | 'sparkles'
  | 'arrow-right'
  | 'filter'
  | 'send'
  | 'eye'
  | 'alert'
  | 'lock'
  | 'back'
  | 'edit'
  | 'trash';

/** Paths estilo Lucide (viewBox 0 0 24 24, stroke). */
const PATHS: Record<CcIconName, string> = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  clinical: 'M11 4h2v6h6v2h-6v6h-2v-6H5v-2h6z',
  care: 'M19.5 12.5c0 4.5-7.5 8.5-7.5 8.5s-7.5-4-7.5-8.5a5 5 0 0 1 9.5-2.2 5 5 0 0 1 5.5 2.2',
  shifts: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  admin: 'M12 3 4 6v5c0 5 3.5 9 8 10 4.5-1 8-5 8-10V6zM12 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8.5 17.5c.8-1.5 2.2-2.5 3.5-2.5s2.7 1 3.5 2.5',
  logout: 'M10 17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5M15 16l4-4-4-4M19 12H10',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM20 20l-3.5-3.5',
  check: 'M5 12.5 10 17.5 19 7',
  x: 'M6 6l12 12M18 6 6 18',
  user: 'M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4zM4 20a8 8 0 0 1 16 0',
  users: 'M16 11a3 3 0 1 0-3-3M8 13a3 3 0 1 0-3-3M12 15c-3.5 0-6.5 1.5-6.5 3.5V20h8M15 15c3 0 5.5 1.2 5.5 3v2H16',
  heart: 'M19.5 12.5c0 4.5-7.5 8.5-7.5 8.5s-7.5-4-7.5-8.5a5 5 0 0 1 9.5-2.2 5 5 0 0 1 5.5 2.2',
  clipboard: 'M9 5h6M9 3h6a1 1 0 0 1 1 1v1H8V4a1 1 0 0 1 1-1zM8 7h8v13H8z',
  sparkles: 'M12 3v4M12 17v4M4.9 7.5l2.8 2.8M16.3 13.7l2.8 2.8M3 12h4M17 12h4M4.9 16.5l2.8-2.8M16.3 10.3l2.8-2.8',
  'arrow-right': 'M5 12h14M13 6l6 6-6 6',
  filter: 'M4 6h16M7 12h10M10 18h4',
  send: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  alert: 'M12 9v4M12 17h.01M10.3 4.3 2.8 18a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z',
  lock: 'M8 11V8a4 4 0 0 1 8 0v3M7 11h10v10H7z',
  back: 'M15 18l-6-6 6-6',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  trash: 'M4 7h16M9 7V5h6v2M8 7l1 12h6l1-12',
};

/** Icono tipográfico: escala con el texto del control (`1em`). */
@Component({
  selector: 'cc-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './icon.css',
  host: {
    '[attr.aria-hidden]': 'label() ? null : "true"',
    '[attr.role]': 'label() ? "img" : null',
    '[attr.aria-label]': 'label() || null',
  },
  template: `
    <svg class="icon" viewBox="0 0 24 24" focusable="false">
      <path [attr.d]="d()" />
    </svg>
  `,
})
export class Icon {
  readonly name = input.required<CcIconName>();
  /** Si se pasa, el icono es anunciable; si no, decorativo. */
  readonly label = input<string | undefined>(undefined);

  protected readonly d = computed(() => PATHS[this.name()] ?? PATHS.alert);
}
