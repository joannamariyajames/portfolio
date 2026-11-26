// Frame-rate check of the map: node tests/support/perf.mjs http://localhost:4310
import { chromium } from '@playwright/test'

const base = process.argv[2]
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
await page.goto(base + '/contact')
await page.waitForSelector('canvas[data-ready=true]')
await page.waitForTimeout(1000)
const sample = (label) => page.evaluate(() => new Promise((done) => {
  const gaps = []
  let last = performance.now()
  const start = last
  const tick = (now) => {
    gaps.push(now - last)
    last = now
    if (now - start < 2500) requestAnimationFrame(tick)
    else { gaps.sort((a, b) => a - b); done({ fps: Math.round(gaps.length / 2.5), p95ms: Math.round(gaps[Math.floor(gaps.length * 0.95)]), worstms: Math.round(gaps.at(-1)) }) }
  }
  requestAnimationFrame(tick)
})).then((r) => console.log(label.padEnd(14), JSON.stringify(r)))

await sample('idle traffic')
const running = sample('page changes')
for (const name of ['About me', 'Journey', 'About me', 'Contact']) {
  await page.getByRole('navigation', { name: 'Pages' }).getByRole('link', { name }).click()
  await page.waitForTimeout(450)
}
await running
const dragging = sample('dragging')
await page.mouse.move(1000, 400)
await page.mouse.down()
for (let i = 0; i < 40; i++) await page.mouse.move(1000 - i * 5, 400 + i * 2)
await page.mouse.up()
await dragging
await browser.close()
