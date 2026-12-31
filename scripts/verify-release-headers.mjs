import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { chromium } from '@playwright/test'

const root = resolve(process.env.KIDQUILL_RELEASE_BUILD_DIR ?? 'dist')
const port = Number(process.env.KIDQUILL_RELEASE_PORT ?? 4199)
const config = JSON.parse(await readFile('vercel.json', 'utf8'))
const expected = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'strict-transport-security': 'max-age=31536000; includeSubDomains; preload',
  'content-security-policy': "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' https://accounts.google.com; style-src 'self' 'unsafe-inline' https://accounts.google.com; img-src 'self' data: blob: https://accounts.google.com; font-src 'self' https://fonts.gstatic.com; frame-src https://accounts.google.com; connect-src 'self' https://xjnjusihusezvrkskvle.supabase.co wss://xjnjusihusezvrkskvle.supabase.co https://accounts.google.com; worker-src 'self'; manifest-src 'self'",
}
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
}

function headersFor(pathname) {
  const headers = {}
  const match = source => new RegExp(`^${source.split('(.*)')
    .map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.*)')}$`).test(pathname)
  for (const rule of config.headers) {
    const source = rule.source
    const matches = source === '/index.html' ? pathname === '/index.html'
      : source === '/sw.js' ? pathname === '/sw.js'
        : match(source)
    if (matches) for (const { key, value } of rule.headers) headers[key.toLowerCase()] = value
  }
  return headers
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`)
    let pathname = decodeURIComponent(url.pathname)
    if (pathname === '/') pathname = '/index.html'
    const rewrite = config.rewrites.find(({ source }) => {
      const prefix = source.endsWith('/:path*') ? source.slice(0, -'/:path*'.length) : undefined
      return pathname === source || (prefix && (pathname === prefix || pathname.startsWith(`${prefix}/`)))
    })
    pathname = rewrite?.destination ?? pathname
    const file = resolve(join(root, normalize(pathname)))
    if (!file.startsWith(root)) { response.writeHead(403).end(); return }
    const info = await stat(file).catch(() => null)
    if (!info?.isFile()) { response.writeHead(404).end(); return }
    const target = file
    const body = await readFile(target)
    const headers = headersFor(target === resolve(join(root, 'index.html')) ? '/index.html' : pathname)
    headers['content-type'] = types[extname(target)] ?? 'application/octet-stream'
    response.writeHead(200, headers).end(body)
  } catch (error) {
    response.writeHead(500).end(String(error))
  }
})

await new Promise(done => server.listen(port, '127.0.0.1', done))
const base = `http://127.0.0.1:${port}`
const failures = []
const checks = {}

try {
  for (const [name, value] of Object.entries(expected)) {
    const response = await fetch(`${base}/`)
    const actual = response.headers.get(name)
    if (actual !== value) failures.push(`Root header ${name} was ${JSON.stringify(actual)}`)
  }
  const sw = await fetch(`${base}/sw.js`)
  if (sw.headers.get('cache-control') !== 'no-cache, no-store, must-revalidate') failures.push('sw.js is not no-cache')
  const html = await (await fetch(`${base}/`)).text()
  // Vite emits absolute asset URLs with `base: '/'`; tolerate a relative base too.
  const asset = html.match(/(?:src|href)="(?:\.?\/)(assets\/[^"]+\.(?:js|css))"/)?.[1]
  if (!asset) failures.push('Built index.html did not reference a bundled asset')
  else {
    const cache = (await fetch(`${base}/${asset}`)).headers.get('cache-control')
    if (cache !== 'public, max-age=31536000, immutable') failures.push(`${asset} is not immutable-cacheable`)
  }

  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome' })
  const context = await browser.newContext({ serviceWorkers: 'block' })
  await context.route('https://*.supabase.co/rest/v1/**', route => route.fulfill({ json: [] }))
  const page = await context.newPage()
  const errors = []
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', error => errors.push(error.message))
  page.on('requestfailed', request => errors.push(`${request.method()} ${request.url()} ${request.failure()?.errorText ?? ''}`))

  const routes = [
    ['/', 'Welcome to Kidquill'],
    ['/#/practice', 'Practice'],
    ['/#/practice/c', 'Topics in C Programming'],
    ['/#/practice/python', 'Topics in Python Programming'],
    ['/#/settings', 'Settings'],
    ['/#/library', 'Quiz library'],
    ['/sign-in', 'Welcome back'],
    ['/sign-up', 'Create your account'],
    ['/verify-email', 'Verify your email'],
    ['/forgot-password', 'Reset your password'],
    ['/reset-password', 'This reset link is invalid or expired'],
    ['/auth/callback?kidquill_auth=oauth&error_code=access_denied', 'Sign-in link unavailable'],
    ['/auth/callback?kidquill_auth=oauth&workspace=studio&error_code=access_denied', 'Sign-in link unavailable'],
  ]
  for (const [path, heading] of routes) {
    await page.goto(`${base}${path}`)
    await page.getByRole('heading', { name: heading, exact: false }).first().waitFor({ timeout: 10_000 })
    // The route heading can paint before its lazy imports finish. Navigating
    // away then cancels those requests and masks real asset failures.
    if (path === '/#/library') await page.getByText('No quizzes are currently published.').waitFor({ timeout: 10_000 })
    if (path.startsWith('/auth/callback')) await page.waitForLoadState('networkidle', { timeout: 10_000 })
    checks[path] = true
  }
  await page.goto(`${base}/#/learn/c/lesson/program-structure`)
  await page.waitForURL(`${base}/#/practice/c/fundamentals`)
  if (await page.getByRole('link', { name: 'Learn', exact: true }).count()) failures.push('Lesson navigation is still visible')
  await page.goto(`${base}/#/settings`)
  const privacy = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Privacy', exact: true }) })
  const settings = await privacy.innerText()
  if (!/Guest progress stays in this browser/.test(settings)) failures.push('Privacy guidance is missing from Settings')
  if (!/delete your account/i.test(settings)) failures.push('Account deletion guidance is missing from Settings')
  if (errors.length) failures.push(`Browser errors: ${errors.join(' | ')}`)

  await browser.close()
} finally {
  await new Promise(done => server.close(done))
}

console.log(JSON.stringify({ base, checks, failures }, null, 2))
if (failures.length) process.exitCode = 1
