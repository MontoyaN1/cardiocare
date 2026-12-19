import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icon } from '@cardiocare/shared';
import { DOCS_NAV, MODULE_GUIDES, ROLE_GUIDES, ROLE_MATRIX } from './docs-content';

/** Libro de ayuda: índice a un lado y el capítulo activo al otro. */
@Component({
  selector: 'cc-docs',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './docs.css',
  template: `
    <div class="book">
      <aside class="sidebar">
        <a class="back cc-hit" routerLink="/" data-testid="docs-home">
          <cc-icon name="home" />
          Inicio
        </a>
        <p class="sidebar__kicker">Documentación</p>
        <nav aria-label="Secciones de documentación">
          @for (group of groups(); track group.name) {
            <p class="sidebar__group">{{ group.name }}</p>
            <ul class="sidebar__list">
              @for (item of group.items; track item.id) {
                <li>
                  <button
                    type="button"
                    class="sidebar__link"
                    [class.is-active]="section() === item.id"
                    [attr.aria-current]="section() === item.id ? 'page' : null"
                    (click)="open(item.id)"
                  >
                    {{ item.label }}
                  </button>
                </li>
              }
            </ul>
          }
        </nav>
      </aside>

      <article class="reader cc-stack">
        @switch (section()) {
          @case ('inicio') {
            <h1 class="cc-display">Cómo leer este libro</h1>
            <p class="cc-prose">
              Este libro explica CardioCare con el mismo criterio que usaría al entregar un turno: primero
              qué es cada cosa, después quién puede tocarla.
            </p>
            <p class="cc-prose">
              A la izquierda están las secciones. Al elegir una, aquí aparece solo ese tema. Empiece por
              <button type="button" class="inline-link" (click)="open('roles')">Qué es un rol</button>
              si va a crear una cuenta, por
              <button type="button" class="inline-link" (click)="open('comparar')">Comparar roles</button>
              si necesita diferencias de un vistazo, o por
              <button type="button" class="inline-link" (click)="open('clinico')">Clínico</button>
              /
              <button type="button" class="inline-link" (click)="open('cuidado')">Cuidado</button>
              /
              <button type="button" class="inline-link" (click)="open('turnos')">Turnos</button>
              si quiere el paso a paso de un módulo.
            </p>
            <aside class="note">
              <p class="note__title">Una regla que no cambia</p>
              <p class="cc-prose">
                El frontend solo oculta botones. Quien autoriza de verdad es el backend. Si un rol no tiene
                permiso, la acción no se completa aunque alguien conozca la dirección de la pantalla.
              </p>
            </aside>
          }
          @case ('roles') {
            <h1 class="cc-display">Qué es un rol</h1>
            <p class="cc-prose">
              Un rol es el puesto de trabajo de una cuenta. No describe a la persona: describe qué puertas
              puede abrir dentro del prototipo.
            </p>
            <aside class="note">
              <p class="note__title">Analogía</p>
              <p class="cc-prose">
                Imagine un llavero. Cada llave abre una sala: vitales, turnos, usuarios, alta. El rol es el
                juego de llaves que se entrega al crear el usuario. Dar el rol equivocado es como darle a
                alguien la llave de administración cuando solo debía entrar a la sala de cuidado.
              </p>
            </aside>
            <h2 class="cc-title">Cómo se usa al crear un usuario</h2>
            <ol class="steps">
              <li>Elija el trabajo que esa cuenta va a ensayar, no el nombre de la persona.</li>
              <li>Asigne un solo rol. Ese rol define lo que verá al iniciar sesión.</li>
              <li>Si duda entre dos roles, abra <button type="button" class="inline-link" (click)="open('comparar')">Comparar roles</button> y lea después la ficha de cada uno.</li>
            </ol>
            <h2 class="cc-title">Los cuatro roles de hoy</h2>
            <ul class="role-index">
              @for (role of roles; track role.id) {
                <li>
                  <button type="button" class="inline-link" (click)="open(role.id)">{{ role.name }}</button>
                  <span class="cc-muted"> · {{ role.code }}</span>
                  <p class="cc-prose">{{ role.summary }}</p>
                </li>
              }
            </ul>
          }
          @case ('comparar') {
            <h1 class="cc-display">Comparar roles</h1>
            <p class="cc-prose">
              La tabla responde una sola pregunta: ¿este rol puede hacer esta acción? El detalle y el
              porqué están en la ficha de cada rol.
            </p>
            <div class="cc-table-wrap">
              <table class="cc-table" data-testid="docs-role-matrix">
                <caption class="cc-visually-hidden">Comparación de acciones por rol</caption>
                <thead>
                  <tr>
                    <th scope="col">Acción</th>
                    <th scope="col">ADMIN</th>
                    <th scope="col">JEFE_ENFERMERIA</th>
                    <th scope="col">ENFERMERO</th>
                    <th scope="col">MEDICO</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of matrix; track row.action) {
                    <tr>
                      <td data-label="Acción">{{ row.action }}</td>
                      <td data-label="ADMIN">{{ row.ADMIN ? 'Sí' : 'No' }}</td>
                      <td data-label="JEFE_ENFERMERIA">{{ row.JEFE_ENFERMERIA ? 'Sí' : 'No' }}</td>
                      <td data-label="ENFERMERO">{{ row.ENFERMERO ? 'Sí' : 'No' }}</td>
                      <td data-label="MEDICO">{{ row.MEDICO ? 'Sí' : 'No' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <aside class="note">
              <p class="note__title">Cómo leer un No</p>
              <p class="cc-prose">
                Un No no significa que la función no exista. Significa que ese puesto no la tiene. El alta,
                por ejemplo, existe, pero solo ADMIN y MEDICO pueden autorizarla.
              </p>
            </aside>
          }
          @default {
            @if (activeRole(); as role) {
              <p class="role-code">{{ role.code }}</p>
              <h1 class="cc-display">{{ role.name }}</h1>
              <p class="cc-prose">{{ role.summary }}</p>
              <aside class="note">
                <p class="note__title">Analogía</p>
                <p class="cc-prose">{{ role.analogy }}</p>
              </aside>
              <h2 class="cc-title">Un día con este rol</h2>
              <ol class="steps">
                @for (step of role.day; track step) {
                  <li>{{ step }}</li>
                }
              </ol>
              <h2 class="cc-title">Puede</h2>
              <ul class="points">
                @for (item of role.can; track item) {
                  <li>{{ item }}</li>
                }
              </ul>
              <h2 class="cc-title">No puede</h2>
              <ul class="points">
                @for (item of role.cannot; track item) {
                  <li>{{ item }}</li>
                }
              </ul>
            } @else if (activeModule(); as mod) {
              <h1 class="cc-display">{{ mod.title }}</h1>
              <p class="cc-prose">{{ mod.summary }}</p>
              <h2 class="cc-title">Paso a paso</h2>
              <ol class="steps">
                @for (step of mod.steps; track step) {
                  <li>{{ step }}</li>
                }
              </ol>
              <h2 class="cc-title">Para no confundirse</h2>
              <ul class="points">
                @for (tip of mod.tips; track tip) {
                  <li>{{ tip }}</li>
                }
              </ul>
              <h2 class="cc-title">Relacionado</h2>
              <ul class="role-index">
                @for (link of mod.related; track link.id) {
                  <li>
                    <button type="button" class="inline-link" (click)="open(link.id)">{{ link.label }}</button>
                  </li>
                }
              </ul>
            }
          }
        }
      </article>
    </div>
  `,
})
export class Docs implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly roles = ROLE_GUIDES;
  protected readonly matrix = ROLE_MATRIX;
  protected readonly section = signal('inicio');
  protected readonly groups = computed(() => {
    const names = [...new Set(DOCS_NAV.map((item) => item.group))];
    return names.map((name) => ({ name, items: DOCS_NAV.filter((item) => item.group === name) }));
  });
  protected readonly activeRole = computed(() => ROLE_GUIDES.find((role) => role.id === this.section()) ?? null);
  protected readonly activeModule = computed(() => MODULE_GUIDES.find((mod) => mod.id === this.section()) ?? null);

  ngOnInit(): void {
    this.applyFragment(this.route.snapshot.fragment);
    this.route.fragment.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((fragment) => this.applyFragment(fragment));
  }

  protected open(id: string): void {
    this.section.set(id);
    void this.router.navigate([], { fragment: id, replaceUrl: true });
  }

  private applyFragment(fragment: string | null): void {
    if (!fragment) return;
    if (DOCS_NAV.some((item) => item.id === fragment)) this.section.set(fragment);
  }
}
