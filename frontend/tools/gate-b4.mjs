#!/usr/bin/env node
// Compuerta B-4 (Shifts + Admin acotado): regresión de B-0..B-3 + turnos y entregas SBAR reales
// (validaciones, flujo entregar/confirmar con usuarios distintos, pendientes transferidas) a través del proxy.
// Requisito: backend arriba en :8080 con los seeds (usuarios ficticios).
// Uso: node tools/gate-b4.mjs
import { finish } from './gate-common.mjs';
import { authApiChecks, careApiChecks, clinicalApiChecks, shiftsApiChecks } from './gate-api.mjs';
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
  await shiftsApiChecks(token);
});

process.exit(finish('B-4'));