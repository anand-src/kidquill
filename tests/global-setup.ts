import { createPgliteTemplate } from '../scripts/isolated-postgres'
import { readTemplate } from '../scripts/pglite-template'

/**
 * Build the migrated PGlite data directory once per run (and reuse it until a
 * migration changes). Each test file then loads a fresh copy instead of
 * replaying every migration in parallel and starving the other workers.
 */
export async function setup() {
  try {
    if (!(await readTemplate())) await createPgliteTemplate()
  } catch {
    // The template is an optimization; openIsolatedPostgres() falls back to
    // replaying the real migrations, so a cache failure must not fail tests.
  }
}
