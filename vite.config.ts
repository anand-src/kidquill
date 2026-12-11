import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export default defineConfig({
  base: '/',
  plugins: [react(), tailwind(), {
    name: 'codequiz-offline',
    apply: 'build',
    async writeBundle({ dir = 'dist' }) {
      const files = [
        'index.html', 'manifest.webmanifest', 'icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
        ...(await readdir(join(dir, 'assets'))).filter(file => !/^(Studio(?:QuizPreview)?|AdminLogin|spreadsheet)-.*\.(js|css)$/.test(file)).map(file => `assets/${file}`),
      ].sort()
      const hash = createHash('sha256')
      for (const file of files) hash.update(await readFile(join(dir, file)))
      const worker = await readFile('src/app/worker.js', 'utf8')
      hash.update(worker)
      await writeFile(join(dir, 'sw.js'), `const cacheName = 'codequiz-${hash.digest('hex').slice(0, 16)}';\nconst assets = ${JSON.stringify(files)};\n${worker}`)
    },
  }],
})
