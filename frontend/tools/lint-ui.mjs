#!/usr/bin/env node
// Lint de reglas de UI de CardioCare (skill cardiocare-ui). Sin dependencias.
// Uso: node tools/lint-ui.mjs   -> exit 1 si hay violaciones.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const SHARED_STYLES = ['libs', 'shared', 'styles'].join('/');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (['node_modules', 'dist', '.angular', 'tools', 'e2e'].includes(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = ['apps', 'libs'].flatMap((d) => walk(join(root, d)));
const rel = (f) => relative(root, f).split(sep).join('/');
const isSpec = (f) => /\.spec\.ts$/.test(f);
const violations = [];

function report(file, line, rule, text) {
  violations.push(`${rel(file)}:${line}  [${rule}]  ${text.trim()}`);
}

function scan(file, regex, rule, { skip } = {}) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((text, i) => {
    if (skip?.(text)) return;
    if (regex.test(text)) report(file, i + 1, rule, text);
  });
}

for (const f of files) {
  const path = rel(f);
  const isCss = f.endsWith('.css');
  const isTs = f.endsWith('.ts') && !isSpec(f) && !f.endsWith('.d.ts');
  const isHtml = f.endsWith('.html');
  const inSharedStyles = path.startsWith(SHARED_STYLES + '/');

  if (isCss || isTs || isHtml) scan(f, /::ng-deep/, 'no-ng-deep');
  if (isTs) scan(f, /console\.(log|debug)\s*\(/, 'no-console-log');
  if (isHtml || isTs) scan(f, /\sstyle="[^"]*"/, 'no-inline-style', { skip: (t) => /\[style\./.test(t) });

  if (isCss && !inSharedStyles) {
    scan(f, /#[0-9a-fA-F]{3,8}\b/, 'no-hex-color');
    scan(f, /(?<![\w.-])(?:[2-9]|[1-9]\d+)(?:\.\d+)?px\b/, 'no-px-magic');
    scan(f, /@media[^{]*\b(?:min|max)?-?(?:width|height)\b/, 'no-viewport-media');
    scan(f, /(?<![\w(-])--cc-[\w-]+\s*:/, 'tokens-only-in-shared');
  }
}

if (violations.length) {
  console.error(`lint-ui: ${violations.length} violación(es)`);
  for (const v of violations) console.error('  ' + v);
  process.exit(1);
}
console.log(`lint-ui: OK (${files.length} archivos revisados)`);
