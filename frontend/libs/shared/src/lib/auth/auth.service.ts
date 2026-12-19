import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { map, Observable, tap } from 'rxjs';
import type { LoginRequest, TokenResponse, UserSession } from '../api';
import { API_BASE_URL } from '../config/app-info';
import { SessionStore } from './session.store';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly store = inject(SessionStore);
  private readonly router = inject(Router);

  login(credentials: LoginRequest): Observable<UserSession> {
    return this.http.post<TokenResponse>(`${API_BASE_URL}/auth/login`, credentials).pipe(
      tap((response) => this.store.set(response)),
      map((response) => response.user),
    );
  }

  /** Revalida la sesión con el backend (fuente de verdad de roles/permisos). */
  refresh(): Observable<UserSession> {
    return this.http
      .get<UserSession>(`${API_BASE_URL}/auth/me`)
      .pipe(tap((user) => this.store.updateUser(user)));
  }

  logout(): void {
    this.store.clear();
    void this.router.navigate(['/login']);
  }
}
