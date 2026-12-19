import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export default defineConfig({
  base: '/',
  plugins: [react(), tailwind(), {
    name: 'font-preloads',
    // Preload the locally hosted WOFF2 faces using their hashed build names so
    // text does not swap metrics after first paint.
    transformIndexHtml(html, context) {
      if (!context.bundle) return html
      const fonts = Object.keys(context.bundle).filter(file => /\/dm-sans-variable-latin-.*\.woff2$/.test(file))
      return {
        html,
        tags: fonts.map(file => ({
          tag: 'link',
          attrs: { rel: 'preload', href: `/${file}`, as: 'font', type: 'font/woff2', crossorigin: '' },
          injectTo: 'head-prepend' as const,
        })),
      }
    },
  }, {
    name: 'inline-critical-css',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(html, context) {
      if (!context.bundle) return html
      const cssFile = Object.keys(context.bundle).find(file => file.endsWith('.css') && html.includes(`/${file}`))
      const asset = cssFile ? context.bundle[cssFile] : undefined
      if (!cssFile || !asset || asset.type !== 'asset') return html
      const escaped = cssFile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const link = new RegExp(`<link rel="stylesheet"[^>]*href="/${escaped}"[^>]*>`)
      if (!link.test(html)) return html
      // Keep the CSS asset emitted for lazily imported routes, but remove the
      // render-blocking request from the document itself.
      return html.replace(link, `<style>${String(asset.source)}</style>`)
    },
  }, {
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
