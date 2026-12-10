import { computed, Injectable } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { availableRemotes } from './remote-registry';

/** Lee el manifest de federation (config por entorno) y expone los remotes disponibles. */
@Injectable({ providedIn: 'root' })
export class ManifestService {
  private readonly manifest = httpResource<Record<string, string>>(() => 'federation.manifest.json');

  readonly loading = computed(() => this.manifest.isLoading());
  readonly failed = computed(() => this.manifest.error() !== undefined);
  readonly remotes = computed(() => availableRemotes(this.manifest.hasValue() ? this.manifest.value() : undefined));
}
