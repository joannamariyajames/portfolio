import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import starter from '../../src/data/starter.json' with { type: 'json' }
import { expect, noSideScroll, test } from './helpers'

const PAGES = [['Home', '/'], ['Journey', '/journey'], ['Interests', '/interests'], ['Contact', '/contact']] as const
const NAME = /Joanna\s+Mariya\s+James/

const sky = (page: Page) => page.locator('.sky canvas')
const ready = (page: Page) => expect(sky(page)).toHaveAttribute('data-ready', 'true', { timeout: 15_000 })
const pixels = (page: Page) => sky(page).evaluate((c: HTMLCanvasElement) => c.toDataURL())
const pageScrolls = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight || window.scrollY !== 0)

test('landing page: name, about, skills and contact over moving flights', async ({ page }) => {
  await page.goto('/')
  await ready(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(NAME)
  await expect(page.getByRole('heading', { name: 'Say hi' })).toBeVisible()
  const linkedin = page.locator('.contact').getByRole('link', { name: /LinkedIn/ })
  await expect(linkedin).toHaveAttribute('href', starter.socials[0].url)
  await expect(linkedin).toHaveAttribute('target', '_blank')
  await expect(page.locator('.skill')).toHaveCount(starter.skills.length)
  await expect(page.locator('body')).not.toContainText(/fighter|NDA route|Air Force|Things I’ve built/i)
  expect(await pageScrolls(page)).toBe(false)

  const first = await pixels(page)
  await page.waitForTimeout(600)
  expect(await pixels(page)).not.toBe(first)
  await page.getByRole('button', { name: 'Pause flights' }).click()
  await page.waitForTimeout(200)
  const paused = await pixels(page)
  await page.waitForTimeout(600)
  expect(await pixels(page)).toBe(paused)
  await page.getByRole('button', { name: 'Play flights' }).click()
  await page.waitForTimeout(600)
  expect(await pixels(page)).not.toBe(paused)
})

// Scrolls with the wheel, as a visitor would, from either half of the screen.
for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 640], [1051, 700], [900, 700], [375, 667]]) {
  for (const side of [0.3, 0.8]) {
    test(`landing page scrolls to the end at ${width}x${height}, pointer at ${side * 100}%`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      const last = page.locator('.skills .bay').last().locator('.skill').last()
      await expect(last).toBeAttached()
      await page.waitForTimeout(1500)
      // The name is on screen before any scrolling.
      await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 0.9 })
      await page.mouse.move(width * side, height * 0.6)
      for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 400)
      await expect(last).toBeInViewport({ ratio: 1 })
      for (let i = 0; i < 20; i++) await page.mouse.wheel(0, -400)
      await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 })
    })
  }
}

test('flights appear on the landing page only', async ({ page }) => {
  for (const path of ['/journey', '/interests', '/contact', '/missing']) {
    await page.goto(path)
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.locator('canvas')).toHaveCount(0)
    await expect(page.locator('main')).not.toContainText(/flight|aircraft|aviation|plane|waypoint|route|radar/i)
  }
})

