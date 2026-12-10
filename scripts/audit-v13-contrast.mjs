import { chromium } from '@playwright/test'
const browser = await chromium.launch()
function check() {
  const parse = value => {
    const match = value.match(/rgba?\(([^)]+)\)/)
    if (!match) return null
    const parts = match[1].split(/[ ,/]+/).filter(Boolean).map(Number)
    return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 }
  }
  const lum = ({ r, g, b }) => {
    const c = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b)
  }
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
  const flat = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 })
  const failures = []
  for (const el of document.querySelectorAll('.pv *')) {
    if (!(el instanceof HTMLElement)) continue
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) continue
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none') continue
    const text = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('')
    if (!text) continue
    let bg = null, node = el
    while (node && !bg) {
      const candidate = parse(getComputedStyle(node).backgroundColor)
      if (candidate && candidate.a > 0) bg = candidate
      node = node.parentElement
    }
    if (!bg) bg = { r: 255, g: 255, b: 255, a: 1 }
    const fg = parse(cs.color)
    if (!fg) continue
    const value = ratio(flat(fg, bg), bg)
    const size = parseFloat(cs.fontSize)
    const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700)
    if (value < (large ? 3 : 4.5)) failures.push(`"${text.slice(0, 34)}" ${value.toFixed(2)}`)
  }
  return failures
}
for (const theme of ['light', 'dark']) {
  for (const surface of ['header', 'menu', 'type', 'buttons', 'glass', 'courses', 'lesson']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    await page.goto(`http://127.0.0.1:5173/#/__v13/${surface}?chrome=0&theme=${theme}`)
    await page.waitForSelector('.pv')
    const failures = await page.evaluate(check)
    console.log(`${theme}/${surface}: ${failures.length ? 'FAIL ' + failures.slice(0, 3).join(' ; ') : 'AA pass'}`)
    await page.close()
  }
}
await browser.close()
