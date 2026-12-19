#!/usr/bin/env node
// Baja el cluster kind de CardioCare (conserva las imágenes Docker locales).
// Uso: node frontend/tools/k8s-down.mjs
import { spawnSync } from 'node:child_process';

const CLUSTER = 'cardiocare';
const r = spawnSync('kind', ['delete', 'cluster', '--name', CLUSTER], {
  encoding: 'utf8',
  shell: process.platform === 'win32',
});
if (r.status !== 0) {
  console.error((r.stderr || r.stdout || '').trim() || `kind delete falló (${r.status})`);
  process.exit(r.status ?? 1);
}
console.log(`Cluster kind "${CLUSTER}" eliminado.`);
