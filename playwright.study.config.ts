import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/assistance-browser',
  workers: 1,
  outputDir: 'artifacts/phase7/browser',
  reporter: [['list'], ['json', { outputFile: 'artifacts/phase7/browser.json' }]],
  use: { baseURL: 'http://127.0.0.1:4189', serviceWorkers: 'block' },
  projects: [
    { name: 'Chrome', use: { browserName: 'chromium', channel: 'chrome' } },
    { name: 'Edge', use: { browserName: 'chromium', channel: 'msedge' } },
    { name: 'Firefox', use: { browserName: 'firefox' } },
    { name: 'WebKit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4189 --strictPort',
    url: 'http://127.0.0.1:4189/',
    env: {
      VITE_SUPABASE_URL: ' ', VITE_SUPABASE_PUBLISHABLE_KEY: ' ', VITE_KIDQUILL_EVIDENCE_SYNC: 'false',
    },
  },
})
