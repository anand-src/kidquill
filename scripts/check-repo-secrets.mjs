import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, extname, join } from 'node:path'

const text = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.json', '.md', '.txt', '.html', '.css',
  '.sql', '.toml', '.yaml', '.yml', '.env', '.example', '.config', '.csv', '.ps1', '.sh'])
const skip = new Set(['node_modules', 'dist', '.git', 'test-results', 'playwright-report', 'coverage',
  '.vercel', 'checkpoint', '.temp', '.branches'])

function fromGit() {
  try {
    return execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
    }).split('\0').filter(Boolean)
  } catch {
    return null
  }
}

function walk(directory, files = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue
    const path = join(directory, entry.name)
    if (entry.isDirectory()) walk(path, files)
    // Without a repository, local environment files are already excluded by
    // .gitignore and are not part of the intended commit.
    else if (!/^\.env(?:\.|$)/.test(entry.name) || entry.name === '.env.example') files.push(path)
  }
  return files
}

const files = fromGit() ?? walk('.')
const patterns = [
  { name: 'Supabase secret key', test: source => /\bsb_secret_[A-Za-z0-9_-]{20,}\b/.test(source) },
  { name: 'Private key block', test: source => /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/.test(source) },
  { name: 'Database URL with password', test: source => /\bpostgres(?:ql)?:\/\/[^\s:/@]+:[^\s@/]{6,}@/.test(source) },
  { name: 'Server-only Supabase setting', test: source => /\bSUPABASE_(?:SERVICE_ROLE_KEY|SECRET_KEY)\s*=\s*[^\s#]{20,}/.test(source) },
  { name: 'SMTP password setting', test: source => /\bSMTP_(?:PASS|PASSWORD)\s*=\s*[^\s#]{8,}/.test(source) },
  { name: 'Google OAuth client secret', test: source => /\bGOCSPX-[\w-]{20,}\b/.test(source) },
  { name: 'Email provider API key', test: source => /\b(?:RESEND_API_KEY|BREVO_API_KEY|SENDGRID_API_KEY|MAILGUN_API_KEY)\s*=\s*(?:re_|xkeysib-|SG\.|key-)[A-Za-z0-9_-]{16,}/.test(source) },
]
const known = Object.entries(process.env)
  .filter(([name, value]) => /^(?:SUPABASE_(?:SERVICE_ROLE_KEY|SECRET_KEY)|DATABASE_URL|SMTP_PASS(?:WORD)?|RESEND_API_KEY|BREVO_API_KEY|GOOGLE_(?:OAUTH_)?CLIENT_SECRET)$/.test(name) && value?.length >= 20)
  .map(([, value]) => value)

const findings = []
let scanned = 0
for (const file of files) {
  if (basename(file).startsWith('.env') && basename(file) !== '.env.example') {
    findings.push({ path: file, pattern: 'Private environment file' })
    continue
  }
  if (!text.has(extname(file).toLowerCase())) continue
  const size = statSync(file).size
  if (size > 2_000_000) continue
  const source = readFileSync(file, 'utf8')
  scanned++
  for (const pattern of patterns) {
    if (pattern.test(source)) findings.push({ path: file, pattern: pattern.name })
  }
  for (const match of source.matchAll(/\beyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+\b/g)) {
    try {
      const claims = JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8'))
      if (['service_role', 'supabase_admin', 'postgres'].includes(claims?.role)) {
        findings.push({ path: file, pattern: 'Privileged Supabase JWT' })
      }
    } catch { /* Not a decodable JWT payload. */ }
  }
  if (known.some(secret => source.includes(secret))) {
    findings.push({ path: file, pattern: 'Configured server-only credential' })
  }
}

console.log(JSON.stringify({ scanned, findings }, null, 2))
if (findings.length) process.exitCode = 1
