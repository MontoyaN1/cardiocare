#!/usr/bin/env node
// Compuerta B-0 (cimientos): contrato-tipos, build, tests, lint-ui, federation en runtime.
// Uso: node tools/gate-b0.mjs   (solo valida shell + remote-clinical)
import { finish } from './gate-common.mjs';
import { contractCheck, federationArtifactsCheck, runtimeChecks, staticChecks, withServers } from './gate-steps.mjs';

const remotes = ['clinical'];

staticChecks(remotes);
await contractCheck();
await federationArtifactsCheck(remotes);
await withServers(remotes, () => runtimeChecks(remotes));

process.exit(finish('B-0'));
