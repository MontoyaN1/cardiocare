#!/usr/bin/env node
// Compuerta B-8 (Kubernetes local): manifiestos + federation detrás del Ingress + demo §14 en el clúster kind.
// Requisito: Docker, kind, kubectl, .env en la raíz, Node >= 24.15. Detiene temporalmente contenedores del host
// que ocupen el puerto 80 (p. ej. otros Ingress) no aplica; sí libera 80 si hace falta para kind.
// Uso: node tools/gate-b8.mjs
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
const K8S = join(ROOT, 'infra', 'k8s');
const BASE = 'http://localhost';
const run = (cmd, args, opts = {}) =>
  spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32', ...opts });

process.env.CC_RUNTIME = 'k8s';
process.env.CC_API_BASE = `${BASE}/api`;
process.env.PLAYWRIGHT_BASE_URL = BASE;

staticChecks(remotes);
await contractCheck();
await vitalRangesCheck();
await federationArtifactsCheck(remotes);

await checkFn('G-b8-manifiestos', 'infra/k8s unificado: A (postgres/ai/backend) + B (frontend/Ingress) + kustomization', async () => {
  const need = [
    '00-namespace.yaml',
    '20-postgres.yaml',
    '30-ai.yaml',
    '40-backend.yaml',
    'frontend.yaml',
    'ingress.yaml',
    'configmap.yaml',
    'kind-config.yaml',
    'kustomization.yaml',
  ];
  const missing = need.filter((f) => !existsSync(join(K8S, f)));
  if (missing.length) return `faltan: ${missing.join(', ')}`;
  // Duplicados del pre-empalme no deben volver.
  for (const legacy of ['db.yaml', 'namespace.yaml', '10-secret.yaml']) {
    if (existsSync(join(K8S, legacy))) return `sobra manifiesto duplicado: ${legacy}`;
  }
  const kust = readFileSync(join(K8S, 'kustomization.yaml'), 'utf8');
  if (!kust.includes('20-postgres.yaml') || !kust.includes('frontend.yaml') || !kust.includes('ingress.yaml')) {
    return 'kustomization debe listar postgres (A) + frontend/ingress (B)';
  }
  const fe = readFileSync(join(K8S, 'frontend.yaml'), 'utf8');
  if (!fe.includes('PUBLIC_BASE_URL') || !fe.includes('BACKEND_URL') || !fe.includes('DNS_RESOLVER')) {
    return 'frontend.yaml debe parametrizar PUBLIC_BASE_URL, BACKEND_URL y DNS_RESOLVER';
  }
  const be = readFileSync(join(K8S, '40-backend.yaml'), 'utf8');
  if (!be.includes('jdbc:postgresql://postgres:') || !be.includes('/api/actuator/health')) {
    return '40-backend.yaml debe apuntar al Service postgres y probes en /api/actuator/health';
  }
  const ing = readFileSync(join(K8S, 'ingress.yaml'), 'utf8');
  if (!ing.includes('ingressClassName: nginx') || !/name:\s*frontend/.test(ing)) return 'ingress.yaml debe apuntar al Service frontend con clase nginx';
  const cm = readFileSync(join(K8S, 'configmap.yaml'), 'utf8');
  return cm.includes('PUBLIC_BASE_URL:') || 'configmap sin PUBLIC_BASE_URL';
});

await checkFn('G-b8-herramientas', 'kind y kubectl disponibles; scripts k8s-up / k8s-down', async () => {
  if (!existsSync(join(FRONTEND, 'tools/k8s-up.mjs')) || !existsSync(join(FRONTEND, 'tools/k8s-down.mjs'))) {
    return 'faltan tools/k8s-up.mjs o k8s-down.mjs';
  }
  const kind = run('kind', ['version']);
  if (kind.status !== 0) return `kind no disponible: ${(kind.stderr || kind.stdout || '').trim()}`;
  const kubectl = run('kubectl', ['version', '--client']);
  return kubectl.status === 0 || `kubectl no disponible: ${(kubectl.stderr || '').trim()}`;
});

// Detener compose del host si está usando puertos que no chocan con kind (80), pero liberar 80 si algo lo tiene.
console.log('(B-8) levantando clúster kind cardiocare…');
// Tras el primer arranque se puede acortar con CC_K8S_SKIP_BUILD=1 (imágenes ya cargadas en kind).
const up = run('node', [join(FRONTEND, 'tools/k8s-up.mjs')], { stdio: 'inherit', env: process.env });
await checkFn('G-b8-cluster', 'k8s-up: cluster kind con Ingress, imágenes y Deployments listos', async () => {
  return up.status === 0 || `k8s-up salió con código ${up.status}`;
});

if (up.status === 0) {
  try {
    await checkFn('G-b8-federation', 'federation detrás del Ingress: manifest con URLs absolutas y los 4 remotes resuelven', async () => {
      const manifest = await (await fetch(`${BASE}/federation.manifest.json`)).json();
      const expected = ['remote-admin', 'remote-care', 'remote-clinical', 'remote-shifts'];
      if (Object.keys(manifest).sort().join() !== expected.join()) return `manifest: ${Object.keys(manifest).join(', ')}`;
      for (const [name, url] of Object.entries(manifest)) {
        if (!String(url).startsWith(`${BASE}/remotes/`)) return `${name}: URL no absoluta bajo el Ingress (${url})`;
        const entry = await fetch(url);
        if (entry.status !== 200) return `${name}: remoteEntry ${entry.status}`;
        const body = await entry.json();
        const file = body.exposes?.[0]?.outFileName;
        if (body.name !== name || !file) return `${name}: remoteEntry sin name/exposes`;
        const mod = await fetch(new URL(file, url));
        if (mod.status !== 200) return `${name}: módulo ${file} → ${mod.status}`;
      }
      return true;
    });

    await checkFn('G-b8-proxy', 'mismo origen: /api vía Ingress → backend (health UP, 401 sin token)', async () => {
      const health = await (await fetch(`${BASE}/api/actuator/health`)).json();
      if (health.status !== 'UP') return `health = ${health.status}`;
      const anon = await fetch(`${BASE}/api/patients`);
      return anon.status === 401 || `sin token: esperado 401, recibido ${anon.status}`;
    });

    const token = await authApiChecks();
    await clinicalApiChecks(token);
    await careApiChecks(token);
    await shiftsApiChecks(token);
    await aiDischargeApiChecks(token);

    check('G-b8-e2e', 'demo §14 completa (incluida caída de IA) contra el clúster local', 'npx', ['playwright', 'test']);

    await checkFn('G-b8-ia-restaurada', 'Deployment ai queda Ready tras la prueba de caída', async () => {
      const ready = run('kubectl', ['-n', 'cardiocare', 'get', 'deploy', 'ai', '-o', 'jsonpath={.status.readyReplicas}']).stdout.trim();
      return ready === '1' || `readyReplicas=${ready}`;
    });
  } finally {
    // Deja el clúster arriba para inspección manual; la compuerta no lo borra.
    // (k8s-down.mjs lo elimina cuando se pida.)
  }
}

process.exit(finish('B-8'));
