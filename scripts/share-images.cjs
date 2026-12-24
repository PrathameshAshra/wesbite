// Run by hand (`node scripts/share-images.cjs`) when a case study or side quest is added or its
// copy changes. Draws the link-preview card for each page into public/og/ and the PNG app icons
// from public/favicon.svg. The results are committed; the build only checks they exist.
// Needs Playwright with Chromium, which is not a dependency of the site: `npm i --no-save playwright`.
const { chromium } = require('playwright')
const { mkdirSync, readFileSync, writeFileSync, rmSync } = require('node:fs')
const { pathToFileURL } = require('node:url')
const path = require('node:path')

const ROOT = path.join(__dirname, '..')
const file = (p) => pathToFileURL(path.join(ROOT, p)).href
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const card = ({ eyebrow, title, line, accent }, sig) => `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Anton; src: url(${file('public/fonts/anton-latin-400.woff2')}); }
@font-face { font-family: Inter; font-weight: 100 900; src: url(${file('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')}); }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; padding: 64px 72px; display: flex; flex-direction: column; color: #fff; font-family: Inter;
  background: radial-gradient(50% 70% at 100% 0%, ${accent}66, transparent 70%), linear-gradient(#04060e, #0a1c40 60%, #0e2d5c); }
.eyebrow { font-size: 24px; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; color: ${accent}; }
h1 { font-family: Anton; font-weight: 400; font-size: 120px; line-height: 0.98; text-transform: uppercase; margin-top: 16px; white-space: nowrap; }
p.line { font-size: 32px; line-height: 1.3; margin-top: 24px; max-width: 28em; color: rgba(255,255,255,0.86);
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
footer { margin-top: auto; display: flex; align-items: flex-end; justify-content: space-between; font-size: 24px; color: rgba(255,255,255,0.8); }
svg { width: 300px; display: block; }
</style><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1><p class="line">${esc(line)}</p><footer>${sig}<span>prathameshashra.com</span></footer>`

async function main() {
  const { work, sideQuests } = await import('../src/content.ts')
  const { signature } = await import('../src/signature.ts')
  const sig = `<svg viewBox="${signature.viewBox}">${signature.letters.map((d) => `<path d="${d}" fill="#fff"/>`).join('')}</svg>`
  const cards = [
    ...work.map((w) => ({ id: w.id, eyebrow: w.eyebrow, title: w.name, line: w.oneLiner, accent: w.accent })),
    ...sideQuests.map((q) => ({ id: q.id, eyebrow: `Side quest · ${q.status}`, title: q.name, line: q.blurb, accent: q.accent })),
  ]
  mkdirSync(path.join(ROOT, 'public/og'), { recursive: true })
  const tmp = path.join(ROOT, 'public/og/.card.html')
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  for (const c of cards) {
    // Loaded from a file, not setContent: a blank page may not read the local font files.
    writeFileSync(tmp, card(c, sig))
    await page.goto(pathToFileURL(tmp).href)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: path.join(ROOT, `public/og/${c.id}.jpg`), type: 'jpeg', quality: 86 })
  }
  rmSync(tmp)
  const icon = readFileSync(path.join(ROOT, 'public/favicon.svg'), 'utf8')
  for (const [name, size] of [['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512]]) {
    await page.setViewportSize({ width: size, height: size })
    // Apple rounds the corners itself, so its icon is a full square.
    await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${name === 'apple-touch-icon' ? icon.replace(' rx="14"', '') : icon}`)
    await page.screenshot({ path: path.join(ROOT, `public/${name}.png`), omitBackground: true })
  }
  await browser.close()
  console.log(`share-images: ${cards.length} cards, 3 icons`)
}

main()
