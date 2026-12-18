import { Injectable, signal } from '@angular/core';

export type NoticeKind = 'info' | 'warning' | 'error';

export interface Notice {
  /** Cambia en cada show para reiniciar la animación del temporizador. */
  readonly id: number;
  readonly message: string;
  readonly kind: NoticeKind;
}

/** Duración visible del aviso (barra inferior + auto-cierre). */
export const NOTICE_DURATION_MS = 5000;

/** Aviso transversal (uno a la vez). Solo mensajes genéricos: nunca datos clínicos. */
@Injectable({ providedIn: 'root' })
export class NoticeService {
  private readonly current = signal<Notice | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  readonly notice = this.current.asReadonly();
  readonly durationMs = NOTICE_DURATION_MS;

  show(message: string, kind: NoticeKind = 'info'): void {
    clearTimeout(this.timer);
    this.current.set({ id: ++this.seq, message, kind });
    this.timer = setTimeout(() => this.dismiss(), NOTICE_DURATION_MS);
  }

  dismiss(): void {
    clearTimeout(this.timer);
    this.current.set(null);
  }
}
