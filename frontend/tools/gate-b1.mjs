#!/usr/bin/env node
// Compuerta B-1 (seguridad de UI): incluye la regresión de B-0 con los 4 remotes y valida
// login/401/403 contra la API REAL a traves del proxy del dev server (4200 -> 8080).
// Requisito: backend arriba en :8080 con los seeds (usuarios ficticios admin / enfermera1).
// Uso: node tools/gate-b1.mjs
import { checkFn, finish } from './gate-common.mjs';
import { contractCheck, federationArtifactsCheck, runtimeChecks, SHELL_PORT, staticChecks, withServers } from './gate-steps.mjs';

const remotes = ['clinical', 'care', 'shifts', 'admin'];
const API = `http://localhost:${SHELL_PORT}/api`;

async function login(username, password) {
  return fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
}

async function apiChecks() {
  await checkFn('G-api-proxy', 'el proxy /api del shell llega al backend real (actuator UP)', async () => {
    const res = await fetch(`${API}/actuator/health`).catch(() => null);
    if (!res) return 'backend no disponible en :8080 (levantar db + backend antes de la compuerta)';
    const body = JSON.parse(await res.text());
    return body.status === 'UP' || `health = ${body.status}`;
  });

  let adminToken = '';
  await checkFn('G-api-login-admin', 'login real admin: 200, token, rol ADMIN y permisos', async () => {
    const res = await login('admin', 'admin123');
    if (res.status !== 200) return `esperado 200, recibido ${res.status}`;
    const body = await res.json();
    adminToken = body.token;
    if (!body.token || !body.expiresAt) return 'respuesta sin token/expiresAt';
    if (!body.user?.roles?.includes('ADMIN')) return 'admin sin rol ADMIN';
    return body.user.permissions?.length > 0 || 'admin sin permisos';
  });

  await checkFn('G-api-login-malo', 'credenciales incorrectas: 401', async () => {
    const res = await login('admin', 'clave-incorrecta');
    return res.status === 401 || `esperado 401, recibido ${res.status}`;
  });

  await checkFn('G-api-me', '/auth/me con token valido devuelve la sesion', async () => {
    const res = await fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${adminToken}` } });
    if (res.status !== 200) return `esperado 200, recibido ${res.status}`;
    return (await res.json()).username === 'admin' || 'me no corresponde al usuario';
  });

  await checkFn('G-api-401', 'token invalido o ausente: 401', async () => {
    const bad = await fetch(`${API}/auth/me`, { headers: { Authorization: 'Bearer token-basura' } });
    const none = await fetch(`${API}/patients`);
    return (bad.status === 401 && none.status === 401) || `token basura=${bad.status}, sin token=${none.status}`;
  });

  await checkFn('G-api-403', 'enfermera1 sin patients:read: 403 problem+json sin datos clinicos', async () => {
    const res = await login('enfermera1', 'enfermera123');
    if (res.status !== 200) return `login enfermera1: ${res.status}`;
    const { token, user } = await res.json();
    if (user.permissions.includes('patients:read')) return 'enfermera1 ya tiene patients:read: el escenario 403 cambio';
    const denied = await fetch(`${API}/patients`, { headers: { Authorization: `Bearer ${token}` } });
    if (denied.status !== 403) return `esperado 403, recibido ${denied.status}`;
    return (denied.headers.get('content-type') ?? '').includes('problem+json') || 'el 403 no es application/problem+json';
  });
}

staticChecks(remotes);
await contractCheck();
await federationArtifactsCheck(remotes);
await withServers(remotes, async () => {
  await runtimeChecks(remotes);
  await apiChecks();
});

process.exit(finish('B-1'));
