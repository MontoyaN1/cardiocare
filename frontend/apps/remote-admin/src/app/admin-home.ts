import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Badge, type BadgeTone, Icon, NoticeService, SessionStore } from '@cardiocare/shared';

import { AdminApi, RolDetalle, UsuarioDetalle } from './data/admin.api';

type EditorMode = 'create' | 'edit';

const ROLE_TONES: Record<string, BadgeTone> = {
  ADMIN: 'admin',
  JEFE_ENFERMERIA: 'jefe',
  ENFERMERO: 'enfermero',
  MEDICO: 'medico',
};

/**
 * Administración: tabla de usuarios ficticios y alta/edición en modal.
 */
@Component({
  selector: 'cc-admin-home',
  imports: [Badge, FormsModule, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './admin-home.css',
  host: { '(document:keydown.escape)': 'closeOverlays()' },
  template: `
    <section class="cc-stack">
      @if (canManage()) {
        <div class="cc-card cc-stack" data-testid="admin-users">
          <div class="cc-toolbar">
            <h2 class="cc-title">Usuarios</h2>
            @if (canWrite()) {
              <button type="button" class="cc-btn cc-btn--primary cc-hit" data-testid="admin-user-add" (click)="openCreate()">
                <cc-icon name="plus" />
                Agregar usuario
              </button>
            }
          </div>
          <a class="cc-help-link" href="/documentacion#administracion">¿Cómo funciona Administración?</a>

          @if (loadError()) {
            <p class="cc-alert cc-alert--danger" role="alert">{{ loadError() }}</p>
          } @else if (loading()) {
            <p class="cc-muted">Cargando…</p>
          } @else if (users().length === 0) {
            <p class="cc-muted">Aún no hay usuarios registrados.</p>
          } @else {
            <div class="cc-table-wrap">
              <table class="cc-table" data-testid="admin-user-list">
                <caption class="cc-visually-hidden">Lista de usuarios</caption>
                <thead>
                  <tr>
                    <th scope="col">Usuario</th>
                    <th scope="col">Nombre</th>
                    <th scope="col">Roles</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of users(); track row.id) {
                    <tr [class.is-current]="isCurrent(row)">
                      <td data-label="Usuario">
                        <span class="user-cell">
                          {{ row.username }}
                          @if (isCurrent(row)) {
                            <cc-badge tone="info">Sesión actual</cc-badge>
                          }
                        </span>
                      </td>
                      <td data-label="Nombre">{{ row.fullName }}</td>
                      <td data-label="Roles">
                        <span class="cc-cluster">
                          @for (r of row.roles; track r) {
                            <cc-badge class="chip" [tone]="roleTone(r)">{{ r }}</cc-badge>
                          }
                        </span>
                      </td>
                      <td data-label="Estado">
                        <cc-badge class="chip" [tone]="row.enabled ? 'success' : 'warning'">
                          {{ row.enabled ? 'Activo' : 'Inactivo' }}
                        </cc-badge>
                      </td>
                      <td data-label="Acciones">
                        <span class="cc-cluster actions">
                          <button
                            type="button"
                            class="cc-btn cc-btn--secondary cc-hit"
                            [attr.aria-label]="'Ver ' + row.username"
                            (click)="openView(row)"
                          >
                            <cc-icon name="eye" />
                            Ver
                          </button>
                          @if (canWrite()) {
                            <button
                              type="button"
                              class="cc-btn cc-btn--ghost cc-hit"
                              [attr.aria-label]="'Editar ' + row.username"
                              (click)="openEdit(row)"
                            >
                              <cc-icon name="edit" />
                              Editar
                            </button>
                            <button
                              type="button"
                              class="cc-btn cc-btn--danger cc-hit"
                              [attr.aria-label]="'Eliminar ' + row.username"
                              [disabled]="isCurrent(row) || !row.enabled"
                              (click)="openDelete(row)"
                            >
                              <cc-icon name="trash" />
                              Eliminar
                            </button>
                          }
                        </span>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      } @else {
        <p class="cc-alert cc-alert--warning cc-align-center" role="note" data-testid="admin-scope">
          Falta permiso users:read.
        </p>
      }
    </section>

    @if (editor(); as mode) {
      <div class="modal-backdrop" (click)="closeEditor()">
        <div
          class="modal cc-card cc-stack"
          role="dialog"
          aria-modal="true"
          [attr.aria-labelledby]="'admin-user-form-title'"
          data-testid="admin-user-form"
          (click)="$event.stopPropagation()"
        >
          <div class="cc-toolbar">
            <h2 class="cc-title" id="admin-user-form-title">
              {{ mode === 'create' ? 'Agregar usuario' : 'Editar usuario' }}
            </h2>
            <button type="button" class="cc-btn cc-btn--ghost cc-btn--icon cc-hit" (click)="closeEditor()" aria-label="Cerrar">
              <cc-icon name="x" />
            </button>
          </div>
          <form class="cc-stack form" (ngSubmit)="save()">
            @if (mode === 'create') {
              <label class="cc-field">
                <span class="cc-label">Usuario</span>
                <input class="cc-input" name="username" [(ngModel)]="draft.username" required minlength="3" autocomplete="off" />
              </label>
            } @else {
              <p class="cc-muted">Usuario: {{ draft.username }}</p>
            }
            <label class="cc-field">
              <span class="cc-label">Nombre completo</span>
              <input class="cc-input" name="fullName" [(ngModel)]="draft.fullName" required autocomplete="off" />
            </label>
            <label class="cc-field">
              <span class="cc-label">{{ mode === 'create' ? 'Contraseña' : 'Contraseña (opcional)' }}</span>
              <input
                class="cc-input"
                name="password"
                type="password"
                [(ngModel)]="draft.password"
                [required]="mode === 'create'"
                [minlength]="mode === 'create' || draft.password ? 6 : null"
                autocomplete="new-password"
              />
            </label>
            <label class="cc-field">
              <span class="cc-label">Rol</span>
              <select class="cc-input" name="role" [(ngModel)]="draft.role" required>
                @for (r of roles(); track r.name) {
                  <option [value]="r.name">{{ r.name }}</option>
                }
              </select>
              <a class="cc-help-link" href="/documentacion#roles" data-testid="admin-role-help">
                ¿Qué puede hacer cada rol?
              </a>
            </label>
            @if (mode === 'edit') {
              <label class="cc-check">
                <input type="checkbox" name="enabled" [(ngModel)]="draft.enabled" />
                Usuario activo
              </label>
            }
            <button type="submit" class="cc-btn cc-btn--primary" [disabled]="saving()">
              <cc-icon [name]="mode === 'create' ? 'plus' : 'check'" />
              {{ mode === 'create' ? 'Crear' : 'Guardar' }}
            </button>
          </form>
        </div>
      </div>
    }

    @if (viewing(); as row) {
      <div class="modal-backdrop" (click)="closeView()">
        <div
          class="modal cc-card cc-stack"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-user-view-title"
          data-testid="admin-user-view"
          (click)="$event.stopPropagation()"
        >
          <div class="cc-toolbar">
            <h2 class="cc-title" id="admin-user-view-title">{{ row.fullName }}</h2>
            <button type="button" class="cc-btn cc-btn--ghost cc-btn--icon cc-hit" (click)="closeView()" aria-label="Cerrar">
              <cc-icon name="x" />
            </button>
          </div>
          <dl class="facts">
            <div>
              <dt class="cc-muted">Identificador</dt>
              <dd>{{ row.id }}</dd>
            </div>
            <div>
              <dt class="cc-muted">Usuario</dt>
              <dd>{{ row.username }}</dd>
            </div>
            <div>
              <dt class="cc-muted">Nombre completo</dt>
              <dd>{{ row.fullName }}</dd>
            </div>
            <div>
              <dt class="cc-muted">Estado</dt>
              <dd>{{ row.enabled ? 'Activo' : 'Inactivo' }}</dd>
            </div>
            <div>
              <dt class="cc-muted">Roles</dt>
              <dd class="cc-cluster">
                @for (r of row.roles; track r) {
                  <cc-badge class="chip" [tone]="roleTone(r)">{{ r }}</cc-badge>
                }
              </dd>
            </div>
            @if (isCurrent(row)) {
              <div>
                <dt class="cc-muted">Sesión</dt>
                <dd>Conectado ahora</dd>
              </div>
            }
          </dl>
        </div>
      </div>
    }

    @if (deleting(); as row) {
      <div class="modal-backdrop" (click)="closeDelete()">
        <div
          class="modal cc-card cc-stack"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-user-delete-title"
          data-testid="admin-user-delete"
          (click)="$event.stopPropagation()"
        >
          <h2 class="cc-title" id="admin-user-delete-title">Eliminar usuario</h2>
          <p class="cc-prose">
            {{ row.fullName }} ({{ row.username }}) quedará inactivo para conservar la trazabilidad.
          </p>
          <div class="cc-cluster">
            <button type="button" class="cc-btn cc-btn--ghost cc-hit" (click)="closeDelete()">Cancelar</button>
            <button type="button" class="cc-btn cc-btn--danger cc-hit" [disabled]="saving()" (click)="confirmDelete()">
              <cc-icon name="trash" />
              Eliminar
            </button>
          </div>
        </div>
      </div>
    }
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
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly editor = signal<EditorMode | null>(null);
  protected readonly viewing = signal<UsuarioDetalle | null>(null);
  protected readonly deleting = signal<UsuarioDetalle | null>(null);
  protected draft = { id: 0, username: '', fullName: '', password: '', role: 'ENFERMERO', enabled: true };

  protected readonly canManage = computed(() => this.session.can({ permissions: ['users:read'] }));
  protected readonly canWrite = computed(() => this.session.can({ permissions: ['users:write'] }));

  protected roleTone(role: string): BadgeTone {
    return ROLE_TONES[role] ?? 'neutral';
  }

  ngOnInit(): void {
    if (!this.canManage()) {
      this.loading.set(false);
      return;
    }
    this.api.listUsers().subscribe({
      next: (rows) => {
        this.users.set([...rows].sort((a, b) => a.username.localeCompare(b.username)));
        this.loading.set(false);
      },
      error: () => {
        this.loadError.set('No se pudo cargar la lista de usuarios.');
        this.loading.set(false);
      },
    });
    this.api.listRoles().subscribe({
      next: (rows) => {
        this.roles.set(rows);
        if (rows.length && !rows.some((r) => r.name === this.draft.role)) {
          this.draft.role = this.preferredRole();
        }
      },
    });
  }

  private preferredRole(): string {
    const names = this.roles().map((r) => r.name);
    if (names.includes('ENFERMERO')) return 'ENFERMERO';
    return names[0] ?? 'ENFERMERO';
  }

  protected isCurrent(row: UsuarioDetalle): boolean {
    const current = this.user();
    return !!current && (current.id === row.id || current.username === row.username);
  }

  protected openCreate(): void {
    this.draft = {
      id: 0,
      username: '',
      fullName: '',
      password: '',
      role: this.preferredRole(),
      enabled: true,
    };
    this.editor.set('create');
  }

  protected openEdit(row: UsuarioDetalle): void {
    this.draft = {
      id: row.id,
      username: row.username,
      fullName: row.fullName,
      password: '',
      role: row.roles[0] ?? this.preferredRole(),
      enabled: row.enabled,
    };
    this.editor.set('edit');
  }

  protected closeEditor(): void {
    this.editor.set(null);
  }

  protected openView(row: UsuarioDetalle): void {
    this.viewing.set(row);
  }

  protected closeView(): void {
    this.viewing.set(null);
  }

  protected openDelete(row: UsuarioDetalle): void {
    if (this.isCurrent(row) || !row.enabled) return;
    this.deleting.set(row);
  }

  protected closeDelete(): void {
    this.deleting.set(null);
  }

  protected closeOverlays(): void {
    this.closeEditor();
    this.closeView();
    this.closeDelete();
  }

  protected save(): void {
    if (this.saving() || !this.canWrite()) return;
    const mode = this.editor();
    if (!mode) return;
    this.saving.set(true);
    if (mode === 'create') {
      this.api
        .createUser({
          username: this.draft.username.trim(),
          fullName: this.draft.fullName.trim(),
          password: this.draft.password,
          roles: [this.draft.role],
        })
        .subscribe({
          next: (created) => this.afterSave(created, 'Usuario ficticio registrado.'),
          error: (err) => this.failSave(err, 'No se pudo crear el usuario.'),
        });
      return;
    }
    const password = this.draft.password.trim();
    this.api
      .updateUser(this.draft.id, {
        fullName: this.draft.fullName.trim(),
        roles: [this.draft.role],
        enabled: this.draft.enabled,
        ...(password ? { password } : {}),
      })
      .subscribe({
        next: (updated) => this.afterSave(updated, 'Usuario actualizado.'),
        error: (err) => this.failSave(err, 'No se pudo actualizar el usuario.'),
      });
  }

  protected confirmDelete(): void {
    const row = this.deleting();
    if (!row || this.saving() || !this.canWrite()) return;
    this.saving.set(true);
    this.api.disableUser(row.id).subscribe({
      next: (updated) => {
        this.users.update((all) => all.map((item) => (item.id === updated.id ? updated : item)));
        this.saving.set(false);
        this.deleting.set(null);
        this.notice.show('Usuario desactivado.', 'info');
      },
      error: (err) => this.failSave(err, 'No se pudo eliminar el usuario.'),
    });
  }

  private afterSave(saved: UsuarioDetalle, message: string): void {
    this.users.update((all) => {
      const exists = all.some((item) => item.id === saved.id);
      const next = exists ? all.map((item) => (item.id === saved.id ? saved : item)) : [...all, saved];
      return next.sort((a, b) => a.username.localeCompare(b.username));
    });
    this.saving.set(false);
    this.editor.set(null);
    this.notice.show(message, 'info');
  }

  private failSave(err: { error?: { detail?: string } }, fallback: string): void {
    this.saving.set(false);
    this.notice.show(String(err?.error?.detail ?? fallback), 'error');
  }
}