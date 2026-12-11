import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface TrendPoint {
  /** Instante en milisegundos (eje X). */
  readonly at: number;
  readonly value: number;
}

const WIDTH = 300;
const HEIGHT = 120;
const PAD = 12;

/**
 * Gráfico de tendencia en SVG propio (sin librerías). Escala al ancho del contenedor; el valor
 * exacto de cada registro vive en la tabla asociada, el gráfico solo muestra la forma.
 */
@Component({
  selector: 'cc-trend-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './trend-chart.css',
  template: `
    @if (geometry(); as g) {
      <figure class="chart">
        <svg [attr.viewBox]="'0 0 ' + width + ' ' + height" role="img" [attr.aria-label]="summary()">
          <line class="axis" [attr.x1]="pad" [attr.y1]="height - pad" [attr.x2]="width - pad" [attr.y2]="height - pad" />
          <polyline class="line" [attr.points]="g.line" />
          @for (d of g.dots; track $index) {
            <circle class="dot" [attr.cx]="d.x" [attr.cy]="d.y" r="3.5" />
          }
        </svg>
        <figcaption class="cc-muted">Mín {{ g.min }} · Máx {{ g.max }} {{ unit() }}</figcaption>
      </figure>
    } @else {
      <p class="cc-muted" data-testid="chart-empty">Se necesitan al menos 2 registros para ver la tendencia.</p>
    }
  `,
})
export class TrendChart {
  readonly points = input.required<readonly TrendPoint[]>();
  readonly label = input.required<string>();
  readonly unit = input('');

  protected readonly width = WIDTH;
  protected readonly height = HEIGHT;
  protected readonly pad = PAD;

  protected readonly geometry = computed(() => {
    const pts = [...this.points()].sort((a, b) => a.at - b.at);
    if (pts.length < 2) return null;
    const values = pts.map((p) => p.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const t0 = pts[0].at;
    const span = pts[pts.length - 1].at - t0 || 1;
    const range = max - min;
    const dots = pts.map((p, i) => ({
      x: round(PAD + (pts.length === 2 || span === 1 ? i / (pts.length - 1) : (p.at - t0) / span) * (WIDTH - 2 * PAD)),
      y: round(range === 0 ? HEIGHT / 2 : HEIGHT - PAD - ((p.value - min) / range) * (HEIGHT - 2 * PAD)),
    }));
    return { dots, line: dots.map((d) => `${d.x},${d.y}`).join(' '), min, max };
  });

  protected readonly summary = computed(() => {
    const pts = [...this.points()].sort((a, b) => a.at - b.at);
    const last = pts[pts.length - 1];
    return last
      ? `Tendencia de ${this.label()}: ${pts.length} registros, último valor ${last.value} ${this.unit()}`.trim()
      : `Tendencia de ${this.label()}: sin registros`;
  });
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}
