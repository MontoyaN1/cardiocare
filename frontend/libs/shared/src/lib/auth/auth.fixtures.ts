import type { TokenResponse, UserSession } from '../api';

/** Datos 100% ficticios, solo para pruebas. */
export function fakeUser(overrides: Partial<UserSession> = {}): UserSession {
  return {
    id: 1,
    username: 'usuario.demo',
    fullName: 'Usuario Demo',
    roles: ['ENFERMERO'],
    permissions: ['patients:read', 'episodes:read', 'tasks:read'],
    ...overrides,
  };
}

export function fakeToken(overrides: Partial<TokenResponse> = {}): TokenResponse {
  return {
    token: 'token-demo',
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    user: fakeUser(),
    ...overrides,
  };
}
