import { readFile, stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { bundledCatalog } from '../src/features/studio/engine/catalog'
import { documentSchema, identity, validateDocument } from '../src/features/studio/engine/content'

const path = process.argv[2]
if (!path) throw new Error('Usage: npm run content:check-release -- path/to/kidquill-publication.json')
if ((await stat(path)).size > 2_000_000) throw new Error('Release is too large.')
const bytes = await readFile(path)
const format = z.object({
  version: z.literal(1), delivery: z.literal('build-time'),
  approved: z.array(z.object({
    version: z.number().int().positive(), document: documentSchema, reviewedAt: z.string().datetime({ offset: true }),
    reviewEvidence: z.string().trim().min(12).max(2000),
  }).strict()).min(1).max(340),
}).strict()
const release = format.parse(JSON.parse(bytes.toString('utf8')))
const baseline = await bundledCatalog()
const identities = release.approved.map(item => identity(item.document))
if (new Set(identities).size !== identities.length) throw new Error('Release has duplicate content identities.')
const catalog = [...release.approved.map(item => item.document), ...baseline.filter(doc => !identities.includes(identity(doc)))]
const problems: string[] = []
const checks = new Set<string>()
for (const item of release.approved) {
  const doc = item.document
  const prior = baseline.find(row => identity(row) === identity(doc))
  const validation = validateDocument(doc, catalog)
  problems.push(...validation.errors.map(error => `${identity(doc)}: ${error}`))
  if (prior && item.version < 2) problems.push(`${identity(doc)}: A historical identifier needs a newer approved version.`)
  if (doc.kind === 'question') {
    if (doc.data.question.version !== item.version) problems.push(`${identity(doc)}: Mismatched question and approval versions.`)
    if (doc.data.question.language !== 'c') problems.push(`${identity(doc)}: Phase 5 does not publish new languages.`)
    if (doc.data.question.type === 'output' && doc.data.verification?.method !== 'gcc-c17') problems.push(`${identity(doc)}: Missing controlled GCC C17 evidence.`)
    if (prior) checks.add('Retain the old question-version content and key before integrating any replacements.')
  }
  if (doc.kind === 'set' && prior) checks.add('Keep the existing ordered set registered and add the new order separately.')
  if (doc.kind === 'topic' && doc.data.language !== 'c' || doc.kind === 'language' && doc.id !== 'c' ||
    doc.kind === 'lesson' && doc.data.language !== 'c') problems.push(`${identity(doc)}: Phase 5 does not publish new languages.`)
}
if (problems.length) throw new Error(problems.join('\n'))
console.log(JSON.stringify({
  sha256: createHash('sha256').update(bytes).digest('hex'),
  validatedDocuments: release.approved.length,
  releaseReviews: [...checks, 'Complete the manual content, historical grading and offline build review. The checker did not publish or execute code.'],
}, null, 2))
