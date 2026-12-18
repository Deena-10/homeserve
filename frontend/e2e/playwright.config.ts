import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: {
    timeout: 15_000,
  },
  reporter: 'list',
  use: {
    headless: true,
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: 'npm --prefix ../customer-web run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: 'npm --prefix ../provider-web run dev',
      url: 'http://localhost:5174',
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: 'npm --prefix ../admin-web run dev',
      url: 'http://localhost:5175',
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
});
