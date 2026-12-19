import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { form, FormField, required, submit } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService, Icon, safeReturnUrl } from '@cardiocare/shared';

/** Mensajes fijos: nunca se muestra el cuerpo del error del servidor. */
function loginErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 401) return 'Usuario o contraseña incorrectos.';
    if (error.status === 0) return 'No se pudo contactar el servidor. Verifica que el backend esté en ejecución.';
  }
  return 'No se pudo iniciar sesión. Inténtalo de nuevo.';
}

@Component({
  selector: 'cc-login',
  imports: [FormField, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './login.css',
  template: `
    <div class="login">
      <section class="cc-auth" aria-label="Acceso">
        <aside class="cc-auth__hero" aria-hidden="true">
          <div class="cc-auth__hero-inner">
            <img class="cc-auth__logo" src="/imagenes/logos/logo.png" alt="" />
            <p class="cc-auth__kicker">Postoperatorio cardiovascular</p>
            <p class="cc-auth__headline">Cuidado claro, turno a turno</p>
            <p class="cc-auth__blurb">Prototipo educativo · datos 100% ficticios</p>
          </div>
        </aside>

        <div class="cc-auth__form">
          <header class="login__head cc-stack cc-stack--center">
            <h1 class="cc-title">Iniciar sesión</h1>
            <p class="cc-muted">Cuenta de demostración</p>
          </header>

          <form class="cc-stack" novalidate (submit)="onSubmit($event)">
            <div class="cc-field">
              <label class="cc-label" for="login-username">Usuario</label>
              <input
                id="login-username"
                class="cc-input"
                autocomplete="username"
                [formField]="credentials.username"
                [attr.aria-invalid]="credentials.username().touched() && credentials.username().invalid()"
              />
              @if (credentials.username().touched() && credentials.username().invalid()) {
                <p class="cc-error" role="alert">Ingresa tu usuario.</p>
              }
            </div>

            <div class="cc-field">
              <label class="cc-label" for="login-password">Contraseña</label>
              <input
                id="login-password"
                class="cc-input"
                type="password"
                autocomplete="current-password"
                [formField]="credentials.password"
                [attr.aria-invalid]="credentials.password().touched() && credentials.password().invalid()"
              />
              @if (credentials.password().touched() && credentials.password().invalid()) {
                <p class="cc-error" role="alert">Ingresa tu contraseña.</p>
              }
            </div>

            @if (errorMessage()) {
              <p class="cc-alert cc-alert--error" role="alert" data-testid="login-error">{{ errorMessage() }}</p>
            }

            <button class="cc-btn cc-btn--primary cc-hit--block" type="submit" [disabled]="submitting()">
              <cc-icon name="lock" />
              {{ submitting() ? 'Ingresando…' : 'Ingresar' }}
            </button>
          </form>
        </div>
      </section>
    </div>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly model = signal({ username: '', password: '' });
  protected readonly credentials = form(this.model, (path) => {
    required(path.username);
    required(path.password);
  });
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal('');

  protected onSubmit(event: Event): void {
    event.preventDefault();
    void submit(this.credentials, async () => {
      this.errorMessage.set('');
      this.submitting.set(true);
      try {
        await new Promise<void>((resolve, reject) =>
          this.auth.login(this.model()).subscribe({ next: () => resolve(), error: reject }),
        );
        const target = safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
        await this.router.navigateByUrl(target);
      } catch (error) {
        this.errorMessage.set(loginErrorMessage(error));
        // Vacía la contraseña y limpia su estado "tocado" para no mostrar "requerido" junto al error real.
        this.credentials.password().reset('');
      } finally {
        this.submitting.set(false);
      }
    });
  }
}
