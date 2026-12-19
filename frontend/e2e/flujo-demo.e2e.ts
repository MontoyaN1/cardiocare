import { Browser, BrowserContext, expect, Locator, Page, test } from '@playwright/test';
import { execSync } from 'node:child_process';

/**
 * Flujo de demostración §14 (datos ficticios; usuarios del seed local). Serial: cada paso usa lo creado antes.
 * Dos sesiones aisladas (admin y enfermera1) para comprobar permisos y la entrega entre usuarios distintos.
 */
test.describe.configure({ mode: 'serial' });

const ADMIN = { username: 'admin', password: 'admin123' };
const NURSE = { username: 'enfermera1', password: 'enfermera123' };

const stamp = Date.now().toString().slice(-8);
const patientName = { first: 'Paciente', last: `E2E${stamp}` };

let browserRef: Browser;
let adminCtx: BrowserContext;
let nurseCtx: BrowserContext;
let admin: Page;
let nurse: Page;
let patientId = 0;
let episodeId = 0;

async function login(page: Page, user: { username: string; password: string }): Promise<void> {
  await page.goto('/login');
  await page.fill('#login-username', user.username);
  await page.fill('#login-password', user.password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toHaveCount(0);
}

/** Los listados vienen por id (más antiguo primero): recorre las páginas hasta que aparezca el elemento. */
async function findAcrossPages(page: Page, target: Locator): Promise<void> {
  for (let i = 0; i < 50; i++) {
    if (await target.count()) return;
    const next = page.getByRole('button', { name: 'Siguiente' });
    if ((await next.count()) === 0 || (await next.isDisabled())) return;
    await next.click();
    await page.waitForTimeout(300);
  }
}

const k8s = process.env['CC_RUNTIME'] === 'k8s';

function aiContainer(): string {
  // Servicio "ai" del proyecto compose en marcha (cc-gate, cc-b7...), esté detenido o no.
  // CC_COMPOSE_PROJECT (opcional) fija el proyecto cuando conviven varios (p. ej. detenidos).
  const project = process.env['CC_COMPOSE_PROJECT'];
  const projectFilter = project ? ` --filter "label=com.docker.compose.project=${project}"` : '';
  const name = execSync(`docker ps -a --filter "label=com.docker.compose.service=ai"${projectFilter} --format "{{.Names}}"`, { encoding: 'utf8' })
    .split(/\r?\n/)[0]
    ?.trim();
  if (!name) throw new Error('No se encontró el contenedor del servicio IA (proyecto docker compose).');
  return name;
}

function stopAi(): void {
  if (k8s) {
    execSync('kubectl -n cardiocare scale deployment/ai --replicas=0', { stdio: 'ignore' });
    for (let i = 0; i < 40; i++) {
      const ready = execSync('kubectl -n cardiocare get deploy ai -o jsonpath="{.status.readyReplicas}"', { encoding: 'utf8' }).trim();
      const pods = execSync('kubectl -n cardiocare get pods -l app=ai --field-selector=status.phase=Running -o name', {
        encoding: 'utf8',
      }).trim();
      if ((!ready || ready === '0') && !pods) break;
      execSync('node -e "setTimeout(()=>{},1000)"');
    }
    execSync('node -e "setTimeout(()=>{},1500)"');
    return;
  }
  execSync(`docker stop ${aiContainer()}`, { stdio: 'ignore' });
}

function startAi(): void {
  if (k8s) {
    execSync('kubectl -n cardiocare scale deployment/ai --replicas=1', { stdio: 'ignore' });
    execSync('kubectl -n cardiocare rollout status deployment/ai --timeout=180s', { stdio: 'ignore' });
    return;
  }
  const name = aiContainer();
  execSync(`docker start ${name}`, { stdio: 'ignore' });
  for (let i = 0; i < 40; i++) {
    if (execSync(`docker inspect -f "{{.State.Health.Status}}" ${name}`, { encoding: 'utf8' }).trim() === 'healthy') return;
    execSync('node -e "setTimeout(()=>{},1500)"');
  }
}

test.beforeAll(async ({ browser }) => {
  browserRef = browser;
  adminCtx = await browserRef.newContext();
  nurseCtx = await browserRef.newContext();
  admin = await adminCtx.newPage();
  nurse = await nurseCtx.newPage();
});

test.afterAll(async () => {
  startAi(); // el servicio IA queda siempre arriba aunque una prueba falle a mitad
  await adminCtx.close();
  await nurseCtx.close();
});

test('1. Admin inicia sesión, ve su panel acotado y crea un turno con asignación', async () => {
  await login(admin, ADMIN);
  await admin.goto('/admin');
  await expect(admin.getByTestId('admin-scope')).toBeVisible();

  await admin.goto('/shifts');
  const name = `Turno E2E ${stamp}`;
  await admin.getByTestId('shift-add').click();
  await admin.fill('#shift-name', name);
  await admin.fill('#shift-start', '2031-03-01T07:00');
  await admin.fill('#shift-end', '2031-03-01T19:00');
  await admin.getByRole('button', { name: 'Crear' }).click();
  const row = admin.locator('[data-testid="shift-list"] tbody tr', { hasText: name });
  await findAcrossPages(admin, row);
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Editar ' + name }).click();
  await admin.getByRole('button', { name: 'Asignarme' }).click();
  await admin.getByTestId('shift-save').click();
  await expect(admin.getByTestId('shift-form')).toHaveCount(0);
  await row.getByRole('button', { name: 'Ver ' + name }).click();
  await expect(admin.getByTestId('shift-view').getByText('(tú)')).toBeVisible();
  await expect(admin.getByTestId('shift-view').getByTestId('shift-staff-select')).toHaveCount(0);
});

test('2. Se registra un paciente ficticio y se crea su episodio postoperatorio', async () => {
  await admin.goto('/clinical');
  await admin.getByTestId('patient-add').click();
  await expect(admin.getByTestId('patient-create')).toBeVisible();
  await admin.selectOption('#pf-doctype', { index: 1 });
  await admin.fill('#pf-docnumber', `E2E${stamp}`);
  await admin.fill('#pf-first', patientName.first);
  await admin.fill('#pf-last', patientName.last);
  await admin.getByRole('button', { name: 'Guardar' }).click();
  await expect(admin.getByRole('heading', { name: `${patientName.first} ${patientName.last}` })).toBeVisible();
  patientId = Number(new URL(admin.url()).pathname.split('/').pop());
  expect(patientId).toBeGreaterThan(0);

  await admin.getByRole('button', { name: 'Agregar episodio' }).click();
  await expect(admin.getByTestId('episode-create')).toBeVisible();
  await admin.getByRole('button', { name: 'Crear' }).click();
  const discharge = admin.getByRole('button', { name: /Registrar alta del episodio \d+/ });
  await expect(discharge).toBeVisible();
  episodeId = Number(/(\d+)$/.exec((await discharge.getAttribute('aria-label')) ?? '')?.[1]);
  expect(episodeId).toBeGreaterThan(0);
  await expect(admin.getByText('Activo')).toBeVisible();
});

test('3. Enfermería ve sus actividades, no entra a administración ni a pacientes', async () => {
  await login(nurse, NURSE);
  await nurse.goto('/care/tasks');
  await expect(nurse.getByRole('heading', { name: 'Actividades' })).toBeVisible();

  await nurse.goto('/admin');
  await expect(nurse.getByTestId('admin-scope')).toHaveCount(0);
  await nurse.goto('/clinical');
  await expect(nurse.locator('#patient-search')).toHaveCount(0);
});

test('4. Enfermería registra signos vitales, una nota y una actividad del episodio', async () => {
  await nurse.goto(`/care/episodes/${episodeId}`);
  await expect(nurse.getByTestId('episode-tabs')).toBeVisible();
  await nurse.getByTestId('vitals-add').click();
  const vitalsModal = nurse.getByTestId('vitals-form-modal');
  await nurse.fill('#vs-heartRate', '999');
  await vitalsModal.getByRole('button', { name: 'Registrar', exact: true }).click();
  await expect(nurse.getByText('debe estar entre 0 y 300')).toBeVisible();

  await nurse.fill('#vs-heartRate', '88');
  await nurse.fill('#vs-oxygenSaturation', '97');
  await vitalsModal.getByRole('button', { name: 'Registrar', exact: true }).click();
  await expect(vitalsModal).toHaveCount(0);
  await expect(nurse.locator('cc-vitals-section tbody tr')).toHaveCount(1);

  await nurse.getByRole('button', { name: 'Notas' }).click();
  await nurse.getByTestId('note-add').click();
  await nurse.fill('#note-content', `Evolución ficticia ${stamp}: paciente estable.`);
  await nurse.getByTestId('note-form-modal').getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(nurse.locator('cc-notes-section tbody tr', { hasText: `Evolución ficticia ${stamp}` })).toBeVisible();

  await nurse.getByRole('button', { name: 'Actividades' }).click();
  await nurse.getByTestId('task-add').click();
  await nurse.fill('#task-title', `Control de herida ${stamp}`);
  await nurse.getByTestId('task-form-modal').getByRole('button', { name: 'Crear actividad' }).click();
  await expect(nurse.locator('cc-task-panel tbody', { hasText: `Control de herida ${stamp}` })).toBeVisible();
});

test('5. CardioCare AI: borrador con fuentes, marcado de revisión; aceptar no crea notas', async () => {
  await nurse.goto(`/care/episodes/${episodeId}`);
  await nurse.getByRole('button', { name: 'Notas' }).click();
  const notes = nurse.locator('cc-notes-section tbody tr');
  await expect(notes.first()).toBeVisible();
  const before = await notes.count();

  await nurse.getByRole('button', { name: 'Resumen IA' }).click();
  await nurse.getByRole('button', { name: 'Generar' }).click();
  await expect(nurse.getByTestId('ai-marker')).toContainText('IA · pendiente', { timeout: 30_000 });
  await expect(nurse.getByTestId('ai-draft')).toContainText('Fuente:');
  await nurse.getByRole('button', { name: 'Aceptar' }).click();
  await expect(nurse.getByTestId('ai-accepted')).toBeVisible();
  await expect(nurse.getByTestId('ai-marker')).toContainText('IA · revisado');

  await nurse.reload();
  await nurse.getByRole('button', { name: 'Notas' }).click();
  await expect(notes.first()).toBeVisible();
  expect(await notes.count()).toBe(before);
  await nurse.getByRole('button', { name: 'Resumen IA' }).click();
  await expect(nurse.getByTestId('ai-draft')).toHaveCount(0);
});

test('6. Entrega de turno SBAR: enfermería entrega, otro usuario confirma y ve las pendientes', async () => {
  await nurse.goto('/shifts/handovers');
  await nurse.getByTestId('handover-add').click();
  await expect(nurse.getByTestId('handover-create')).toBeVisible();
  await nurse.fill('#ho-episode', String(episodeId));
  await nurse.fill('#ho-situation', 'Situación ficticia: postoperatorio estable.');
  await nurse.fill('#ho-background', 'Antecedentes ficticios: sin novedades.');
  await nurse.fill('#ho-assessment', 'Evaluación ficticia: signos vitales dentro de rango.');
  await nurse.fill('#ho-recommendation', 'Recomendación ficticia: continuar el control.');
  await nurse.getByRole('button', { name: 'Registrar entrega' }).click();
  await expect(nurse.getByTestId('handover-create')).toHaveCount(0);

  await admin.goto('/shifts/handovers');
  await admin.getByTestId('handover-filter-toggle').click();
  await admin.fill('#handover-episode', String(episodeId));
  await admin.getByRole('button', { name: 'Filtrar' }).click();
  const card = admin.locator('article', { hasText: `Episodio #${episodeId}` });
  await expect(card.getByText('Pendiente de recepción')).toBeVisible();
  await card.getByRole('button', { name: 'Confirmar recepción' }).click();
  await expect(card.getByText('Recepción confirmada')).toBeVisible();
  await expect(card.getByTestId('pending-tasks')).toContainText(`Control de herida ${stamp}`);
  await expect(card.getByTestId('pending-tasks')).toContainText('A cargo de:');
});

test('7. Resiliencia: con la IA detenida la app sigue operando y el resumen falla con mensaje claro', async () => {
  stopAi();
  try {
    await nurse.goto(`/care/episodes/${episodeId}`);
    await nurse.getByRole('button', { name: 'Resumen IA' }).click();
    await nurse.getByRole('button', { name: 'Generar' }).click();
    await expect(nurse.getByTestId('ai-unavailable')).toContainText('IA no disponible', { timeout: 45_000 });
    await expect(nurse.getByTestId('ai-draft')).toHaveCount(0);

    // El resto del seguimiento sigue funcionando.
    await nurse.getByRole('button', { name: 'Notas' }).click();
    await nurse.getByTestId('note-add').click();
    await nurse.fill('#note-content', `Nota con IA caída ${stamp}`);
    await nurse.getByTestId('note-form-modal').getByRole('button', { name: 'Agregar', exact: true }).click();
    await expect(nurse.locator('cc-notes-section tbody tr', { hasText: `Nota con IA caída ${stamp}` })).toBeVisible();
    await admin.goto('/clinical');
    await admin.getByTestId('patient-filter-toggle').click();
    await expect(admin.locator('#patient-search')).toBeVisible();
  } finally {
    startAi();
  }
});

test('8. Alta hospitalaria demostrativa: cierra el episodio y bloquea la escritura', async () => {
  await admin.goto(`/clinical/${patientId}`);
  await admin.getByRole('button', { name: `Registrar alta del episodio ${episodeId}` }).click();
  await admin.fill('#dc-instructions', 'Instrucciones ficticias de egreso.');
  await admin.getByRole('button', { name: 'Alta', exact: true }).click();
  await expect(admin.getByText('Confirma el alta para continuar')).toBeVisible();
  await admin.check('#dc-confirm');
  await admin.getByRole('button', { name: 'Alta', exact: true }).click();
  await expect(admin.getByText('Cerrado', { exact: true })).toBeVisible();
  await expect(admin.getByRole('button', { name: /Registrar alta del episodio/ })).toHaveCount(0);

  await admin.goto(`/care/episodes/${episodeId}`);
  await admin.getByRole('button', { name: 'Notas' }).click();
  await expect(admin.getByText('Episodio cerrado: sin nuevas notas.')).toBeVisible();
});
