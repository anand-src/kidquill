import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
import { gzipSync } from 'node:zlib'

const base = new URL(process.env.CODEQUIZ_AUDIT_URL ?? 'http://127.0.0.1:4177/')
const build = process.env.CODEQUIZ_BUILD_DIR ?? 'dist'
const out = process.env.CODEQUIZ_METRICS_DIR ?? 'artifacts/phase4/final'
const project = new URL(process.env.VITE_SUPABASE_URL ?? parseEnv(readFileSync('.env.local', 'utf8')).VITE_SUPABASE_URL)
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE })
const report = {
  browser: browser.version(), url: base.origin,
  method: 'Configured production preview, cold guest and fixture sign-in through the first mocked learning-data pull; service workers blocked',
  profiles: {},
}

try {
  for (const signedIn of [false, true]) {
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } })
    const scriptPaths = new Set()
    let pulls = 0
    await context.route('**/*', async route => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.origin === base.origin) {
        if (request.resourceType() === 'script') scriptPaths.add(url.pathname)
        return route.continue()
      }
      if (url.origin !== project.origin) return route.abort()
      const headers = {
        'access-control-allow-origin': base.origin,
        'access-control-allow-headers': request.headers()['access-control-request-headers'] ?? '*',
        'access-control-allow-methods': 'GET,OPTIONS',
      }
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      if (url.pathname === '/rest/v1/kidquill_learning') {
        pulls++
        return route.fulfill({ json: [], headers })
      }
      return route.fulfill({ status: 404, json: { message: 'Unused fixture endpoint' }, headers })
    })
    if (signedIn) {
      const id = '00000000-0000-4000-8000-000000000001'
      const expiresAt = Math.floor(Date.now() / 1000) + 3600
      const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
      const session = {
        access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: id, aud: 'authenticated', exp: expiresAt })}.fixture`,
        refresh_token: 'fixture-only', expires_at: expiresAt, token_type: 'bearer',
        user: { id, aud: 'authenticated', role: 'authenticated', email: 'fixture@example.test', app_metadata: {}, user_metadata: {} },
      }
      await context.addInitScript(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), {
        key: `kidquill.auth.${project.host}`, value: session,
      })
    }
    const page = await context.newPage()
    const pull = signedIn ? page.waitForResponse(response => new URL(response.url()).pathname === '/rest/v1/kidquill_learning' && response.ok()) : undefined
    await page.goto(base.href)
    await page.getByRole('heading', { name: 'Build your coding skills.' }).waitFor()
    await pull
    await page.waitForLoadState('networkidle')
    const assets = [...scriptPaths].sort().map(path => ({ path, gzipBytes: gzipSync(readFileSync(join(build, path))).length }))
    report.profiles[signedIn ? 'signedIn' : 'guest'] = {
      assets, mockedLearningPulls: pulls, totalJavaScriptGzipBytes: assets.reduce((sum, item) => sum + item.gzipBytes, 0),
    }
    await context.close()
  }
} finally { await browser.close() }
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'startup-js.json'), `${JSON.stringify(report, null, 2)}\n`)
console.log(JSON.stringify(report, null, 2))
