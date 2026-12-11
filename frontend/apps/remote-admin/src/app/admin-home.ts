import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Badge, SessionStore } from '@cardiocare/shared';

/** Etiqueta legible de cada módulo de permisos (el prefijo antes de ":"). */
const MODULES: Record<string, string> = {
  patients: 'Pacientes',
  episodes: 'Episodios',
  vitals: 'Signos vitales',
  notes: 'Notas de evolución',
  tasks: 'Actividades',
  shifts: 'Turnos',
  handovers: 'Entregas de turno',
  ai: 'Asistente IA',
};

/**
 * Administración (alcance limitado por el contrato): el contrato `openapi.yaml` aún no define
 * endpoints de usuarios, roles ni auditoría, así que este módulo solo muestra, en lectura, la
 * sesión y los permisos efectivos de quien administra. La gestión llegará cuando exista el contrato.
 */
@Component({
  selector: 'cc-admin-home',
  imports: [Badge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './admin-home.css',
  template: `
    <section class="cc-stack">
      <h1 class="cc-title">Administración</h1>

      @if (user(); as u) {
        <div class="cc-card cc-stack">
          <h2 class="cc-title">Mi sesión</h2>
          <dl class="facts">
            <div>
              <dt class="cc-muted">Usuario</dt>
              <dd>{{ u.fullName || u.username }} ({{ u.username }})</dd>
            </div>
            <div>
              <dt class="cc-muted">Roles</dt>
              <dd class="cc-cluster">
                @for (r of u.roles; track r) {
                  <cc-badge tone="info">{{ r }}</cc-badge>
                }
              </dd>
            </div>
          </dl>
        </div>

        <div class="cc-card cc-stack">
          <h2 class="cc-title">Permisos efectivos</h2>
          @if (groups().length === 0) {
            <p class="cc-muted">La sesión no tiene permisos asignados.</p>
          } @else {
            <ul class="groups">
              @for (g of groups(); track g.module) {
                <li>
                  <h3 class="module">{{ g.label }}</h3>
                  <ul class="cc-cluster perms">
                    @for (p of g.actions; track p) {
                      <li><cc-badge>{{ p }}</cc-badge></li>
                    }
                  </ul>
                </li>
              }
            </ul>
          }
        </div>
      }

      <p class="cc-alert cc-alert--warning" role="note" data-testid="admin-scope">
        La gestión de usuarios, roles y auditoría aún no está disponible: el contrato de la API todavía no define esos endpoints.
      </p>
    </section>
  `,
})
export class AdminHome {
  private readonly session = inject(SessionStore);

  protected readonly user = this.session.user;

  protected readonly groups = computed(() => {
    const byModule = new Map<string, string[]>();
    for (const p of this.user()?.permissions ?? []) {
      const [module, action = ''] = p.split(':');
      byModule.set(module, [...(byModule.get(module) ?? []), action || p].sort());
    }
    return [...byModule.entries()]
      .map(([module, actions]) => ({ module, label: MODULES[module] ?? module, actions }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es'));
  });
}
