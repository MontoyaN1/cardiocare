#!/usr/bin/env node
// Compuerta B-7 (calidad, Docker y CI): regresión + archivos de despliegue + lo mismo que corre el job `frontend` del CI
// + `docker compose up --build` del sistema COMPLETO (proyecto aislado cc-b7, BD nueva) con comprobaciones por HTTP,
// API y el E2E del flujo §14 contra los contenedores. Al terminar baja cc-b7 (con volumen) y restaura cc-gate.
// Requisito: Docker, .env en la raíz del repo y Node >= 24.15 en el PATH. Detiene temporalmente el proyecto docker
// cc-gate si está en marcha (mismos puertos 5432/8000/8080) y lo vuelve a arrancar.
// Uso: node tools/gate-b7.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, checkFn, finish } from './gate-common.mjs';
import { aiDischargeApiChecks, authApiChecks, careApiChecks, clinicalApiChecks, shiftsApiChecks } from './gate-api.mjs';
import { contractCheck, federationArtifactsCheck, staticChecks, vitalRangesCheck } from './gate-steps.mjs';

const remotes = ['clinical', 'care', 'shifts', 'admin'];
const FRONTEND = fileURLToPath(new URL('..', import.meta.url));
const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PROJECT = 'cc-b7';
const BASE = 'http://localhost:4200';
const read = (rel, base = FRONTEND) => readFileSync(join(base, rel), 'utf8');
const run = (cmd, args, cwd = ROOT) => spawnSync(cmd, args, { cwd, encoding: 'utf8', shell: process.platform === 'win32' && cmd === 'npx' });
const tail = (r, n = 15) => `${r.stdout ?? ''}\n${r.stderr ?? ''}`.trim().split('\n').slice(-n).join('\n');
const compose = (args) => run('docker', ['compose', '-p', PROJECT, ...args]);

// ---------- Regresión B-0..B-6 (sin servidores de desarrollo: el sistema se prueba en contenedores) ----------
staticChecks(remotes);
await contractCheck();
await vitalRangesCheck();
await federationArtifactsCheck(remotes);

// ---------- Archivos de despliegue y CI ----------
await checkFn('G-b7-archivos', 'Dockerfile multi-stage (build + nginx), plantilla nginx, script del manifest y .dockerignore', async () => {
  const missing = ['Dockerfile', 'docker/default.conf.template', 'docker/40-federation-manifest.sh', '.dockerignore'].filter((f) => !existsSync(FRONTEND + f));
  if (missing.length) return `faltan: ${missing.join(', ')}`;
  const stages = read('Dockerfile').split(/\r?\n/).filter((l) => /^FROM\s/i.test(l));
  if (stages.length < 2 || !/AS build/i.test(stages[0])) return `se esperaban >= 2 etapas (build + runtime), hay ${stages.length}`;
  const conf = read('docker/default.conf.template');
  return (['location /api/', 'location /remotes/', 'try_files $uri $uri/ /index.html'].every((s) => conf.includes(s)) || 'la plantilla nginx no define /api/, /remotes/ y el fallback SPA');
});

await checkFn('G-b7-compose', 'docker-compose.yml define el servicio frontend (4200) detrás del backend sano', async () => {
  const r = run('docker', ['compose', 'config', '--format', 'json']);
  if (r.status !== 0) return `compose config falló: ${tail(r, 5)}`;
  const fe = JSON.parse(r.stdout).services?.frontend;
  if (!fe) return 'no hay servicio frontend';
  if (fe.depends_on?.backend?.condition !== 'service_healthy') return 'frontend debe depender de backend service_healthy';
  return fe.ports?.some((p) => String(p.published) === '4200') || 'el frontend no publica el puerto 4200';
});

await checkFn('G-b7-ci', 'ci.yml: YAML válido y job `frontend` con instalación, lint, build, tests e imagen', async () => {
  const yml = read('.github/workflows/ci.yml', ROOT);
  const at = /^ {2}frontend:\s*$/m.exec(yml);
  if (!at) return 'no existe el job `frontend`';
  const job = yml.slice(at.index);
  const needs = ['npm ci', 'tools/lint-ui.mjs', 'ng build', 'ng test', 'docker build'].filter((s) => !job.includes(s));
  if (needs.length) return `al job le faltan pasos: ${needs.join(', ')}`;
  const parsed = run('npx', ['-y', 'js-yaml@4.1.0', '.github/workflows/ci.yml']);
  return parsed.status === 0 || `YAML inválido: ${tail(parsed, 5)}`;
});

await checkFn('G-b7-warnings', 'sin warnings del propio proyecto: tests sin aviso de builder y builds sin WARN/▲', async () => {
  const angular = JSON.parse(read('angular.json'));
  const unset = Object.entries(angular.projects).filter(([, p]) => p.architect?.test && !p.architect.test.options?.buildTarget).map(([n]) => n);
  if (unset.length) return `proyectos con test sin buildTarget (aviso de native-federation): ${unset.join(', ')}`;
  const test = run('npx', ['ng', 'test', 'remote-admin', '--watch=false'], FRONTEND);
  if (/not supported|Unexpected behavior/.test(`${test.stdout}${test.stderr}`)) return 'ng test sigue avisando del builder';
  const build = run('npx', ['ng', 'build', 'remote-admin'], FRONTEND);
  const noisy = `${build.stdout}\n${build.stderr}`.split('\n').filter((l) => /WARN|▲|\[warning\]/i.test(l) && !/devdir/.test(l));
  return noisy.length === 0 || `avisos de build: ${noisy.slice(0, 3).join(' | ')}`;
});