test('sidebar reaches every page and collapses', async ({ page }) => {
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Pages' })
  await expect(nav.getByRole('link')).toHaveCount(PAGES.length)
  for (const [name, path] of [...PAGES].reverse()) {
    await nav.getByRole('link', { name }).click()
    await expect(page).toHaveURL(new RegExp(`${path}$`))
    await expect(nav.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    await expect(page.locator('h1')).toHaveCount(1)
    expect(await pageScrolls(page)).toBe(false)
  }
  const rail = page.locator('.rail')
  const wide = (await rail.boundingBox())!.width
  await page.getByRole('button', { name: 'Collapse sidebar' }).click()
  await expect.poll(async () => (await rail.boundingBox())!.width).toBeLessThan(wide / 2)
  await page.reload()
  await page.getByRole('button', { name: 'Expand sidebar' }).click()
  await expect.poll(async () => (await rail.boundingBox())!.width).toBe(wide)
})

test('journey shows IronPulse and Interject with a detail view', async ({ page }) => {
  await page.goto('/journey')
  const items = page.locator('.block')
  await expect(items).toHaveCount(2)
  await expect(items.first()).toContainText('IronPulse')
  await page.getByRole('button', { name: /Oldest first/ }).click()
  await expect(items.first()).toContainText('Interject')
  await page.getByRole('button', { name: /Newest first/ }).click()
  await items.first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('IronPulse')
  await expect(page).toHaveURL(/milestone=/)
  await expect(dialog.getByRole('button', { name: 'Previous' })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Next' }).click()
  await expect(dialog).toContainText('Interject')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await page.goto(`/journey?milestone=${starter.timeline[1].id}`)
  await expect(page.getByRole('dialog')).toContainText('Interject')
})

test('skills legend highlights', async ({ page }) => {
  await page.goto('/')
  const box = page.locator('.skills')
  await box.getByRole('button', { name: 'Interested in', exact: true }).click()
  await expect(box.locator('.skill:not(.is-dim)')).toHaveCount(starter.skills.filter((s) => s.status === 'interest').length)
  await box.getByRole('button', { name: 'Everything' }).click()
  await expect(box.locator('.skill.is-dim')).toHaveCount(0)
  // Skills with nothing more to show are not dressed up as buttons.
  await expect(box.locator('button.skill')).toHaveCount(0)
})

test('interests show every published hobby', async ({ page }) => {
  await page.goto('/interests')
  await expect(page.locator('.tile')).toHaveCount(starter.hobbies.length)
  for (const hobby of starter.hobbies) await expect(page.getByRole('heading', { name: hobby.title })).toBeAttached()
})

test('contact page: LinkedIn, X and Instagram', async ({ page }) => {
  await page.goto('/contact')
  await expect(page.locator('.card')).toHaveCount(3)
  for (const [name, url] of [['LinkedIn', starter.socials[0].url], ['X \\(Twitter\\)', 'https://x.com/bananajoannana'], ['Instagram', 'https://www.instagram.com/joannamariyajames/']]) {
    const link = page.getByRole('link', { name: new RegExp(`^${name}`) })
    await expect(link).toHaveAttribute('href', url)
    await expect(link).toHaveAttribute('target', '_blank')
  }
})

test('routes: old links, 404 and admin notice', async ({ page }) => {
  for (const old of ['/projects/ironpulse']) {
    await page.goto(old)
    await expect(page).toHaveURL(/4310\/$/)
  }
  await page.goto('/nothing-here')
  await expect(page.getByRole('heading', { name: 'Oops, nothing here' })).toBeVisible()
  await page.getByRole('link', { name: 'Take me home' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(NAME)
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Backend not connected' })).toBeVisible()
  await page.getByRole('link', { name: 'Back to the site' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(NAME)
})

for (const [width, height] of [[320, 640], [375, 740], [768, 900], [861, 700], [1050, 768], [1051, 768], [1440, 900], [1920, 1080]]) {
  test(`layout holds at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const [, path] of PAGES) {
      await page.goto(path)
      await expect(page.locator('h1')).toBeVisible()
      await page.waitForTimeout(600)
      await noSideScroll(page)
      expect(await pageScrolls(page)).toBe(false)
      // Nothing inside the page is wider than the space it has.
      const spill = await page.locator('.home__words, .hello, .more, .page').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => `${e.className} ${e.scrollWidth}>${e.clientWidth}`))
      expect(spill).toEqual([])
    }
  })
}

test('long web addresses typed into content wrap on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  const long = `github:https://github.com/${'averylongusername'.repeat(4)}/repository`
  await page.goto('/journey')
  await page.locator('.block__summary').first().evaluate((el, text) => { el.textContent = text }, long)
  const outside = await page.locator('.block').first().evaluate((card) => {
    const summary = card.querySelector('.block__summary')!
    return summary.getBoundingClientRect().right > card.getBoundingClientRect().right + 1 || summary.scrollWidth > summary.clientWidth + 1
  })
  expect(outside).toBe(false)
  await page.locator('.block').first().click()
  await page.locator('.detail__body').evaluate((el, text) => { el.textContent = text }, long)
  expect(await page.locator('.dialog__panel').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
})

test.describe('touch phone', () => {
  test.use({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true })
  test('sidebar toggles as a drawer', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('navigation', { name: 'Pages' })).toHaveCount(0)
    const button = page.getByRole('button', { name: 'Menu' })
    await button.tap()
    const menu = page.getByRole('dialog', { name: 'Menu' })
    await expect(menu.getByRole('link')).toHaveCount(PAGES.length)
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(button).toBeFocused()
    for (const [name, path] of PAGES) {
      await button.tap()
      await page.getByRole('dialog').getByRole('link', { name }).tap()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page).toHaveURL(new RegExp(`${path}$`))
    }
  })
  test('controls are at least 44px tall', async ({ page }) => {
    await page.goto('/')
    const small = await page.locator('button:visible, select:visible').evaluateAll((els) =>
      els.filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => `${e.textContent} ${e.getBoundingClientRect().height}`))
    expect(small).toEqual([])
  })
})

test('keyboard users get a skip link and visible focus', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('h1')).toBeVisible()
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Tab')
  expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).toBe('solid')
})

test('reduced motion: flights start paused and can be played', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await ready(page)
  await page.waitForTimeout(800)
  const still = await pixels(page)
  await page.waitForTimeout(700)
  expect(await pixels(page)).toBe(still)
  await page.getByRole('button', { name: 'Play flights' }).click()
  await page.waitForTimeout(600)
  expect(await pixels(page)).not.toBe(still)
})

for (const [label, path, width] of [['home', '/', 1440], ['home on a phone', '/', 375], ['journey', '/journey', 1440], ['interests', '/interests', 1100], ['contact', '/contact', 1440], ['contact on a phone', '/contact', 375], ['not found', '/missing', 1440], ['admin notice', '/admin', 1440]] as const) {
  test(`accessibility scan: ${label}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(path)
    await expect(page.locator('h1').first()).toBeVisible()
    await page.waitForTimeout(900)
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 4).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`) }))).toEqual([])
  })
}
