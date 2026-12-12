import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.argv[2] ?? 'dist'
function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? files(path) : /\.(?:[cm]?js|json|html|css|map|webmanifest)$/i.test(path) ? [path] : []
  })
}
const assets = files(root)
if (!assets.some(file => /\.(?:[cm]?js)$/i.test(file))) throw new Error('No built JavaScript was found.')
const findings = []
const knownSecrets = Object.entries(process.env)
  .filter(([name, value]) => /^(?:VITE_)?(?:SUPABASE_(?:SERVICE_ROLE_KEY|SECRET_KEY)|GOOGLE_(?:OAUTH_)?CLIENT_SECRET|SMTP_PASS(?:WORD)?)$/.test(name) && value?.length >= 20)
  .map(([, value]) => value)
for (const path of assets) {
  const source = readFileSync(path, 'utf8')
  if (/\bsb_secret_[\w-]{20,}\b/.test(source)) findings.push({ path, pattern: 'Supabase secret key' })
  if (/\bGOCSPX-[\w-]{20,}\b/.test(source)) findings.push({ path, pattern: 'Google OAuth client secret' })
  if (knownSecrets.some(secret => source.includes(secret))) findings.push({ path, pattern: 'Configured server-only credential' })
  for (const match of source.matchAll(/\beyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+\b/g)) {
    let claims
    try { claims = JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8')) }
    catch { continue }
    if (['service_role', 'supabase_admin', 'postgres'].includes(claims?.role)) findings.push({ path, pattern: 'Privileged Supabase JWT' })
  }
}
console.log(JSON.stringify({ build: root, scannedAssets: assets.length, findings }, null, 2))
if (findings.length) process.exitCode = 1
