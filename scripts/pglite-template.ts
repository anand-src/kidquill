import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'

const migrationFolder = 'supabase/migrations'
let fingerprint: string | undefined

/** Hash of every migration name and body, so a changed migration rebuilds the template. */
export async function migrationFingerprint(): Promise<string> {
  if (fingerprint) return fingerprint
  const hash = createHash('sha256')
  for (const file of (await readdir(migrationFolder)).filter(name => name.endsWith('.sql')).sort()) {
    hash.update(file)
    hash.update(await readFile(`${migrationFolder}/${file}`))
  }
  fingerprint = hash.digest('hex').slice(0, 20)
  return fingerprint
}

export async function templatePath(): Promise<string> {
  return join(tmpdir(), `kidquill-pglite-${await migrationFingerprint()}.tar.gz`)
}

/** The pre-migrated data directory, or undefined when global setup has not run. */
export async function readTemplate(): Promise<Blob | undefined> {
  try { return new Blob([await readFile(await templatePath())]) } catch { return undefined }
}

export async function writeTemplate(database: PGlite): Promise<void> {
  const dump = await database.dumpDataDir('gzip')
  await writeFile(await templatePath(), Buffer.from(await dump.arrayBuffer()))
}
