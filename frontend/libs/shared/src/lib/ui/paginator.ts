import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

/** Paginador para páginas base 0 del contrato (`page`, `size`, `totalElements`). */
@Component({
  selector: 'cc-paginator',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './paginator.css',
  template: `
    <div class="paginator cc-cluster">
      <p class="cc-muted summary" aria-live="polite">
        @if (total() === 0) {
          Sin registros
        } @else {
          Mostrando {{ from() }}–{{ to() }} de {{ total() }}
        }
      </p>

      <label class="size cc-cluster">
        <span class="cc-muted">Por página</span>
        <select class="cc-input" (change)="onSize($event)">
          @for (option of sizes(); track option) {
            <option [value]="option" [selected]="option === size()">{{ option }}</option>
          }
        </select>
      </label>

      <nav class="pages cc-cluster" aria-label="Paginación">
        <button class="cc-btn cc-hit" type="button" [disabled]="page() <= 0" (click)="pageChange.emit(page() - 1)">
          Anterior
        </button>
        <span class="cc-muted">Página {{ page() + 1 }} de {{ lastPage() + 1 }}</span>
        <button class="cc-btn cc-hit" type="button" [disabled]="page() >= lastPage()" (click)="pageChange.emit(page() + 1)">
          Siguiente
        </button>
      </nav>
    </div>
  `,
})
export class Paginator {
  readonly page = input.required<number>();
  readonly size = input.required<number>();
  readonly total = input.required<number>();
  readonly sizes = input<readonly number[]>([5, 10, 20, 50]);

  readonly pageChange = output<number>();
  readonly sizeChange = output<number>();

  protected readonly lastPage = computed(() => Math.max(0, Math.ceil(this.total() / this.size()) - 1));
  protected readonly from = computed(() => (this.total() === 0 ? 0 : this.page() * this.size() + 1));
  protected readonly to = computed(() => Math.min(this.total(), (this.page() + 1) * this.size()));

  protected onSize(event: Event): void {
    this.sizeChange.emit(Number((event.target as HTMLSelectElement).value));
  }
}