// ---------- Sistema completo en contenedores ----------
const running = (project) =>
  run('docker', ['ps', '--filter', `label=com.docker.compose.project=${project}`, '--format', '{{.Names}}']).stdout.split(/\r?\n/).map((n) => n.trim()).filter(Boolean);
const gateWasUp = running('cc-gate');
if (gateWasUp.length) run('docker', ['stop', ...gateWasUp]);
process.env.CC_COMPOSE_PROJECT = PROJECT;

try {
  const up = compose(['up', '--build', '-d', '--wait', '--wait-timeout', '900']);
  await checkFn('G-docker-up', 'docker compose up --build levanta db, ai, backend y frontend (todos sanos)', async () => {
    if (up.status !== 0) return `compose up falló (${up.status}):\n${tail(up, 20)}`;
    const ps = JSON.parse(`[${compose(['ps', '--format', 'json']).stdout.trim().split(/\r?\n/).filter(Boolean).join(',')}]`);
    const bad = ps.filter((s) => s.State !== 'running' || (s.Health && s.Health !== 'healthy'));
    const names = ps.map((s) => s.Service);
    if (!['db', 'ai', 'backend', 'frontend'].every((s) => names.includes(s))) return `servicios presentes: ${names.join(', ')}`;
    return bad.length === 0 || `no sanos: ${bad.map((s) => `${s.Service}=${s.State}/${s.Health}`).join(', ')}`;
  });

  if (up.status === 0) {
    await checkFn('G-docker-shell', 'el shell sirve en :4200 y las rutas profundas caen en index (SPA); archivo inexistente de un remote es 404', async () => {
      const root = await fetch(`${BASE}/`);
      if (root.status !== 200 || !(await root.text()).includes('<cc-root')) return 'la raíz no sirve el shell';
      const deep = await fetch(`${BASE}/care/episodes/1`);
      if (deep.status !== 200) return `ruta profunda: ${deep.status}`;
      const missing = await fetch(`${BASE}/remotes/care/no-existe.js`);
      return missing.status === 404 || `archivo inexistente de un remote: ${missing.status}`;
    });

    await checkFn('G-docker-federation', 'manifest con URLs absolutas configurables; los 4 remotes resuelven remoteEntry y su módulo expuesto por el mismo origen', async () => {
      const manifest = await (await fetch(`${BASE}/federation.manifest.json`)).json();
      const names = Object.keys(manifest).sort();
      if (names.join() !== ['remote-admin', 'remote-care', 'remote-clinical', 'remote-shifts'].join()) return `manifest: ${names.join(', ')}`;
      for (const [name, url] of Object.entries(manifest)) {
        if (!url.startsWith(`${BASE}/remotes/`)) return `${name}: URL no absoluta/esperada (${url})`;
        const entry = await fetch(url);
        if (entry.status !== 200) return `${name}: remoteEntry ${entry.status}`;
        const body = await entry.json();
        const file = body.exposes?.[0]?.outFileName;
        if (body.name !== name || !file) return `${name}: remoteEntry sin name/exposes`;
        const mod = await fetch(new URL(file, url));
        if (mod.status !== 200) return `${name}: módulo expuesto ${file} -> ${mod.status}`;
      }
      return true;
    });

    await checkFn('G-docker-proxy', 'el nginx del frontend proxea /api al backend (health UP) y devuelve 401 sin token', async () => {
      const health = JSON.parse(await (await fetch(`${BASE}/api/actuator/health`)).text());
      if (health.status !== 'UP') return `health = ${health.status}`;
      const anon = await fetch(`${BASE}/api/patients`);
      return anon.status === 401 || `sin token: esperado 401, recibido ${anon.status}`;
    });

    // La API completa a través del frontend en contenedor (mismas comprobaciones que en desarrollo, BD nueva con seed).
    const token = await authApiChecks();
    await clinicalApiChecks(token);
    await careApiChecks(token);
    await shiftsApiChecks(token);
    await aiDischargeApiChecks(token);

    check('G-docker-e2e', 'flujo §14 completo (incluida la caída de IA) contra el sistema en contenedores', 'npx', ['playwright', 'test']);
    await checkFn('G-docker-ia-restaurada', 'el servicio IA queda sano tras la prueba de caída', async () => {
      const ps = JSON.parse(`[${compose(['ps', '--format', 'json']).stdout.trim().split(/\r?\n/).filter(Boolean).join(',')}]`);
      const ai = ps.find((s) => s.Service === 'ai');
      return (ai && ai.State === 'running' && ai.Health === 'healthy') || `ai: ${ai?.State}/${ai?.Health}`;
    });
  }
} finally {
  compose(['down', '-v', '--remove-orphans']);
  if (gateWasUp.length) run('docker', ['start', ...gateWasUp]);
}

process.exit(finish('B-7'));
