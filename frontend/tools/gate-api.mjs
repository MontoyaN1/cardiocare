// Chequeos de API reales (a traves del proxy del shell 4200 -> 8080) reutilizables entre compuertas.
// Requisito: backend arriba en :8080 con los seeds (usuarios ficticios admin / enfermera1).
import { checkFn } from './gate-common.mjs';
import { SHELL_PORT } from './gate-steps.mjs';

export const API = `http://localhost:${SHELL_PORT}/api`;

export async function login(username, password) {
  return fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
}

/** Seguridad de sesion (B-1). Devuelve el token de admin para chequeos posteriores. */
export async function authApiChecks() {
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

  return adminToken;
}

/** Contrato real del dominio clinico (B-2): paginacion, busqueda, filtro y duplicado. Solo lecturas + 1 intento rechazado. */
export async function clinicalApiChecks(token) {
  const get = (path) => fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } });

  await checkFn('G-clin-lista', 'GET /patients devuelve pagina con content/page/size/totalElements (>=3 seeds)', async () => {
    const res = await get('/patients?page=0&size=20');
    if (res.status !== 200) return `esperado 200, recibido ${res.status}`;
    const b = await res.json();
    if (!Array.isArray(b.content) || ['page', 'size', 'totalElements'].some((k) => typeof b[k] !== 'number')) return 'forma de pagina distinta al contrato';
    return b.totalElements >= 3 || `solo ${b.totalElements} pacientes (seed incompleto)`;
  });

  await checkFn('G-clin-paginacion', 'size=2 pagina: 2 elementos en pagina 0 y el resto en pagina 1', async () => {
    const p0 = await (await get('/patients?page=0&size=2')).json();
    const p1 = await (await get('/patients?page=1&size=2')).json();
    if (p0.content.length !== 2) return `pagina 0 con ${p0.content.length} elementos`;
    if (p1.content.length !== p0.totalElements - 2) return `pagina 1 con ${p1.content.length}, esperado ${p0.totalElements - 2}`;
    const ids = new Set([...p0.content, ...p1.content].map((p) => p.id));
    return ids.size === p0.totalElements || 'pacientes repetidos o faltantes entre paginas';
  });

  await checkFn('G-clin-busqueda', 'q=Pedro devuelve solo coincidencias; q sin coincidencias devuelve 0', async () => {
    const hit = await (await get('/patients?q=Pedro')).json();
    if (hit.totalElements < 1 || !hit.content.every((p) => /pedro/i.test(`${p.firstName} ${p.lastName}`))) return 'q=Pedro no filtra correctamente';
    const none = await (await get('/patients?q=zzzzzz-no-existe')).json();
    return none.totalElements === 0 || `q inexistente devolvio ${none.totalElements}`;
  });

  await checkFn('G-clin-detalle', 'GET /patients/{id} existente 200 y /patients/999999 404 problem+json', async () => {
    const list = await (await get('/patients?size=1')).json();
    const ok = await get(`/patients/${list.content[0].id}`);
    if (ok.status !== 200) return `detalle existente: ${ok.status}`;
    const missing = await get('/patients/999999');
    if (missing.status !== 404) return `inexistente: esperado 404, recibido ${missing.status}`;
    return (missing.headers.get('content-type') ?? '').includes('problem+json') || '404 sin problem+json';
  });

  await checkFn('G-clin-episodios', 'GET /care-episodes?patientId filtra solo ese paciente', async () => {
    const all = await (await get('/care-episodes?size=100')).json();
    const target = all.content[0]?.patientId;
    if (!target) return 'sin episodios sembrados';
    const filtered = await (await get(`/care-episodes?patientId=${target}&size=100`)).json();
    const expected = all.content.filter((e) => e.patientId === target).length;
    if (!filtered.content.every((e) => e.patientId === target)) return 'el filtro devolvio episodios de otro paciente';
    return filtered.content.length === expected || `esperados ${expected}, recibidos ${filtered.content.length}`;
  });

  await checkFn('G-clin-duplicado', 'crear paciente con documento ya existente: 409 problem+json (sin escribir datos)', async () => {
    const existing = (await (await get('/patients?size=1')).json()).content[0];
    const res = await fetch(`${API}/patients`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        documentType: existing.documentType,
        documentNumber: existing.documentNumber,
        firstName: 'Duplicado',
        lastName: 'Rechazado',
      }),
    });
    if (res.status !== 409) return `esperado 409, recibido ${res.status}`;
    return (res.headers.get('content-type') ?? '').includes('problem+json') || '409 sin problem+json';
  });

  await checkFn('G-clin-validacion', 'crear paciente sin campos obligatorios: 400', async () => {
    const res = await fetch(`${API}/patients`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({}),
    });
    return res.status === 400 || `esperado 400, recibido ${res.status}`;
  });
}
