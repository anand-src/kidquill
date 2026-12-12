import { defineConfig } from '@playwright/test'

const build = 'artifacts/phase7/cloud-build'

export default defineConfig({
  testDir: 'tests/cloud-browser',
  outputDir: 'artifacts/phase7/cloud-test-results',
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'artifacts/test-reports/cloud-browser.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:4181',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE },
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `vite build --outDir ${build} && vite preview --outDir ${build} --host 127.0.0.1 --port 4181 --strictPort`,
    url: 'http://127.0.0.1:4181',
    env: {
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_isolated-test-only',
      VITE_SUPABASE_GOOGLE_ENABLED: 'true',
    },
  },
})
