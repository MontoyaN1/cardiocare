import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Badge, NoticeService, SessionStore } from '@cardiocare/shared';

import { AdminApi, RolDetalle, UsuarioDetalle } from './data/admin.api';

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
  users: 'Usuarios',
};

/**
 * Administración: sesión, lista de usuarios ficticios y alta mínima (contrato /users /roles).
 */
@Component({
  selector: 'cc-admin-home',
  imports: [Badge, FormsModule],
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

      @if (canManage()) {
        <div class="cc-card cc-stack" data-testid="admin-users">
          <h2 class="cc-title">Usuarios</h2>
          @if (loadError()) {
            <p class="cc-alert cc-alert--danger" role="alert">{{ loadError() }}</p>
          } @else if (users().length === 0) {
            <p class="cc-muted">Cargando…</p>
          } @else {
            <ul class="user-list" data-testid="admin-user-list">
              @for (row of users(); track row.id) {
                <li>
                  <strong>{{ row.fullName }}</strong>
                  <span class="cc-muted"> ({{ row.username }})</span>
                  <span class="cc-cluster">
                    @for (r of row.roles; track r) {
                      <cc-badge>{{ r }}</cc-badge>
                    }
                  </span>
                </li>
              }
            </ul>
          }

          <h3 class="cc-title">Registrar usuario ficticio</h3>
          <form class="cc-stack form" (ngSubmit)="create()" data-testid="admin-user-form">
            <label class="cc-field">
              <span>Usuario</span>
              <input name="username" [(ngModel)]="draft.username" required minlength="3" autocomplete="off" />
            </label>
            <label class="cc-field">
              <span>Nombre completo</span>
              <input name="fullName" [(ngModel)]="draft.fullName" required autocomplete="off" />
            </label>
            <label class="cc-field">
              <span>Contraseña</span>
              <input name="password" type="password" [(ngModel)]="draft.password" required minlength="6" autocomplete="new-password" />
            </label>
            <label class="cc-field">
              <span>Rol</span>
              <select name="role" [(ngModel)]="draft.role" required>
                @for (r of roles(); track r.name) {
                  <option [value]="r.name">{{ r.name }}</option>
                }
              </select>
            </label>
            <button type="submit" class="cc-btn" [disabled]="saving()">Crear</button>
          </form>
        </div>
      } @else {
        <p class="cc-alert cc-alert--warning" role="note" data-testid="admin-scope">
          Se requiere permiso users:read para gestionar usuarios.
        </p>
      }
    </section>
  `,
})
export class AdminHome implements OnInit {
  private readonly session = inject(SessionStore);
  private readonly api = inject(AdminApi);
  private readonly notice = inject(NoticeService);

  protected readonly user = this.session.user;
  protected readonly users = signal<UsuarioDetalle[]>([]);
  protected readonly roles = signal<RolDetalle[]>([]);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected draft = { username: '', fullName: '', password: '', role: 'ENFERMERO' };

  protected readonly canManage = computed(() => this.session.can({ permissions: ['users:read'] }));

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

  ngOnInit(): void {
    if (!this.canManage()) return;
    this.api.listUsers().subscribe({
      next: (rows) => this.users.set(rows),
      error: () => this.loadError.set('No se pudo cargar la lista de usuarios.'),
    });
    this.api.listRoles().subscribe({
      next: (rows) => {
        this.roles.set(rows);
        if (rows.length && !rows.some((r) => r.name === this.draft.role)) {
          this.draft.role = rows[0].name;
        }
      },
    });
  }

  protected create(): void {
    if (this.saving() || !this.session.can({ permissions: ['users:write'] })) return;
    this.saving.set(true);
    this.api
      .createUser({
        username: this.draft.username.trim(),
        fullName: this.draft.fullName.trim(),
        password: this.draft.password,
        roles: [this.draft.role],
      })
      .subscribe({
        next: (created) => {
          this.users.update((all) => [...all, created].sort((a, b) => a.username.localeCompare(b.username)));
          this.draft = { username: '', fullName: '', password: '', role: this.draft.role };
          this.saving.set(false);
          this.notice.show('Usuario ficticio registrado.', 'info');
        },
        error: (err) => {
          this.saving.set(false);
          const detail = err?.error?.detail ?? 'No se pudo crear el usuario.';
          this.notice.show(String(detail), 'error');
        },
      });
  }
}
