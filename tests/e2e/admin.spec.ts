import AxeBuilder from '@axe-core/playwright'
import { Buffer } from 'node:buffer'
import type { Page } from '@playwright/test'
import { ADMIN, VISITOR } from '../support/database.mjs'
import { expect, noSideScroll, test } from './helpers'

const API = 'http://localhost:54399'
const KEY = { apikey: 'test-anon-key', authorization: 'Bearer test-anon-key' }

const files = async (page: Page) => (await (await page.request.get(`${API}/__test/files`)).json()) as string[]

/** A genuine PNG drawn by the browser. */
async function png(page: Page, name: string, color = '#e8671c') {
  const data = await page.evaluate((fill) => {
    const c = document.createElement('canvas')
    c.width = 3000
    c.height = 2000
    const x = c.getContext('2d')!
    x.fillStyle = fill
    x.fillRect(0, 0, 3000, 2000)
    return c.toDataURL('image/png').split(',')[1]
  }, color)
  return { name, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') }
}

async function signIn(page: Page, user = ADMIN) {
  await page.goto('/admin/login')
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password').fill(user.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

const toast = (page: Page, text: string | RegExp) => expect(page.locator('.toast', { hasText: text }).last()).toBeVisible()
const nav = (page: Page, name: string) => page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name }).click()
const addTag = async (page: Page, label: string, value: string) => {
  await page.getByLabel(label, { exact: true }).fill(value)
  await page.getByLabel(label, { exact: true }).press('Enter')
}

test.describe.configure({ mode: 'serial' })
test.beforeAll(async ({ request }) => { await request.get(`${API}/__test/reset`) })

test('signed-out visitors are sent to the login page from every admin route', async ({ page }) => {
  for (const path of ['/admin', '/admin/timeline', '/admin/skills', '/admin/hobbies', '/admin/profile', '/admin/links']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/admin\/login$/)
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  }
  await page.getByRole('link', { name: 'Back to the site' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Joanna')
})

test.describe('refusals', () => {
  test.use({ allowedErrors: /400 .*auth\/v1\/token|Failed to load resource/ })

  test('validates the form and rejects a wrong password', async ({ page }) => {
    await page.goto('/admin/login')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByText('Enter your email address.')).toBeVisible()
    await signIn(page, { ...ADMIN, password: 'wrong' })
    await expect(page.locator('.gate [role=alert]')).toContainText('wasn’t recognised')
  })

  test('a signed-in non-admin gets nothing', async ({ page }) => {
    await signIn(page, VISITOR)
    await expect(page.getByRole('heading', { name: 'Not authorised' })).toBeVisible()
    await page.goto('/admin/timeline')
    await expect(page.getByRole('heading', { name: 'Not authorised' })).toBeVisible()
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  })

  test('direct API writes with the public key are refused', async ({ request }) => {
    const insert = await request.post(`${API}/rest/v1/hobbies`, { headers: KEY, data: { title: 'x', published: true } })
    expect(insert.status()).toBe(403)
    const upload = await request.post(`${API}/storage/v1/object/media/hobbies/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png`, { headers: { ...KEY, 'content-type': 'image/png' }, data: Buffer.from('x') })
    expect(upload.status()).toBe(403)
    await request.delete(`${API}/rest/v1/hobbies?title=eq.Music`, { headers: KEY })
    const read = await request.get(`${API}/rest/v1/hobbies?select=*&title=eq.Music`, { headers: KEY })
    expect(await read.json()).toHaveLength(1)
  })
})

