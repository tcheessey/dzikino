import { defineConfig } from '@playwright/test';

const port = '43000';
const origin = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  use: { baseURL: origin },
  projects: [
    { name: 'chrome', use: { browserName: 'chromium', channel: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
  ],
  webServer: {
    command: 'pnpm build && pnpm --filter @dzikino/api start',
    env: { PORT: port },
    url: origin + '/api/health',
  },
});
