#!/usr/bin/env node
// Compuerta B-1 (seguridad de UI): incluye la regresión de B-0 con los 4 remotes y valida
// login/401/403 contra la API REAL a traves del proxy del dev server (4200 -> 8080).
// Requisito: backend arriba en :8080 con los seeds (usuarios ficticios admin / enfermera1).
// Uso: node tools/gate-b1.mjs
import { finish } from './gate-common.mjs';
import { authApiChecks } from './gate-api.mjs';
import { contractCheck, federationArtifactsCheck, runtimeChecks, staticChecks, withServers } from './gate-steps.mjs';

const remotes = ['clinical', 'care', 'shifts', 'admin'];

staticChecks(remotes);
await contractCheck();
await federationArtifactsCheck(remotes);
await withServers(remotes, async () => {
  await runtimeChecks(remotes);
  await authApiChecks();
});

process.exit(finish('B-1'));
