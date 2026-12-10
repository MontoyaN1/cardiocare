#!/usr/bin/env node
// Compuerta B-0 (cimientos): contrato-tipos, build, tests, lint-ui, federation en runtime.
// Uso: node tools/gate-b0.mjs
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, checkFn, finish, readJson, root, startBackground, waitForHttp } from './gate-common.mjs';

const CONTRACT = '../contracts/openapi.yaml';
const SCHEMA = 'libs/shared/src/lib/api/schema.d.ts';

check('G-build-shell', 'build shell', 'npx', ['ng', 'build', 'shell']);
check('G-build-remote', 'build remote-clinical', 'npx', ['ng', 'build', 'remote-clinical']);
check('G-test-shell', 'tests unitarios shell', 'npx', ['ng', 'test', 'shell', '--watch=false']);
check('G-test-remote', 'tests unitarios remote-clinical', 'npx', ['ng', 'test', 'remote-clinical', '--watch=false']);
check('G-lint-ui', 'reglas UI (ng-deep, hex, px, @media viewport, tokens)', 'node', ['tools/lint-ui.mjs']);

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

await checkFn('G-federation-artefactos', 'remoteEntry: ./Routes expuesto y singletons compartidos', () => {
  const entry = readJson('dist/remote-clinical/browser/remoteEntry.json');
  if (!entry.exposes?.some((e) => e.key === './Routes')) return 'remote-clinical no expone ./Routes';
  const sh = (n) => entry.shared?.find((s) => s.packageName === n);
  for (const n of ['@angular/core', '@cardiocare/shared']) {
    if (!sh(n)?.singleton) return `${n} no es singleton en remote-clinical`;
  }
  const shellEntry = readJson('dist/shell/browser/remoteEntry.json');
  const core = (e) => e.shared.find((s) => s.packageName === '@angular/core')?.version;
  if (core(entry) !== core(shellEntry)) return `versiones de @angular/core distintas: ${core(entry)} vs ${core(shellEntry)}`;
  const manifest = readJson('dist/shell/browser/federation.manifest.json');
  if (manifest['remote-clinical'] !== 'http://localhost:4201/remoteEntry.json') return 'manifest no apunta a remote-clinical:4201';
  return true;
});

await checkFn('G-runtime', 'dev servers: shell (4200) y remote (4201) sirven app, manifest y remoteEntry', async () => {
  const stopRemote = startBackground('npx', ['ng', 'serve', 'remote-clinical']);
  const stopShell = startBackground('npx', ['ng', 'serve', 'shell']);
  try {
    const shell = await waitForHttp('http://localhost:4200/');
    if (!(await shell.text()).includes('<cc-root')) return 'el shell no sirve <cc-root>';
    const manifest = await (await waitForHttp('http://localhost:4200/federation.manifest.json')).json();
    if (!manifest['remote-clinical']) return 'manifest sin remote-clinical';
    const entry = await (await waitForHttp(manifest['remote-clinical'])).json();
    if (entry.name !== 'remote-clinical') return `remoteEntry inesperado: ${entry.name}`;
    const ri = await waitForHttp('http://localhost:4201/');
    return (await ri.text()).includes('<cc-root') || 'remote en modo independiente no sirve <cc-root>';
  } finally {
    stopShell();
    stopRemote();
  }
});

process.exit(finish('B-0'));
