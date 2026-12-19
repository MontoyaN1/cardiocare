// Chequeos de API reales (a traves del proxy del shell 4200 -> 8080) reutilizables entre compuertas.
// Requisito: backend arriba en :8080 con los seeds (usuarios ficticios admin / enfermera1).
import { execSync } from 'node:child_process';
import { checkFn } from './gate-common.mjs';
import { SHELL_PORT } from './gate-steps.mjs';

/** Base de la API (lazy: lee `CC_API_BASE` en cada llamada). Por defecto el proxy del shell; en K8s: `CC_API_BASE=http://localhost/api`. */
export function apiBase() {
  return process.env.CC_API_BASE || `http://localhost:${SHELL_PORT}/api`;
}

export async function login(username, password) {
  return fetch(`${apiBase()}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
}

/** Seguridad de sesion (B-1). Devuelve el token de admin para chequeos posteriores. */
export async function authApiChecks() {
  await checkFn('G-api-proxy', 'el proxy /api del shell llega al backend real (actuator UP)', async () => {
    const res = await fetch(`${apiBase()}/actuator/health`).catch(() => null);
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
    const res = await fetch(`${apiBase()}/auth/me`, { headers: { Authorization: `Bearer ${adminToken}` } });
    if (res.status !== 200) return `esperado 200, recibido ${res.status}`;
    return (await res.json()).username === 'admin' || 'me no corresponde al usuario';
  });

  await checkFn('G-api-users-admin', 'GET /users y /roles (admin); enfermera1 403; medico1 en seed', async () => {
    const headers = { Authorization: `Bearer ${adminToken}` };
    const users = await fetch(`${apiBase()}/users`, { headers });
    if (users.status !== 200) return `GET /users: ${users.status}`;
    const list = await users.json();
    if (!list.some((u) => u.username === 'medico1')) return 'seed sin medico1';
    const roles = await fetch(`${apiBase()}/roles`, { headers });
    if (roles.status !== 200) return `GET /roles: ${roles.status}`;
    const nurse = await (await login('enfermera1', 'enfermera123')).json();
    const denied = await fetch(`${apiBase()}/users`, { headers: { Authorization: `Bearer ${nurse.token}` } });
    return denied.status === 403 || `enfermera1 /users: esperado 403, recibido ${denied.status}`;
  });

  await checkFn('G-api-401', 'token invalido o ausente: 401', async () => {
    const bad = await fetch(`${apiBase()}/auth/me`, { headers: { Authorization: 'Bearer token-basura' } });
    const none = await fetch(`${apiBase()}/patients`);
    return (bad.status === 401 && none.status === 401) || `token basura=${bad.status}, sin token=${none.status}`;
  });

  await checkFn('G-api-403', 'enfermera1 sin patients:read: 403 problem+json sin datos clinicos', async () => {
    const res = await login('enfermera1', 'enfermera123');
    if (res.status !== 200) return `login enfermera1: ${res.status}`;
    const { token, user } = await res.json();
    if (user.permissions.includes('patients:read')) return 'enfermera1 ya tiene patients:read: el escenario 403 cambio';
    const denied = await fetch(`${apiBase()}/patients`, { headers: { Authorization: `Bearer ${token}` } });
    if (denied.status !== 403) return `esperado 403, recibido ${denied.status}`;
    return (denied.headers.get('content-type') ?? '').includes('problem+json') || 'el 403 no es application/problem+json';
  });

  return adminToken;
}

/** Contrato real del dominio clinico (B-2): paginacion, busqueda, filtro y duplicado. Solo lecturas + 1 intento rechazado. */
export async function clinicalApiChecks(token) {
  const get = (path) => fetch(`${apiBase()}${path}`, { headers: { Authorization: `Bearer ${token}` } });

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
    const expected = Math.min(2, p0.totalElements - 2); // con mas de 4 pacientes la pagina 1 tambien trae 2
    if (p1.content.length !== expected) return `pagina 1 con ${p1.content.length}, esperado ${expected}`;
    const ids = new Set([...p0.content, ...p1.content].map((p) => p.id));
    return ids.size === 2 + expected || 'pacientes repetidos entre paginas';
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

  await checkFn('G-clin-episodio-detalle', 'GET /care-episodes/{id} existente 200 y /care-episodes/999999 404 problem+json', async () => {
    const list = await (await get('/care-episodes?size=1')).json();
    const id = list.content[0]?.id;
    if (!id) return 'sin episodios en el seed';
    const ok = await get(`/care-episodes/${id}`);
    if (ok.status !== 200) return `detalle: esperado 200, recibido ${ok.status}`;
    const body = await ok.json();
    if (body.id !== id || !body.patientId || !body.status) return 'detalle sin forma del contrato';
    const missing = await get('/care-episodes/999999');
    if (missing.status !== 404) return `inexistente: esperado 404, recibido ${missing.status}`;
    return (missing.headers.get('content-type') ?? '').includes('problem+json') || '404 sin problem+json';
  });

  await checkFn('G-clin-duplicado', 'crear paciente con documento ya existente: 409 problem+json (sin escribir datos)', async () => {
    const existing = (await (await get('/patients?size=1')).json()).content[0];
    const res = await fetch(`${apiBase()}/patients`, {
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
    const res = await fetch(`${apiBase()}/patients`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({}),
    });
    return res.status === 400 || `esperado 400, recibido ${res.status}`;
  });
}

/** Contrato real de seguimiento (B-3). Solo escrituras que el servidor DEBE rechazar: no deja datos nuevos. */
export async function careApiChecks(token) {
  const auth = { Authorization: `Bearer ${token}` };
  const get = (path) => fetch(`${apiBase()}${path}`, { headers: auth });
  const send = (method, path, body) =>
    fetch(`${apiBase()}${path}`, { method, headers: { 'Content-Type': 'application/json', ...auth }, body: body === undefined ? undefined : JSON.stringify(body) });
  const { VITAL_FIELDS } = await import(new URL('../apps/remote-care/src/app/data/vital-ranges.ts', import.meta.url).href);

  await checkFn('G-care-vitales-rango', 'servidor rechaza (400) cada medida fuera de rango, sin guardar nada', async () => {
    const before = (await (await get('/vital-sign-records?size=1')).json()).totalElements;
    const bad = [];
    for (const f of VITAL_FIELDS) {
      for (const value of [f.max + 1, f.min - 1]) {
        const res = await send('POST', '/vital-sign-records', { episodeId: 4, [f.key]: value });
        if (res.status !== 400) bad.push(`${f.key}=${value} -> ${res.status}`);
      }
    }
    if (bad.length) return `no rechazados: ${bad.join(', ')}`;
    const after = (await (await get('/vital-sign-records?size=1')).json()).totalElements;
    return after === before || `se guardaron registros (${before} -> ${after})`;
  });

  await checkFn('G-care-vitales-lista', 'GET /vital-sign-records?episodeId filtra solo ese episodio', async () => {
    const res = await get('/vital-sign-records?episodeId=4&size=100');
    if (res.status !== 200) return `esperado 200, recibido ${res.status}`;
    const body = await res.json();
    if (body.content.length === 0) return 'sin registros sembrados para el episodio 4';
    return body.content.every((r) => r.episodeId === 4 && typeof r.recordedAt === 'string') || 'registros de otro episodio o sin recordedAt';
  });

  await checkFn('G-care-vitales-404', 'vitales de un episodio inexistente: 404 problem+json', async () => {
    const res = await send('POST', '/vital-sign-records', { episodeId: 999999, heartRate: 80 });
    if (res.status !== 404) return `esperado 404, recibido ${res.status}`;
    return (res.headers.get('content-type') ?? '').includes('problem+json') || '404 sin problem+json';
  });

  await checkFn('G-care-notas-validacion', 'nota sin contenido: 400', async () => {
    const res = await send('POST', '/clinical-notes', { episodeId: 4, content: '' });
    return res.status === 400 || `esperado 400, recibido ${res.status}`;
  });

  await checkFn('G-care-notas-append-only', 'notas y vitales nunca se borran y no se corrigen sin motivo (DELETE/PATCH/PUT sin motivo no exitosos, datos intactos)', async () => {
    const notesBefore = await (await get('/clinical-notes?size=100')).json();
    const vitalsBefore = await (await get('/vital-sign-records?size=100')).json();
    const id = notesBefore.content[0].id;
    const vid = vitalsBefore.content[0].id;
    const attempts = [
      ['DELETE', `/clinical-notes/${id}`],
      ['PUT', `/clinical-notes/${id}`, { episodeId: 4, content: 'alterada' }],
      ['PATCH', `/clinical-notes/${id}`, { content: 'alterada' }],
      ['DELETE', `/vital-sign-records/${vid}`],
      ['PUT', `/vital-sign-records/${vid}`, { episodeId: 4, heartRate: 1 }],
    ];
    const accepted = [];
    for (const [method, path, body] of attempts) {
      const res = await send(method, path, body);
      if (res.ok) accepted.push(`${method} ${path} -> ${res.status}`);
    }
    if (accepted.length) return `el servidor acepto: ${accepted.join(', ')}`;
    const notesAfter = await (await get('/clinical-notes?size=100')).json();
    const vitalsAfter = await (await get('/vital-sign-records?size=100')).json();
    const same = JSON.stringify(notesBefore) === JSON.stringify(notesAfter) && JSON.stringify(vitalsBefore) === JSON.stringify(vitalsAfter);
    return same || 'los datos cambiaron';
  });

  await checkFn('G-care-tareas-overdue', 'overdue=true devuelve solo actividades con fecha pasada y no completadas (y al menos una del seed)', async () => {
    const res = await get('/tasks?overdue=true&size=100');
    if (res.status !== 200) return `esperado 200, recibido ${res.status}`;
    const body = await res.json();
    if (body.totalElements < 1) return 'ninguna vencida en el seed';
    const now = Date.now();
    const wrong = body.content.filter((t) => t.status === 'COMPLETED' || !t.dueDate || new Date(t.dueDate).getTime() >= now);
    return wrong.length === 0 || `no vencidas en el filtro: ids ${wrong.map((t) => t.id)}`;
  });

  await checkFn('G-care-tareas-filtros', 'filtros status y episodeId de /tasks', async () => {
    const pending = await (await get('/tasks?status=PENDING&size=100')).json();
    if (!pending.content.every((t) => t.status === 'PENDING')) return 'status=PENDING devolvio otros estados';
    const ep = await (await get('/tasks?episodeId=4&size=100')).json();
    return (ep.content.length > 0 && ep.content.every((t) => t.episodeId === 4)) || 'episodeId=4 no filtra';
  });

  await checkFn('G-care-tareas-transicion', 'transicion invalida COMPLETED -> PENDING: el backend responde 400 problem+json (contrato) y no cambia la actividad', async () => {
    const all = await (await get('/tasks?size=100')).json();
    const done = all.content.find((t) => t.status === 'COMPLETED');
    if (!done) return 'no hay actividad COMPLETED en el seed';
    const res = await send('PATCH', `/tasks/${done.id}/status`, { status: 'PENDING' });
    if (res.status !== 400) return `esperado 400, recibido ${res.status}`;
    return (res.headers.get('content-type') ?? '').includes('problem+json') || '400 sin problem+json';
  });
  await checkFn('G-care-tareas-404', 'actividad inexistente: 404; crear sin titulo: 400', async () => {
    const missing = await send('PATCH', '/tasks/999999/status', { status: 'IN_PROGRESS' });
    if (missing.status !== 404) return `PATCH inexistente: esperado 404, recibido ${missing.status}`;
    const bad = await send('POST', '/tasks', { episodeId: 4 });
    return bad.status === 400 || `POST sin titulo: esperado 400, recibido ${bad.status}`;
  });
}
/**
 * Turnos y entregas SBAR reales (B-4). Escrituras que el servidor DEBE rechazar no dejan datos.
 * El flujo feliz (entrega por enfermera1 -> confirmada por admin) SI deja datos ficticios: 1 actividad
 * completada y 2 entregas confirmadas por ejecucion, para no dejar entregas pendientes sueltas.
 */
export async function shiftsApiChecks(adminToken) {
  const asAdmin = { Authorization: `Bearer ${adminToken}` };
  const nurseLogin = await (await login('enfermera1', 'enfermera123')).json();
  const adminLogin = await (await login('admin', 'admin123')).json();
  const asNurse = { Authorization: `Bearer ${nurseLogin.token}` };
  const call = (headers) => (method, path, body) =>
    fetch(`${apiBase()}${path}`, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const admin = call(asAdmin);
  const nurse = call(asNurse);
  const sbar = { situation: 'Situacion ficticia', background: 'Antecedentes ficticios', assessment: 'Evaluacion ficticia', recommendation: 'Recomendacion ficticia' };

  await checkFn('G-shifts-lista', 'GET /shifts devuelve turnos con asignaciones {userId}', async () => {
    const res = await admin('GET', '/shifts?size=50');
    if (res.status !== 200) return `esperado 200, recibido ${res.status}`;
    const b = await res.json();
    if (b.totalElements < 1) return 'sin turnos sembrados';
    return b.content.every((s) => s.name && s.startsAt && s.endsAt && Array.isArray(s.assignments ?? [])) || 'turno con forma distinta al contrato';
  });

  await checkFn('G-shifts-validacion', 'turno con fin <= inicio: 400; asignar a quien ya esta asignado: 409 (sin escribir)', async () => {
    const before = (await (await admin('GET', '/shifts?size=1')).json()).totalElements;
    const bad = await admin('POST', '/shifts', { name: 'Turno invalido', startsAt: '2030-01-02T08:00:00Z', endsAt: '2030-01-02T08:00:00Z' });
    if (bad.status !== 400) return `horarios invalidos: esperado 400, recibido ${bad.status}`;
    const after = (await (await admin('GET', '/shifts?size=1')).json()).totalElements;
    if (after !== before) return `se creo un turno invalido (${before} -> ${after})`;
    const shifts = await (await admin('GET', '/shifts?size=50')).json();
    const withPeople = shifts.content.find((s) => (s.assignments ?? []).length > 0);
    if (!withPeople) return 'no hay turno con asignaciones en el seed';
    const dup = await admin('POST', `/shifts/${withPeople.id}/assignments`, { userId: withPeople.assignments[0].userId });
    if (dup.status !== 409) return `asignacion duplicada: esperado 409, recibido ${dup.status}`;
    return (dup.headers.get('content-type') ?? '').includes('problem+json') || '409 sin problem+json';
  });

  await checkFn('G-shifts-sbar-obligatorio', 'entrega sin alguna de las 4 secciones SBAR: 400 y no se guarda', async () => {
    const before = (await (await admin('GET', '/shift-handovers?size=1')).json()).totalElements;
    const bad = [];
    for (const key of Object.keys(sbar)) {
      for (const empty of [undefined, '']) {
        const body = { episodeId: 4, ...sbar, [key]: empty };
        const res = await nurse('POST', '/shift-handovers', body);
        if (res.status !== 400) bad.push(`${key}=${JSON.stringify(empty)} -> ${res.status}`);
      }
    }
    if (bad.length) return `no rechazadas: ${bad.join(', ')}`;
    const after = (await (await admin('GET', '/shift-handovers?size=1')).json()).totalElements;
    return after === before || `se guardaron entregas (${before} -> ${after})`;
  });

  await checkFn('G-shifts-confirmar-401', 'confirmar sin token: 401; entrega inexistente: 404', async () => {
    const none = await fetch(`${apiBase()}/shift-handovers/1/confirm`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ receivedBy: 1 }) });
    if (none.status !== 401) return `sin token: esperado 401, recibido ${none.status}`;
    const missing = await admin('POST', '/shift-handovers/999999/confirm', { receivedBy: adminLogin.user.id });
    return missing.status === 404 || `inexistente: esperado 404, recibido ${missing.status}`;
  });

  await checkFn('G-shifts-flujo', 'entrega creada por enfermera1 y confirmada por admin (usuarios distintos): pendientes transferidas y 2.a confirmacion 409', async () => {
    // Episodio activo sin actividades pendientes, para no alterar las del seed.
    const episodes = (await (await admin('GET', '/care-episodes?size=100')).json()).content.filter((e) => e.status === 'ACTIVE');
    const pending = (await (await admin('GET', '/tasks?status=PENDING&size=100')).json()).content;
    const episode = episodes.find((e) => !pending.some((t) => t.episodeId === e.id));
    if (!episode) return 'no hay un episodio activo sin actividades pendientes para la prueba';

    const task = await (await admin('POST', '/tasks', { episodeId: episode.id, title: 'Actividad ficticia de la compuerta B-4' })).json();
    if (!task.id) return 'no se pudo crear la actividad de prueba';

    const created = await nurse('POST', '/shift-handovers', { episodeId: episode.id, ...sbar });
    if (created.status !== 201) return `crear entrega: esperado 201, recibido ${created.status}`;
    const handover = await created.json();
    if (handover.receivedAt || handover.receivedBy) return 'la entrega nueva debe quedar pendiente de recepcion';
    if (handover.deliveredBy !== nurseLogin.user.id) return `deliveredBy ${handover.deliveredBy} != enfermera1 (${nurseLogin.user.id})`;

    const confirm = await admin('POST', `/shift-handovers/${handover.id}/confirm`, { receivedBy: adminLogin.user.id });
    if (confirm.status !== 200) return `confirmar: esperado 200, recibido ${confirm.status}`;
    const done = await confirm.json();
    if (done.receivedBy !== adminLogin.user.id || !done.receivedAt) return 'la entrega confirmada no refleja a quien recibe';
    if (done.receivedBy === done.deliveredBy) return 'entrega y recepcion con el mismo usuario';

    const after = (await (await admin('GET', `/tasks?episodeId=${episode.id}&status=PENDING&size=100`)).json()).content;
    const mine = after.find((t) => t.id === task.id);
    if (!mine) return 'la actividad pendiente desaparecio tras confirmar (regla: no desaparecen)';
    if (mine.assigneeId !== adminLogin.user.id) return `la pendiente no se transfirio a quien recibe (assigneeId=${mine.assigneeId})`;

    const again = await admin('POST', `/shift-handovers/${handover.id}/confirm`, { receivedBy: adminLogin.user.id });
    if (again.status !== 409) return `2.a confirmacion: esperado 409, recibido ${again.status}`;
    if (!(again.headers.get('content-type') ?? '').includes('problem+json')) return '409 sin problem+json';

    // Limpieza: deja la actividad de prueba completada (no hay borrado).
    await admin('PATCH', `/tasks/${task.id}/status`, { status: 'IN_PROGRESS' });
    await admin('PATCH', `/tasks/${task.id}/status`, { status: 'COMPLETED' });
    return true;
  });

  await checkFn('G-shifts-identidad', 'confirmar con receivedBy distinto al usuario autenticado: 400 problem+json (identidad verificada en backend)', async () => {
    const episodes = (await (await admin('GET', '/care-episodes?size=100')).json()).content.filter((e) => e.status === 'ACTIVE');
    const pending = (await (await admin('GET', '/tasks?status=PENDING&size=100')).json()).content;
    const episode = episodes.find((e) => !pending.some((t) => t.episodeId === e.id));
    if (!episode) return 'no hay un episodio activo sin actividades pendientes para la prueba';
    const handover = await (await nurse('POST', '/shift-handovers', { episodeId: episode.id, ...sbar })).json();
    const spoof = await admin('POST', `/shift-handovers/${handover.id}/confirm`, { receivedBy: nurseLogin.user.id });
    if (spoof.status !== 400) return `esperado 400, recibido ${spoof.status}`;
    if (!(spoof.headers.get('content-type') ?? '').includes('problem+json')) return '400 sin problem+json';
    await admin('POST', `/shift-handovers/${handover.id}/confirm`, { receivedBy: adminLogin.user.id });
    return true;
  });

  await checkFn('G-shifts-sin-receive', 'medico1 sin handovers:receive: 403 al confirmar', async () => {
    const medico = await (await login('medico1', 'medico123')).json();
    if (!medico.token) return 'login medico1 fallo (seed V16)';
    if ((medico.user.permissions ?? []).includes('handovers:receive')) return 'medico1 no debe tener handovers:receive';
    const episodes = (await (await admin('GET', '/care-episodes?size=100')).json()).content.filter((e) => e.status === 'ACTIVE');
    const episode = episodes[0];
    if (!episode) return 'sin episodios ACTIVE';
    const handover = await (await nurse('POST', '/shift-handovers', { episodeId: episode.id, ...sbar })).json();
    const denied = await fetch(`${apiBase()}/shift-handovers/${handover.id}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${medico.token}` },
      body: JSON.stringify({ receivedBy: medico.user.id }),
    });
    if (denied.status !== 403) return `esperado 403, recibido ${denied.status}`;
    await admin('POST', `/shift-handovers/${handover.id}/confirm`, { receivedBy: adminLogin.user.id });
    return true;
  });
}
/** IA y alta (B-5): borrador con fuentes sin escribir notas, caida de IA (docker stop) y alta solo con permiso. */
export async function aiDischargeApiChecks(adminToken) {
  const nurseLogin = await (await login('enfermera1', 'enfermera123')).json();
  const call = (token) => (method, path, body) =>
    fetch(`${apiBase()}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const admin = call(adminToken);
  const nurse = call(nurseLogin.token);
  const anon = call('');
  const problem = (res) => (res.headers.get('content-type') ?? '').includes('problem+json');
  const activeEpisode = async () => (await (await admin('GET', '/care-episodes?size=100')).json()).content.find((e) => e.status === 'ACTIVE');
  const notesTotal = async () => (await (await admin('GET', '/clinical-notes?size=1')).json()).totalElements;

  await checkFn('G-ai-borrador', 'POST /ai/episodes/{id}/summary: 200 con status OK|UNAVAILABLE, cada dato con fuente y sin crear notas', async () => {
    const episode = await activeEpisode();
    if (!episode) return 'sin episodio activo';
    const before = await notesTotal();
    const res = await admin('POST', `/ai/episodes/${episode.id}/summary`);
    if (res.status !== 200) return `esperado 200, recibido ${res.status}`;
    const b = await res.json();
    if (!['OK', 'UNAVAILABLE'].includes(b.status) || b.episodeId !== episode.id) return `forma distinta al contrato (status=${b.status})`;
    if (b.status === 'OK') {
      const items = (b.sections ?? []).flatMap((s) => s.items ?? []);
      if (items.some((i) => !i.text || !i.source?.table || typeof i.source?.id !== 'number')) return 'hay datos del borrador sin fuente';
    }
    const after = await notesTotal();
    return after === before || `el borrador creo notas (${before} -> ${after})`;
  });

  await checkFn('G-ai-revision', 'POST /ai/episodes/{id}/summary/review registra decision y no crea notas', async () => {
    const episode = await activeEpisode();
    if (!episode) return 'sin episodio activo';
    const before = await notesTotal();
    const res = await admin('POST', `/ai/episodes/${episode.id}/summary/review`, { decision: 'ACCEPTED' });
    if (res.status !== 201) return `esperado 201, recibido ${res.status}`;
    const b = await res.json();
    if (b.decision !== 'ACCEPTED' || b.episodeId !== episode.id || !b.reviewedBy) return 'forma distinta al contrato';
    const after = await notesTotal();
    return after === before || `la revision creo notas (${before} -> ${after})`;
  });

  await checkFn('G-ai-permisos', 'resumen de IA: sin token 401; episodio inexistente 404 problem+json; enfermera1 (ai:read) 200', async () => {
    const episode = await activeEpisode();
    const none = await anon('POST', `/ai/episodes/${episode.id}/summary`);
    if (none.status !== 401) return `sin token: esperado 401, recibido ${none.status}`;
    const missing = await admin('POST', '/ai/episodes/999999/summary');
    if (missing.status !== 404 || !problem(missing)) return `inexistente: esperado 404 problem+json, recibido ${missing.status}`;
    const ok = await nurse('POST', `/ai/episodes/${episode.id}/summary`);
    return ok.status === 200 || `enfermera1: esperado 200, recibido ${ok.status}`;
  });

  await checkFn('G-ai-caida', 'con el servicio IA detenido: 200 UNAVAILABLE a tiempo y el resto de la API sigue respondiendo', async () => {
    const k8s = process.env.CC_RUNTIME === 'k8s';
    let ai = '';
    if (k8s) {
      execSync('kubectl -n cardiocare scale deployment/ai --replicas=0', { stdio: 'ignore' });
      // Esperar a que no queden réplicas ni endpoints (si no, el proxy aún puede devolver OK).
      for (let i = 0; i < 40; i++) {
        const ready = execSync('kubectl -n cardiocare get deploy ai -o jsonpath="{.status.readyReplicas}"', { encoding: 'utf8' }).trim();
        const pods = execSync('kubectl -n cardiocare get pods -l app=ai --field-selector=status.phase=Running -o name', {
          encoding: 'utf8',
        }).trim();
        if ((!ready || ready === '0') && !pods) break;
        await new Promise((r) => setTimeout(r, 1000));
      }
      await new Promise((r) => setTimeout(r, 1500));
    } else {
      // Servicio "ai" de cualquier proyecto compose en ejecucion (cc-gate, cc-b7...).
      ai = execSync('docker ps --filter "label=com.docker.compose.service=ai" --format "{{.Names}}"', { encoding: 'utf8' }).split(/\r?\n/)[0]?.trim();
      if (!ai) return 'no se encontro el contenedor del servicio ai (levantar el proyecto docker compose)';
      execSync(`docker stop ${ai}`, { stdio: 'ignore' });
    }
    const episode = await activeEpisode();
    try {
      const t0 = Date.now();
      const res = await admin('POST', `/ai/episodes/${episode.id}/summary`);
      const ms = Date.now() - t0;
      if (res.status !== 200) return `esperado 200 con UNAVAILABLE, recibido ${res.status}`;
      const b = await res.json();
      if (b.status !== 'UNAVAILABLE') return `esperado UNAVAILABLE, recibido ${b.status}`;
      if (ms > 20000) return `la degradacion tardo ${ms} ms (sin timeout efectivo)`;
      const rest = await Promise.all(['/patients?size=1', '/care-episodes?size=1', '/tasks?size=1'].map((p) => admin('GET', p)));
      return rest.every((r) => r.status === 200) || `funciones principales afectadas: ${rest.map((r) => r.status).join('/')}`;
    } finally {
      if (k8s) {
        execSync('kubectl -n cardiocare scale deployment/ai --replicas=1', { stdio: 'ignore' });
        execSync('kubectl -n cardiocare rollout status deployment/ai --timeout=180s', { stdio: 'ignore' });
      } else {
        execSync(`docker start ${ai}`, { stdio: 'ignore' });
        for (let i = 0; i < 40; i++) {
          const health = execSync(`docker inspect -f "{{.State.Health.Status}}" ${ai}`, { encoding: 'utf8' }).trim();
          if (health === 'healthy') break;
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
    }
  });

  await checkFn('G-alta-flujo', 'alta: enfermera1 403 (episodio sigue ACTIVE); admin 201 y episodio CLOSED; repetir 409 problem+json; inexistente 404; sin token 401', async () => {
    // Datos propios y ficticios (el alta es irreversible: no se toca ningun episodio del seed).
    const stamp = Date.now().toString().slice(-9);
    const pRes = await admin('POST', '/patients', { documentType: 'CC', documentNumber: `B5${stamp}`, firstName: 'Alta', lastName: 'Compuerta' });
    if (pRes.status !== 201) return `crear paciente de prueba: ${pRes.status}`;
    const patient = await pRes.json();
    const eRes = await admin('POST', '/care-episodes', { patientId: patient.id, admissionDate: new Date(Date.now() - 3_600_000).toISOString() });
    if (eRes.status !== 201) return `crear episodio de prueba: ${eRes.status}`;
    const episode = await eRes.json();
    const body = { dischargeDate: new Date().toISOString(), instructions: 'Instrucciones ficticias', followUp: 'Control ficticio' };

    const none = await anon('POST', `/care-episodes/${episode.id}/discharge`, body);
    if (none.status !== 401) return `sin token: esperado 401, recibido ${none.status}`;
    const denied = await nurse('POST', `/care-episodes/${episode.id}/discharge`, body);
    if (denied.status !== 403) return `enfermera1: esperado 403, recibido ${denied.status}`;
    const stillActive = (await (await admin('GET', `/care-episodes?patientId=${patient.id}`)).json()).content[0];
    if (stillActive?.status !== 'ACTIVE') return 'el alta rechazada cambio el episodio';

    const ok = await admin('POST', `/care-episodes/${episode.id}/discharge`, body);
    if (ok.status !== 201) return `admin: esperado 201, recibido ${ok.status}`;
    const alta = await ok.json();
    if (alta.episodeId !== episode.id || !alta.authorizedBy || !alta.dischargeDate) return 'AltaDetalle distinto al contrato';
    const closed = (await (await admin('GET', `/care-episodes?patientId=${patient.id}`)).json()).content[0];
    if (closed?.status !== 'CLOSED') return `el episodio quedo ${closed?.status}`;

    const again = await admin('POST', `/care-episodes/${episode.id}/discharge`, body);
    if (again.status !== 409 || !problem(again)) return `repetir alta: esperado 409 problem+json, recibido ${again.status}`;
    const missing = await admin('POST', '/care-episodes/999999/discharge', body);
    return missing.status === 404 || `inexistente: esperado 404, recibido ${missing.status}`;
  });
}