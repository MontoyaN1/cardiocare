import { Injectable, signal } from '@angular/core';

export type NoticeKind = 'info' | 'warning' | 'error';

export interface Notice {
  readonly message: string;
  readonly kind: NoticeKind;
}

const AUTO_DISMISS_MS = 8000;

/** Aviso transversal (uno a la vez). Solo mensajes genéricos: nunca datos clínicos. */
@Injectable({ providedIn: 'root' })
export class NoticeService {
  private readonly current = signal<Notice | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;

  readonly notice = this.current.asReadonly();

  show(message: string, kind: NoticeKind = 'info'): void {
    clearTimeout(this.timer);
    this.current.set({ message, kind });
    this.timer = setTimeout(() => this.dismiss(), AUTO_DISMISS_MS);
  }

  dismiss(): void {
    clearTimeout(this.timer);
    this.current.set(null);
  }
}
