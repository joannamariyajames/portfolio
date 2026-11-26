// Smoke test of a deployed site: node tests/support/live-check.mjs https://your-site
import { chromium } from '@playwright/test'

const base = process.argv[2]
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' })
let failures = 0
const report = (ok, text) => { if (!ok) failures++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`) }

for (const [width, height] of [[1440, 900], [375, 740]]) {
  const page = await browser.newPage({ viewport: { width, height } })
  const problems = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
  for (const [path, heading] of [['/', 'Joanna'], ['/journey', 'The story'], ['/interests', 'Away from'], ['/missing', 'Oops'], ['/admin', 'Sign in']]) {
    await page.goto(base + path, { waitUntil: 'networkidle' })
    const text = await page.locator('h1').first().textContent()
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    const old = /fighter|NDA route|Air Force/i.test(await page.locator('body').innerText())
    report(text.includes(heading) && !wide && !old, `${width}px ${path} "${text.slice(0, 40)}"`)
  }
  await page.goto(base, { waitUntil: 'networkidle' })
  const map = await page.waitForSelector('canvas[data-ready=true]', { timeout: 15_000 }).then(() => true, () => false)
  report(map, `${width}px map loaded`)
  if (problems.length) { failures++; console.log(problems) }
  await page.close()
}
await browser.close()
console.log(failures ? `${failures} failure(s)` : 'Live site passed')
process.exit(failures ? 1 : 0)
