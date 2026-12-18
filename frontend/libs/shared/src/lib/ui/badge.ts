import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BadgeTone =
  | 'neutral'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'admin'
  | 'jefe'
  | 'enfermero'
  | 'medico';

/** Etiqueta de estado. El color nunca es el único canal: siempre lleva texto. */
@Component({
  selector: 'cc-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './badge.css',
  template: `<span class="badge" [attr.data-tone]="tone()"><ng-content /></span>`,
})
export class Badge {
  readonly tone = input<BadgeTone>('neutral');
}
