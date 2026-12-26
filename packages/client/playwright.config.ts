import { defineConfig } from '@playwright/test';

const PORT = 4173;
const SERVER_PORT = 8788;

export default defineConfig({
  testDir: 'e2e',
  timeout: 180_000,
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, channel: 'chrome' },
  projects: [
    {
      name: 'phone',
      use: { viewport: { width: 360, height: 740 }, hasTouch: true },
    },
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    {
      command: `VITE_SERVER_URL=http://localhost:${SERVER_PORT} npm run build && npx vite preview --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `npm run dev -w @game/server -- --port ${SERVER_PORT} --var RATE_LIMIT_SCALE:1000`,
      cwd: '../..',
      wait: { stdout: /Ready on/ },
      reuseExistingServer: false,
      timeout: 120_000,
      env: { WRANGLER_SEND_METRICS: 'false' },
    },
  ],
});