test('login, overview, session persistence and sign out', async ({ page }) => {
  await page.goto('/admin/skills')
  await page.getByLabel('Email').fill(ADMIN.email)
  await page.getByLabel('Password').fill(ADMIN.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/admin\/skills$/)
  await nav(page, 'Overview')
  await expect(page.locator('.tallies li')).toHaveCount(4)
  await expect(page.locator('.tallies li').first()).toContainText('2')
  await expect(page.getByRole('link', { name: 'Add a contact email' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()
  for (const name of ['Timeline', 'Skills', 'Hobbies', 'About and contact', 'Social links']) {
    await nav(page, name)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await page.goto('/admin')
  await expect(page).toHaveURL(/login/)
})

test('leaving an unsaved form asks first and cleans up its uploads', async ({ page }) => {
  await signIn(page)
  await nav(page, 'Timeline')
  await page.getByRole('link', { name: 'Add milestone' }).click()
  await expect(page.getByRole('heading', { name: 'New milestone' })).toBeVisible()
  await page.getByLabel('Title').fill('Never saved')
  await page.locator('#field-image_path').setInputFiles(await png(page, 'temp.png'))
  await toast(page, 'temp.png uploaded')
  expect(await files(page)).toHaveLength(1)
  await nav(page, 'Skills')
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByLabel('Title')).toHaveValue('Never saved')
  await nav(page, 'Skills')
  await page.getByRole('button', { name: 'Discard changes' }).click()
  await expect(page.getByRole('heading', { name: 'Skills' })).toBeVisible()
  await expect.poll(async () => (await files(page)).length).toBe(0)
})

test('timeline: validate, draft, publish, view, edit, unpublish, delete', async ({ page, browser }) => {
  await signIn(page)
  await nav(page, 'Timeline')
  await page.getByRole('link', { name: 'Add milestone' }).click()
  await expect(page.getByRole('heading', { name: 'New milestone' })).toBeVisible()

  // Validation stops bad input next to the field.
  await page.getByRole('button', { name: 'Publish', exact: true }).click()
  await expect(page.locator('#field-title-error')).toBeVisible()
  await page.getByLabel('Title').fill('Test milestone')
  await page.getByLabel('Category').fill('Event')
  await page.getByLabel('Month').selectOption('7')
  await page.getByRole('button', { name: 'Publish', exact: true }).click()
  await expect(page.locator('#field-year-error')).toContainText('both')
  await page.getByLabel('Year').fill('2025')
  await page.getByLabel('Description', { exact: true }).fill('Something the test did.')
  await addTag(page, 'Technologies', 'C')
  await page.getByRole('button', { name: 'Add link' }).click()
  await page.getByLabel('Label').fill('Reference')
  await page.getByLabel('Address').fill('javascript:alert(1)')
  await page.getByRole('button', { name: 'Publish', exact: true }).click()
  await expect(page.locator('#field-links-error')).toBeVisible()
  await page.getByLabel('Address').fill('https://example.test/ref')

  // A file that is not an image is refused before it leaves the browser.
  await page.locator('#field-image_path').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') })
  await toast(page, 'Use a JPEG, PNG, WebP or AVIF image.')
  await page.locator('#field-image_path').setInputFiles(await png(page, 'moment.png'))
  await toast(page, 'moment.png uploaded')
  await expect(page.locator('.image-field img.thumb')).toBeVisible()
  await page.getByRole('button', { name: 'Save draft', exact: true }).click()
  await toast(page, 'saved as a draft')
  await expect(page).toHaveURL(/\/admin\/timeline\/[0-9a-f-]{36}$/)

  const visitor = await (await browser.newContext({ baseURL: 'http://localhost:4311' })).newPage()
  await visitor.goto('/journey')
  await expect(visitor.locator('.block')).toHaveCount(2)
  const draftMedia = await visitor.request.post(`${API}/storage/v1/object/sign/media`, { headers: KEY, data: { expiresIn: 60, paths: await files(page) } })
  expect(((await draftMedia.json()) as { signedURL: string | null }[]).every((f) => f.signedURL === null)).toBe(true)

  await page.getByRole('button', { name: 'Publish', exact: true }).click()
  await toast(page, 'saved and published')
  await visitor.reload()
  // The dated entry sorts ahead of the undated starter entries.
  await expect(visitor.locator('.block').first()).toContainText('Test milestone')
  await expect(visitor.locator('.block').first()).toContainText('July 2025')
  await visitor.locator('.page .chip', { hasText: 'Event' }).click()
  await visitor.locator('.block').click()
  const dialog = visitor.getByRole('dialog')
  await expect(dialog.getByRole('link', { name: /Reference/ })).toHaveAttribute('href', 'https://example.test/ref')
  // Uploaded images load, and were downsized in the browser.
  await expect.poll(() => dialog.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(2400)

  await nav(page, 'Timeline')
  await page.getByRole('button', { name: 'Unpublish Test milestone' }).click()
  await toast(page, 'unpublished')
  await visitor.goto('/journey')
  await expect(visitor.getByText('Test milestone')).toHaveCount(0)
  await page.getByRole('button', { name: 'Publish Test milestone' }).click()
  await toast(page, 'Test milestone published')
  await page.getByRole('link', { name: 'Edit Test milestone' }).click()
  await page.getByLabel('Title').fill('Edited milestone')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await toast(page, 'saved and published')
  await visitor.reload()
  await expect(visitor.locator('.block').first()).toContainText('Edited milestone')

  await nav(page, 'Timeline')
  await page.getByRole('button', { name: 'Delete Edited milestone' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(page.locator('.records li')).toHaveCount(3)
  await page.getByRole('button', { name: 'Delete Edited milestone' }).click()
  await page.getByRole('button', { name: 'Delete permanently' }).click()
  await toast(page, 'deleted')
  await visitor.reload()
  await expect(visitor.locator('.block')).toHaveCount(2)
  await expect.poll(async () => (await files(page)).length).toBe(0)
  await visitor.context().close()
})

test('skills: add, change status inline, reorder, delete', async ({ page }) => {
  await signIn(page)
  await nav(page, 'Skills')
  await page.getByLabel('Status of Python').selectOption('comfortable')
  await toast(page, 'Comfortable using')
  await page.getByRole('link', { name: 'Add skill' }).click()
  await expect(page.getByRole('heading', { name: 'New skill' })).toBeVisible()
  await page.getByLabel('Name').fill('Rust')
  await page.getByLabel('Category').fill('Programming')
  await page.getByLabel('Where you are with it').selectOption('learning')
  await page.getByLabel('Context').fill('Test note.')
  await page.getByRole('button', { name: 'Publish', exact: true }).click()
  await toast(page, 'Rust saved and published')
  await nav(page, 'Skills')
  const names = page.locator('.records__main a')
  await expect(names.last()).toHaveText('Rust')
  await page.getByRole('button', { name: 'Move C down' }).click()
  await toast(page, 'Order saved.')
  await expect(names.first()).toHaveText('Python')
  await page.getByLabel('Search skills').fill('rust')
  await expect(names).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Move Rust up' })).toBeDisabled()

  await page.goto('/')
  const box = page.locator('.skills')
  await expect(box.locator('.skill').first()).toContainText('Python')
  await expect(box.getByRole('button', { name: 'Comfortable using', exact: true })).toBeVisible()
  await box.getByRole('button', { name: 'Currently learning', exact: true }).click()
  await expect(box.locator('.skill:not(.is-dim)')).toHaveText(/Rust/)
  await box.getByRole('button', { name: /^Rust/ }).click()
  await expect(box.locator('.bay__context')).toContainText('Test note.')

  await page.goto('/admin/skills')
  await page.getByRole('button', { name: 'Delete Rust' }).click()
  await page.getByRole('button', { name: 'Delete permanently' }).click()
  await toast(page, 'Rust deleted')
  await expect(page.getByRole('link', { name: 'Rust', exact: true })).toHaveCount(0)
})

test('hobbies: add with photos, edit, reorder and delete', async ({ page }) => {
  await signIn(page)
  await nav(page, 'Hobbies')
  await page.getByRole('link', { name: 'Add hobby' }).click()
  await expect(page.getByRole('heading', { name: 'New hobby' })).toBeVisible()
  await page.getByLabel('Title').fill('Photography')
  await page.getByLabel('Description', { exact: true }).first().fill('Test hobby.')
  await addTag(page, 'Topics', 'Skies')
  await page.locator('#field-photos').setInputFiles([await png(page, 'a.png', '#111111'), await png(page, 'b.png', '#222222'), await png(page, 'c.png', '#333333')])
  await expect(page.locator('.photos li')).toHaveCount(3)
  await page.locator('.photos li input').first().fill('First test photo')
  await page.getByRole('button', { name: 'Publish', exact: true }).click()
  await toast(page, 'Photography saved and published')
  await nav(page, 'Hobbies')
  for (let i = 0; i < 3; i++) {
    const up = page.getByRole('button', { name: 'Move Photography up' })
    await expect(up).toBeEnabled()
    await up.click()
    await expect(page.locator('.records__main a').nth(2 - i)).toHaveText('Photography')
  }

  await page.goto('/interests')
  const interest = page.locator('.tile').first()
  await expect(interest.getByRole('heading')).toHaveText('Photography')
  const photo = interest.getByRole('img', { name: 'First test photo' })
  await expect.poll(() => photo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
  await expect(interest.locator('.strip button')).toHaveCount(2)
  await interest.locator('.strip button').first().click()
  await expect(page.getByRole('dialog')).toContainText('1 / 2')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('dialog')).toContainText('2 / 2')
  await page.getByRole('button', { name: 'Close' }).click()

  await page.goto('/admin/hobbies')
  await page.getByRole('button', { name: 'Delete Photography' }).click()
  await page.getByRole('button', { name: 'Delete permanently' }).click()
  await toast(page, 'Photography deleted')
  await expect.poll(async () => (await files(page)).length).toBe(0)
})

test('profile and social links reach the public site', async ({ page }) => {
  await signIn(page)
  await nav(page, 'About and contact')
  await page.getByLabel('Your name').fill('Test Pilot')
  await page.getByLabel('Public email').fill('not-an-email')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.locator('#field-email-error')).toBeVisible()
  await page.getByLabel('Public email').fill('hello@example.test')
  await page.getByLabel('Hero headline').fill('A *test* headline.')
  await page.locator('#field-portrait_path').setInputFiles(await png(page, 'face.png'))
  await toast(page, 'face.png uploaded')
  await page.getByRole('button', { name: 'Add statement' }).click()
  await page.getByLabel('Statement', { exact: true }).last().fill('A new statement.')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await toast(page, 'Profile saved')

  for (const [label, url] of [['Mastodon', 'https://example.test/in'], ['GitHub', 'https://example.test/gh']]) {
    await nav(page, 'Social links')
    await page.getByRole('link', { name: /^Add (your first )?link$/ }).first().click()
    await page.getByLabel('Label').fill(label)
    await page.getByLabel('Address').fill(url)
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await toast(page, `${label} saved and published`)
  }

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Test\s+Pilot/)
  await expect(page.locator('.hello__headline')).toHaveText('A test headline.')
  await expect(page.locator('.brand')).toContainText('Test Pilot')
  await expect(page.getByText('A new statement.')).toBeAttached()
  const portrait = page.getByRole('img', { name: 'Portrait of Test Pilot' })
  await expect.poll(() => portrait.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
  const contact = page.locator('.contact')
  await expect(contact.getByRole('link', { name: /Mastodon/ })).toHaveAttribute('href', 'https://example.test/in')
  await expect(contact.getByRole('link', { name: /GitHub/ })).toHaveAttribute('target', '_blank')
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await expect(contact.getByRole('button', { name: 'Copy email', exact: true })).toHaveCount(0)
  const email = contact.getByRole('button', { name: 'Copy email address hello@example.test' })
  const width = (await email.boundingBox())!.width
  await email.click()
  await expect(contact.getByText('Copied!')).toBeVisible()
  await expect(contact.getByRole('status')).toHaveText('The email address is on your clipboard')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('hello@example.test')
  expect((await contact.locator('.pill--main').boundingBox())!.width).toBe(width)
  await expect(contact.getByText('Copied!')).toHaveCount(0, { timeout: 5000 })

  await page.evaluate(() => navigator.clipboard.writeText(''))
  await page.goto('/contact')
  await page.getByRole('button', { name: /Work email/ }).click()
  await expect(page.getByText('Copied!')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('hello@example.test')
  await expect(page.getByRole('link', { name: /^Mastodon/ })).toHaveAttribute('href', 'https://example.test/in')
})

test.describe('failures are reported', () => {
  test.use({ allowedErrors: /409|503|Failed to load resource|content service|Could not load/ })

  test('public site shows an error with a working retry', async ({ page }) => {
    await page.route(`${API}/rest/v1/**`, (route) => route.fulfill({ status: 503, body: '{"message":"down"}', headers: { 'access-control-allow-origin': '*' } }))
    await page.goto('/')
    await expect(page.getByRole('alert')).toContainText('couldn’t load', { timeout: 20_000 })
    await page.unroute(`${API}/rest/v1/**`)
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Test\s+Pilot/)
  })
})

for (const width of [375, 1440]) {
  test(`dashboard layout and accessibility at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const scan = async () => {
      await noSideScroll(page)
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(violations.map((v) => ({ url: page.url(), id: v.id, nodes: v.nodes.slice(0, 4).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`) }))).toEqual([])
    }
    await page.goto('/admin/login')
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
    await scan()
    await signIn(page)
    await expect(page.locator('.tallies')).toBeVisible()
    await scan()
    for (const path of ['timeline', 'skills', 'hobbies', 'links', 'profile', 'hobbies/new', 'timeline/new', 'nowhere']) {
      await page.goto(`/admin/${path}`)
      await expect(page.locator('.shell__main :is(h1, .blank)').first()).toBeVisible()
      await scan()
    }
  })
}
