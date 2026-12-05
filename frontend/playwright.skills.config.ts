import { defineConfig, devices } from '@playwright/test';

const mockLlmPort = process.env.E2E_MOCK_LLM_PORT ?? '4199';

export default defineConfig({
  testDir: './e2e',
  testMatch: /cv-cover-tier[1-4]\.spec\.ts/,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 60_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [
    ['list'],
    ['html', { outputFolder: '../playwright-report-skills', open: 'never' }],
  ],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    viewport: { width: 1280, height: 800 },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: [
    {
      command: 'node ./e2e/helpers/mock-llm-server.mjs',
      url: `http://127.0.0.1:${mockLlmPort}/health`,
      reuseExistingServer: true,
      timeout: 30_000,
      env: {
        ...process.env,
        E2E_MOCK_LLM_PORT: mockLlmPort,
      },
    },
    {
      command: 'npm run dev -- --port 5173 --host 127.0.0.1',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
});
