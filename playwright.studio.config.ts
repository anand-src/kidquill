import { defineConfig } from '@playwright/test'

const port = process.env.KIDQUILL_STUDIO_TEST_PORT ?? '4182'
const baseURL = `http://127.0.0.1:${port}`
const build = 'artifacts/phase7/studio-build'

// Firefox and WebKit refuse well-known non-web ports (e.g. 4190 is ManageSieve) with
// "This address is restricted". Fail early with a useful message instead of a browser timeout.
const restricted = Number(port) < 1024 || [2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6697, 10080].includes(Number(port))
if (restricted) throw new Error(`KIDQUILL_STUDIO_TEST_PORT=${port} is blocked by Firefox/WebKit. Choose an unrestricted port such as 4191.`)

export default defineConfig({
  testDir: 'tests/studio-browser',
  outputDir: 'artifacts/phase7/studio-test-results',
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'artifacts/phase7/studio-browser.json' }]],
  projects: [
    { name: 'Chrome', use: { browserName: 'chromium', channel: 'chrome' } },
    { name: 'Edge', use: { browserName: 'chromium', channel: 'msedge' } },
    { name: 'Firefox', use: { browserName: 'firefox' } },
    { name: 'WebKit', use: { browserName: 'webkit' } },
  ],
  use: {
    baseURL,
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `vite build --outDir ${build} && vite preview --outDir ${build} --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    env: {
      VITE_SUPABASE_URL: 'http://127.0.0.1:54322',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_isolated-studio-only',
      VITE_SUPABASE_GOOGLE_ENABLED: 'false',
      VITE_KIDQUILL_EVIDENCE_SYNC: 'true',
    },
  },
})
