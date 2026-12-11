// Chequeos reutilizables entre compuertas (B-0 incluido como regresión en las siguientes).
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, checkFn, readJson, root, startBackground, waitForHttp } from './gate-common.mjs';

export const REMOTES = {
  clinical: { name: 'remote-clinical', port: 4201 },
  care: { name: 'remote-care', port: 4202 },
  shifts: { name: 'remote-shifts', port: 4203 },
  admin: { name: 'remote-admin', port: 4204 },
};
export const SHELL_PORT = 4200;

const CONTRACT = '../contracts/openapi.yaml';
const SCHEMA = 'libs/shared/src/lib/api/schema.d.ts';

/** build + tests + lint + contrato de los proyectos indicados. */
export function staticChecks(remoteKeys) {
  const apps = ['shell', ...remoteKeys.map((k) => REMOTES[k].name)];
  for (const app of apps) check(`G-build-${app}`, `build ${app}`, 'npx', ['ng', 'build', app]);
  for (const proj of [...apps, 'shared']) {
    check(`G-test-${proj}`, `tests unitarios ${proj}`, 'npx', ['ng', 'test', proj, '--watch=false']);
  }
  check('G-lint-ui', 'reglas UI (ng-deep, hex, px, @media viewport, tokens)', 'node', ['tools/lint-ui.mjs']);
}

export async function contractCheck() {
  await checkFn('G-contrato', 'tipos de la API en sincronia con contracts/openapi.yaml', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cc-schema-'));
    const out = join(dir, 'schema.d.ts');
    try {
      const ok = check('G-contrato-gen', 'regenerar tipos', 'npx', ['-y', 'openapi-typescript@7.13.0', CONTRACT, '-o', `"${out}"`]);
      if (!ok) return 'no se pudieron regenerar los tipos';
      const norm = (s) => s.replace(/\r\n/g, '\n').trim();
      return (
        norm(readFileSync(out, 'utf8')) === norm(readFileSync(join(root, SCHEMA), 'utf8')) ||
        'schema.d.ts desactualizado: regenerar con openapi-typescript'
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

/** remoteEntry de cada remote (singletons, misma versión de core) y manifest del shell. */
export async function federationArtifactsCheck(remoteKeys) {
  await checkFn('G-federation-artefactos', 'remoteEntry: ./Routes expuesto, singletons y misma version de @angular/core', () => {
    const shellEntry = readJson('dist/shell/browser/remoteEntry.json');
    const core = (e) => e.shared.find((s) => s.packageName === '@angular/core')?.version;
    const manifest = readJson('dist/shell/browser/federation.manifest.json');
    for (const key of remoteKeys) {
      const { name, port } = REMOTES[key];
      const entry = readJson(`dist/${name}/browser/remoteEntry.json`);
      if (entry.name !== name) return `${name}: remoteEntry.name inesperado (${entry.name})`;
      if (!entry.exposes?.some((e) => e.key === './Routes')) return `${name} no expone ./Routes`;
      for (const pkg of ['@angular/core', '@cardiocare/shared']) {
        if (!entry.shared?.find((s) => s.packageName === pkg)?.singleton) return `${pkg} no es singleton en ${name}`;
      }
      if (core(entry) !== core(shellEntry)) return `${name}: @angular/core ${core(entry)} != shell ${core(shellEntry)}`;
      if (manifest[name] !== `http://localhost:${port}/remoteEntry.json`) return `manifest: ${name} no apunta al puerto ${port}`;
    }
    return true;
  });
}

/** Levanta shell + remotes, ejecuta `during` con los servidores arriba y los detiene siempre. */
export async function withServers(remoteKeys, during) {
  const stops = [
    ...remoteKeys.map((k) => startBackground('npx', ['ng', 'serve', REMOTES[k].name])),
    startBackground('npx', ['ng', 'serve', 'shell']),
  ];
  try {
    await during();
  } finally {
    stops.forEach((stop) => stop());
  }
}

/** Cada app sirve su HTML, y el manifest del shell resuelve cada remoteEntry vivo. */
export async function runtimeChecks(remoteKeys) {
  await checkFn('G-runtime', 'shell y cada remote (modo independiente) sirven app; manifest resuelve cada remoteEntry', async () => {
    const shell = await waitForHttp(`http://localhost:${SHELL_PORT}/`);
    if (!(await shell.text()).includes('<cc-root')) return 'el shell no sirve <cc-root>';
    const manifest = await (await waitForHttp(`http://localhost:${SHELL_PORT}/federation.manifest.json`)).json();
    for (const key of remoteKeys) {
      const { name, port } = REMOTES[key];
      if (!manifest[name]) return `manifest sin ${name}`;
      const entry = await (await waitForHttp(manifest[name])).json();
      if (entry.name !== name) return `remoteEntry inesperado en ${name}: ${entry.name}`;
      const standalone = await waitForHttp(`http://localhost:${port}/`);
      if (!(await standalone.text()).includes('<cc-root')) return `${name} en modo independiente no sirve <cc-root>`;
    }
    return true;
  });
}

/** B-3: los rangos de la UI deben ser iguales a los de RegistroVitalNuevo en el contrato. */
export async function vitalRangesCheck() {
  await checkFn('G-vitales-rangos', 'rangos de signos vitales de la UI == contrato (RegistroVitalNuevo)', async () => {
    const { readFileSync } = await import('node:fs');
    const { pathToFileURL } = await import('node:url');
    const { join } = await import('node:path');
    const { root } = await import('./gate-common.mjs');
    const yaml = readFileSync(join(root, '..', 'contracts', 'openapi.yaml'), 'utf8');
    const block = yaml.match(/\n    RegistroVitalNuevo:\r?\n([\s\S]*?)\r?\n    RegistroVitalDetalle:/)?.[1];
    if (!block) return 'no se encontro RegistroVitalNuevo en el contrato';
    const { VITAL_FIELDS } = await import(pathToFileURL(join(root, 'apps/remote-care/src/app/data/vital-ranges.ts')).href);
    const problems = [];
    for (const f of VITAL_FIELDS) {
      const m = block.match(new RegExp(`${f.key}:\\s*\\r?\\n\\s*type: number\\s*\\r?\\n\\s*minimum: (\\S+)\\s*\\r?\\n\\s*maximum: (\\S+)`));
      if (!m) problems.push(`${f.key}: no esta en el contrato`);
      else if (Number(m[1]) !== f.min || Number(m[2]) !== f.max) problems.push(`${f.key}: UI ${f.min}-${f.max}, contrato ${m[1]}-${m[2]}`);
    }
    const contractKeys = [...block.matchAll(/\n        (\w+):\r?\n          type: number/g)].map((x) => x[1]);
    for (const k of contractKeys) if (!VITAL_FIELDS.some((f) => f.key === k)) problems.push(`${k}: esta en el contrato pero no en la UI`);
    return problems.length === 0 || problems.join('; ');
  });
}