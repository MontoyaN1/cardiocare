import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface UsuarioDetalle {
  id: number;
  username: string;
  fullName: string;
  enabled: boolean;
  roles: string[];
}

export interface RolDetalle {
  name: string;
  description?: string | null;
}

export interface UsuarioNuevo {
  username: string;
  password: string;
  fullName: string;
  roles: string[];
}

@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  listUsers(): Observable<UsuarioDetalle[]> {
    return this.http.get<UsuarioDetalle[]>('/api/users');
  }

  listRoles(): Observable<RolDetalle[]> {
    return this.http.get<RolDetalle[]>('/api/roles');
  }

  createUser(body: UsuarioNuevo): Observable<UsuarioDetalle> {
    return this.http.post<UsuarioDetalle>('/api/users', body);
  }
}
