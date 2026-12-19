import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Campo de formulario: etiqueta + control proyectado + pista + error.
 * El control debe tener `id` igual a `inputId` y puede usar `aria-describedby="{inputId}-error"`.
 */
@Component({
  selector: 'cc-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './field.css',
  template: `
    <div class="cc-field">
      <label class="cc-label" [attr.for]="inputId()">
        {{ label() }}
        @if (required()) {
          <span aria-hidden="true"> *</span>
          <span class="cc-visually-hidden"> (obligatorio)</span>
        }
      </label>
      <ng-content />
      @if (hint()) {
        <p class="cc-muted hint">{{ hint() }}</p>
      }
      @if (error()) {
        <p class="cc-error" role="alert" [attr.id]="inputId() + '-error'">{{ error() }}</p>
      }
    </div>
  `,
})
export class Field {
  readonly label = input.required<string>();
  readonly inputId = input.required<string>();
  readonly error = input<string | null>(null);
  readonly hint = input<string>('');
  readonly required = input(false);
}
