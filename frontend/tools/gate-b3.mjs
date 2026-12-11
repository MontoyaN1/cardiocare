#!/usr/bin/env node
// Compuerta B-3 (remote Care): regresión de B-0/B-1/B-2 + rangos de vitales alineados con el contrato
// + comportamiento real del servidor (rangos, append-only, vencidas, transiciones) a través del proxy.
// Requisito: backend arriba en :8080 con los seeds (usuarios ficticios).
// Uso: node tools/gate-b3.mjs
import { finish } from './gate-common.mjs';
import { authApiChecks, careApiChecks, clinicalApiChecks } from './gate-api.mjs';
import { contractCheck, federationArtifactsCheck, runtimeChecks, staticChecks, vitalRangesCheck, withServers } from './gate-steps.mjs';

const remotes = ['clinical', 'care', 'shifts', 'admin'];

staticChecks(remotes);
await contractCheck();
await vitalRangesCheck();
await federationArtifactsCheck(remotes);
await withServers(remotes, async () => {
  await runtimeChecks(remotes);
  const token = await authApiChecks();
  await clinicalApiChecks(token);
  await careApiChecks(token);
});

process.exit(finish('B-3'));