import { expect, test as base, type Page } from '@playwright/test'

/** Every test fails on a page error, console error or failed request it didn't ask for. */
export const test = base.extend<{ allowedErrors: RegExp | null; problems: void }>({
  allowedErrors: [null, { option: true }],
  problems: [async ({ page, allowedErrors }, use) => {
    const found: string[] = []
    page.on('pageerror', (e) => found.push(`pageerror: ${e.message}`))
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') found.push(`${m.type()}: ${m.text()}`) })
    page.on('response', (r) => { if (r.status() >= 400) found.push(`${r.status()} ${r.url()}`) })
    await use()
    expect(found.filter((f) => !allowedErrors?.test(f))).toEqual([])
  }, { auto: true }],
})

export { expect }

export const noSideScroll = async (page: Page) => {
  const sizes = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, window: window.innerWidth }))
  expect(sizes.content, `horizontal overflow on ${page.url()}`).toBeLessThanOrEqual(sizes.window)
  expect(sizes.window).toBe(page.viewportSize()!.width)
}

/** Scrolls through the page so every scroll reveal has run, then waits for them. */
export const revealAll = async (page: Page) => {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 300) {
      window.scrollTo({ top: y, behavior: 'instant' })
      await new Promise((r) => setTimeout(r, 25))
    }
  })
  await page.waitForTimeout(1500)
}
