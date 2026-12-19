// Utilidades comunes de las compuertas de fase (sin dependencias).
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const results = [];

/** Ejecuta un comando y registra el resultado del chequeo. */
export function check(id, title, cmd, args = []) {
  const started = Date.now();
  const r = spawnSync(cmd, args, { cwd: root, shell: true, encoding: 'utf8' });
  const ok = r.status === 0;
  record(id, title, ok, ok ? '' : `${r.stdout ?? ''}\n${r.stderr ?? ''}`.trim().split('\n').slice(-15).join('\n'), started);
  return ok;
}

/** Registra un chequeo calculado en JS: fn devuelve true o un mensaje de error. */
export async function checkFn(id, title, fn) {
  const started = Date.now();
  try {
    const out = await fn();
    record(id, title, out === true, out === true ? '' : String(out), started);
  } catch (e) {
    record(id, title, false, String(e?.stack ?? e), started);
  }
}

function record(id, title, ok, detail, started, warn = false) {
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  results.push({ id, title, ok, detail, secs, warn });
  console.log(`${warn ? 'WARN' : ok ? 'PASS' : 'FAIL'}  ${id}  ${title}  (${secs}s)`);
  if ((!ok || warn) && detail) console.log(detail.replace(/^/gm, '      '));
}

export function readJson(path) {
  return JSON.parse(readFileSync(join(root, path), 'utf8'));
}

/** Arranca un proceso de larga duración y devuelve una función para detenerlo (mata el árbol en Windows). */
export function startBackground(cmd, args) {
  const child = spawn(cmd, args, { cwd: root, shell: true, stdio: 'ignore' });
  return () => {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    else child.kill('SIGTERM');
  };
}

export async function waitForHttp(url, timeoutMs = 90000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      /* aún no responde */
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Sin respuesta de ${url} tras ${timeoutMs / 1000}s`);
}

/** Imprime el resumen y devuelve el código de salida (0 solo si TODO pasó). */
export function finish(phase) {
  const failed = results.filter((r) => !r.ok);
  const warned = results.filter((r) => r.warn);
  console.log(`\n${phase}: ${results.length - failed.length}/${results.length} chequeos OK` + (warned.length ? ` (${warned.length} desviacion(es) de otro carril: ${warned.map((w) => w.id).join(', ')})` : ''));
  console.log(failed.length ? `COMPUERTA ${phase}: NO SUPERADA` : `COMPUERTA ${phase}: SUPERADA`);
  return failed.length ? 1 : 0;
}

export function getResults() {
  return results;
}

/**
 * Desviacion conocida de OTRO carril (p. ej. el backend no cumple el contrato). No bloquea la compuerta
 * del carril B, pero queda visible como WARN y en el reporte; con GATE_STRICT=1 se vuelve un FAIL.
 * `fn` devuelve true si cumple, o un texto describiendo la desviacion.
 */
export async function knownDeviation(id, title, fn) {
  const started = Date.now();
  try {
    const out = await fn();
    if (out === true) return record(id, title, true, '', started);
    const strict = process.env.GATE_STRICT === '1';
    record(id, title, !strict, `DESVIACION (carril A): ${out}`, started, !strict);
  } catch (e) {
    record(id, title, false, String(e?.stack ?? e), started);
  }
}