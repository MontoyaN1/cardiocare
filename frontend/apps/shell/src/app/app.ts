import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { PROTOTYPE_NOTICE } from '@cardiocare/shared';
import { ManifestService } from './remotes/manifest.service';

@Component({
  selector: 'cc-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly manifest = inject(ManifestService);
  protected readonly notice = PROTOTYPE_NOTICE;
}
