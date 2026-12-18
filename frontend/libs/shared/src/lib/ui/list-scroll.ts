import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';

/**
 * Contenedor con scroll vertical para listados.
 * Sustituye el paginador "Anterior/Siguiente/Por página": el usuario desplaza y, al llegar abajo, se pide más.
 */
@Component({
  selector: 'cc-list-scroll',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './list-scroll.css',
  template: `
    <div class="wrap">
      <div
        class="viewport"
        #viewport
        tabindex="0"
        [attr.aria-label]="label()"
        (scroll)="onScroll()"
      >
        <ng-content />
      </div>
      <footer class="footer cc-cluster">
        <p class="cc-muted meta" aria-live="polite">
          @if (total() === 0) {
            Sin registros
          } @else if (loaded() >= total()) {
            {{ total() }} registro{{ total() === 1 ? '' : 's' }}
          } @else {
            {{ loaded() }} de {{ total() }} · sigue desplazando
          }
        </p>
        @if (loadingMore()) {
          <span class="cc-muted">Cargando…</span>
        } @else if (loaded() < total()) {
          <button type="button" class="cc-btn cc-btn--ghost cc-hit more" (click)="loadMore.emit()">
            Cargar más
          </button>
        }
      </footer>
    </div>
  `,
})
export class ListScroll {
  readonly label = input('Listado');
  readonly loaded = input.required<number>();
  readonly total = input.required<number>();
  readonly loadingMore = input(false);

  readonly loadMore = output<void>();

  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');

  protected onScroll(): void {
    const el = this.viewport()?.nativeElement;
    if (!el || this.loadingMore() || this.loaded() >= this.total()) return;
    const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (remaining < 80) this.loadMore.emit();
  }
}
