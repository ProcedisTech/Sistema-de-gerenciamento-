import { defineConfig, devices } from '@playwright/test';
import process from 'node:process';

const noCI = Boolean(process.env.CI);
const backendAoVivo = Boolean(process.env.E2E_LIVE_BACKEND);
const URL_DEV = 'http://localhost:5173';

// Esses dois fluxos precisam do backend real; no CI só rodam se ele estiver ligado.
const SO_COM_BACKEND = ['**/attendance-flow.spec.js', '**/full-system-flow.spec.js'];

export default defineConfig({
  testDir: './tests-e2e',
  testIgnore: noCI && !backendAoVivo ? SO_COM_BACKEND : [],
  fullyParallel: true,
  workers: 1,
  forbidOnly: noCI,
  retries: noCI ? 2 : 0,
  reporter: 'html',
  use: {
    baseURL: URL_DEV,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    url: URL_DEV,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
