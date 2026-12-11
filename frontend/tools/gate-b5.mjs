#!/usr/bin/env node
// Compuerta B-5 (borrador de IA + alta): regresión de B-0..B-4 + estáticos del borrador (marcado, sin persistencia)
// + API real: borrador con fuentes sin crear notas, caída del servicio IA (docker stop) y alta solo con permiso.
// Requisito: proyecto docker cc-gate arriba (db, ai, backend) con los seeds (usuarios ficticios).
// Uso: node tools/gate-b5.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkFn, finish } from './gate-common.mjs';
import { aiDischargeApiChecks, authApiChecks, careApiChecks, clinicalApiChecks, shiftsApiChecks } from './gate-api.mjs';
import { contractCheck, federationArtifactsCheck, runtimeChecks, staticChecks, vitalRangesCheck, withServers } from './gate-steps.mjs';

const remotes = ['clinical', 'care', 'shifts', 'admin'];
const read = (rel) => readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');

staticChecks(remotes);
await contractCheck();
await vitalRangesCheck();
await federationArtifactsCheck(remotes);

await checkFn('G-ai-ui-marcado', 'el borrador de IA se marca "pendiente de revisión humana" y nunca se persiste (sin notas ni almacenamiento)', async () => {
  const src = read('apps/remote-care/src/app/components/ai-draft.ts');
  if (!src.includes('Generado por IA — pendiente de revisión humana')) return 'falta el marcado del borrador';
  const forbidden = ['createNote', 'NOTES_URL', 'NotaNueva', 'localStorage', 'sessionStorage', 'indexedDB'].filter((t) => src.includes(t));
  if (forbidden.length) return `el borrador toca persistencia: ${forbidden.join(', ')}`;
  const api = read('apps/remote-care/src/app/data/care.api.ts');
  return /requestSummary[\s\S]*?post<AiBorrador>\(`\$\{API_BASE_URL\}\/ai\/episodes\/\$\{episodeId\}\/summary`, null\)/.test(api) || 'la única escritura de IA debe ser POST /ai/episodes/{id}/summary sin cuerpo';
});

await checkFn('G-alta-ui-permiso', 'el alta solo se ofrece con episodes:discharge y a episodios activos', async () => {
  const src = read('apps/remote-clinical/src/app/pages/patient-detail.ts');
  const needs = ["permissions: ['episodes:discharge']", "e.status === 'ACTIVE'", '@if (canDischarge())'];
  const missing = needs.filter((n) => !src.includes(n));
  return missing.length === 0 || `falta en patient-detail: ${missing.join(' | ')}`;
});

await withServers(remotes, async () => {
  await runtimeChecks(remotes);
  const token = await authApiChecks();
  await clinicalApiChecks(token);
  await careApiChecks(token);
  await shiftsApiChecks(token);
  await aiDischargeApiChecks(token);
});

process.exit(finish('B-5'));
