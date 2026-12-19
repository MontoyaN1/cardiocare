#!/usr/bin/env node
// Levanta CardioCare en un cluster kind local (Fase 8): cluster + ingress-nginx + imágenes + Secret + manifiestos.
// Lee .env de la raíz (nunca lo imprime). Uso: node frontend/tools/k8s-up.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const K8S = join(ROOT, 'infra', 'k8s');
const CLUSTER = 'cardiocare';
const NS = 'cardiocare';
const INGRESS_MANIFEST = 'https://kind.sigs.k8s.io/examples/ingress/deploy-ingress-nginx.yaml';

const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, {
    cwd: ROOT,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    ...opts,
  });
  if (r.status !== 0 && !opts.allowFail) {
    const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`.trim();
    console.error(`FALLO: ${cmd} ${args.join(' ')}\n${out.split('\n').slice(-30).join('\n')}`);
    process.exit(r.status ?? 1);
  }
  return r;
};
const out = (cmd, args) => (run(cmd, args, { allowFail: true }).stdout ?? '').trim();

function loadEnv() {
  const path = join(ROOT, '.env');
  if (!existsSync(path)) {
    console.error('Falta .env en la raíz (copia .env.example).');
    process.exit(1);
  }
  const env = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    if (!line || line.trim().startsWith('#')) continue;
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
  for (const k of ['POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB', 'JWT_SECRET']) {
    if (!env[k]) {
      console.error(`Falta ${k} en .env`);
      process.exit(1);
    }
  }
  return env;
}

console.log('→ Cluster kind');
const existing = out('kind', ['get', 'clusters']).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
if (!existing.includes(CLUSTER)) {
  run('kind', ['create', 'cluster', '--name', CLUSTER, '--config', join(K8S, 'kind-config.yaml')]);
} else {
  console.log(`  (ya existe: ${CLUSTER})`);
  run('kubectl', ['cluster-info', '--context', `kind-${CLUSTER}`]);
}

console.log('→ Esperando nodo Ready');
run('kubectl', ['wait', '--for=condition=Ready', 'node', '--all', '--timeout=180s']);

console.log('→ Ingress nginx');
run('kubectl', ['apply', '-f', INGRESS_MANIFEST]);
// El apply es asíncrono: esperar a que exista el Deployment antes del wait del Pod.
for (let i = 0; i < 30; i++) {
  const d = out('kubectl', ['-n', 'ingress-nginx', 'get', 'deploy', 'ingress-nginx-controller', '-o', 'name']);
  if (d) break;
  await new Promise((r) => setTimeout(r, 2000));
}
run('kubectl', [
  'wait',
  '--namespace',
  'ingress-nginx',
  '--for=condition=ready',
  'pod',
  '--selector=app.kubernetes.io/component=controller',
  '--timeout=300s',
]);

console.log('→ Imágenes (build + load en kind)');
if (process.env.CC_K8S_SKIP_BUILD === '1') {
  console.log('  (CC_K8S_SKIP_BUILD=1: se omiten build/load; las imágenes deben estar ya en el cluster)');
} else {
  for (const { tag, context } of [
    { tag: 'cardiocare-ai:local', context: 'ai' },
    { tag: 'cardiocare-backend:local', context: 'backend' },
    { tag: 'cardiocare-frontend:local', context: 'frontend' },
  ]) {
    console.log(`  build ${tag}`);
    run('docker', ['build', '-t', tag, join(ROOT, context)]);
    console.log(`  load ${tag}`);
    run('kind', ['load', 'docker-image', tag, '--name', CLUSTER]);
  }
}

console.log('→ Namespace y Secret (desde .env; no versionado — regla dura 8)');
const env = loadEnv();
run('kubectl', ['apply', '-f', join(K8S, '00-namespace.yaml')]);
// Claves que consumen 20-postgres / 40-backend (titular A). USER/DB van fijos en el manifiesto Postgres.
const secretYaml = run('kubectl', [
  'create',
  'secret',
  'generic',
  'cardiocare-secrets',
  '-n',
  NS,
  `--from-literal=POSTGRES_PASSWORD=${env.POSTGRES_PASSWORD}`,
  `--from-literal=JWT_SECRET=${env.JWT_SECRET}`,
  '--dry-run=client',
  '-o',
  'yaml',
]).stdout;
run('kubectl', ['apply', '-f', '-'], { input: secretYaml });

console.log('→ Manifiestos (kustomize unificado A+B)');
run('kubectl', ['apply', '-k', K8S]);
// Limpia nombres del stack B pre-empalme (Service/Deploy `db`) si quedaron en el cluster.
run(
  'kubectl',
  ['-n', NS, 'delete', 'deploy,svc', 'db', '--ignore-not-found=true'],
  { allowFail: true },
);
run('kubectl', ['-n', NS, 'delete', 'pvc', 'cardiocare-pgdata', '--ignore-not-found=true'], { allowFail: true });
for (const d of ['postgres', 'ai', 'backend', 'frontend']) {
  run('kubectl', ['-n', NS, 'rollout', 'status', `deployment/${d}`, '--timeout=360s']);
}

console.log('→ Esperando Ingress en http://localhost');
for (let i = 0; i < 40; i++) {
  try {
    const res = await fetch('http://localhost/federation.manifest.json');
    if (res.ok) {
      const body = await res.text();
      if (body.includes('remote-care')) {
        console.log('Listo: http://localhost  (federation OK)');
        process.exit(0);
      }
    }
  } catch {
    /* aún no */
  }
  await new Promise((r) => setTimeout(r, 3000));
}
console.error('El Ingress no respondió a tiempo en http://localhost');
process.exit(1);
