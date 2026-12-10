#!/usr/bin/env node
// Levanta el shell (4200) y los 4 remotes (4201-4204) con un solo comando. Ctrl+C los detiene.
// Uso: npm run start:all   (el backend debe estar en :8080 para el proxy /api)
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const apps = ['remote-clinical', 'remote-care', 'remote-shifts', 'remote-admin', 'shell'];

const children = apps.map((app) => spawn('npx', ['ng', 'serve', app], { cwd: root, shell: true, stdio: 'inherit' }));

function stopAll() {
  for (const child of children) {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    else child.kill('SIGTERM');
  }
  process.exit(0);
}

process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);
