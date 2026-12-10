import { computed, inject, Injectable } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { SessionStore } from '@cardiocare/shared';
import { availableRemotes } from './remote-registry';

/** Lee el manifest de federation (config por entorno) y expone los remotes disponibles y visibles. */
@Injectable({ providedIn: 'root' })
export class ManifestService {
  private readonly session = inject(SessionStore);
  private readonly manifest = httpResource<Record<string, string>>(() => 'federation.manifest.json');

  readonly loading = computed(() => this.manifest.isLoading());
  readonly failed = computed(() => this.manifest.error() !== undefined);
  /** Remotes que existen en el manifest (independiente de quién sea el usuario). */
  readonly remotes = computed(() => availableRemotes(this.manifest.hasValue() ? this.manifest.value() : undefined));
  /** Remotes que el usuario actual puede ver: oculta lo que su sesión no permite. */
  readonly visible = computed(() => this.remotes().filter((remote) => this.session.can(remote.access)));
}
