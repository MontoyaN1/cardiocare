import { defineConfig } from '@playwright/test';

/**
 * E2E del flujo de demostración §14. Requiere el sistema corriendo (backend :8080 + `npm run start:all`);
 * `npm run gate:b6` lo levanta y lo repite 3 veces. Usa el Edge instalado (sin descargar navegadores).
 * Datos 100% ficticios; cada corrida crea sus propios registros con sufijo único.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  outputDir: './test-results',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:4200',
    channel: 'msedge',
    headless: true,
    locale: 'es-CO',
    trace: 'retain-on-failure',
  },
});
