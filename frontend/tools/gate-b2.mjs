#!/usr/bin/env node
// Compuerta B-2 (remote Clinical): regresión de B-0/B-1 + contrato real del dominio clínico
// a través del proxy del shell. La verificación visual en navegador se documenta en docs/reportes/fase-b2.md.
// Requisito: backend arriba en :8080 con los seeds (usuarios ficticios).
// Uso: node tools/gate-b2.mjs
import { finish } from './gate-common.mjs';
import { authApiChecks, clinicalApiChecks } from './gate-api.mjs';
import { contractCheck, federationArtifactsCheck, runtimeChecks, staticChecks, withServers } from './gate-steps.mjs';

const remotes = ['clinical', 'care', 'shifts', 'admin'];

staticChecks(remotes);
await contractCheck();
await federationArtifactsCheck(remotes);
await withServers(remotes, async () => {
  await runtimeChecks(remotes);
  const token = await authApiChecks();
  await clinicalApiChecks(token);
});

process.exit(finish('B-2'));
