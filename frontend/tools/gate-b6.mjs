#!/usr/bin/env node
// Compuerta B-6 (integración E2E): regresión de B-0..B-5 + flujo §14 con Playwright (Edge instalado) repetido
// 3 veces seguidas + lista de bugs críticos en cero + el servicio IA queda arriba tras la prueba de caída.
// Requisito: proyecto docker cc-gate arriba (db, ai, backend) con seeds; Node >= 24.15 en el PATH.
// Uso: node tools/gate-b6.mjs
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { check, checkFn, finish } from './gate-common.mjs';
import { aiDischargeApiChecks, authApiChecks, careApiChecks, clinicalApiChecks, shiftsApiChecks } from './gate-api.mjs';
import { contractCheck, federationArtifactsCheck, runtimeChecks, staticChecks, vitalRangesCheck, withServers } from './gate-steps.mjs';

const remotes = ['clinical', 'care', 'shifts', 'admin'];

staticChecks(remotes);
await contractCheck();
await vitalRangesCheck();
await federationArtifactsCheck(remotes);

await checkFn('G-bugs-criticos', 'lista viva de bugs (docs/reportes/bugs-b6.md): cero bugs críticos abiertos', async () => {
  const file = fileURLToPath(new URL('../../docs/reportes/bugs-b6.md', import.meta.url));
  const rows = readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => /^\|\s*BUG-\d+/.test(l));
  if (rows.length === 0) return 'la lista no tiene bugs registrados con el formato "| BUG-n | severidad | ... | estado |"';
  const open = rows.filter((l) => /\|\s*crítico\s*\|/i.test(l) && /\|\s*abierto\s*\|?\s*$/i.test(l));
  return open.length === 0 || `bugs críticos abiertos: ${open.map((l) => l.split('|')[1].trim()).join(', ')}`;
});

await withServers(remotes, async () => {
  await runtimeChecks(remotes);
  const token = await authApiChecks();
  await clinicalApiChecks(token);
  await careApiChecks(token);
  await shiftsApiChecks(token);
  await aiDischargeApiChecks(token);

  for (const n of [1, 2, 3]) {
    check(`G-e2e-${n}`, `flujo §14 completo (8 pasos, incluida la caída de IA), corrida ${n}/3`, 'npx', ['playwright', 'test']);
  }

  await checkFn('G-ai-restaurada', 'tras las corridas el servicio IA está healthy y responde', async () => {
    const names = execSync('docker ps --format "{{.Names}} {{.Status}}"', { encoding: 'utf8' }).split(/\r?\n/);
    const ai = names.find((n) => /^cc-gate-ai-\d+ /.test(n));
    return (ai && /\(healthy\)/.test(ai)) || `estado del servicio IA: ${ai ?? 'no está corriendo'}`;
  });
});

process.exit(finish('B-6'));
