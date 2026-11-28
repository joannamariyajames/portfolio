import { contactLinks, handle } from '../../src/features/contact/links'
import { describe, expect, it } from 'vitest'
import starter from '../../src/data/starter.json'
import { hobbySchema, profileSchema, skillSchema, timelineSchema } from '../../src/features/admin/schemas'
import { profileForm, resources, toFormValues, toRowValues } from '../../src/features/admin/resources'
import { relatedTo } from '../../src/features/home/related'
import { AIRPORTS, FLIGHTS, progressAt, segment } from '../../src/features/radar/flights'
import { loadWorld } from '../../src/features/radar/world'
import { checkImageFile, fitWithin } from '../../src/lib/image'
import { formatDate, slugify } from '../../src/lib/format'
import { isInternalPath, isSafeUrl, isWebUrl } from '../../src/lib/links'
import { sortByDate } from '../../src/lib/sort'
import type { TimelineEntry } from '../../src/types/content'

const dated = (name: string, year: number | null, month: number | null, sort_order = 0) => ({ name, year, month, sort_order })

describe('sorting', () => {
  const items = [dated('undated-b', null, null, 20), dated('late', 2026, 5), dated('early', 2024, 11), dated('undated-a', null, null, 10)]
  it('sorts by date and keeps undated entries last in both directions', () => {
    expect(sortByDate(items, 'asc').map((i) => i.name)).toEqual(['early', 'late', 'undated-a', 'undated-b'])
    expect(sortByDate(items, 'desc').map((i) => i.name)).toEqual(['late', 'early', 'undated-b', 'undated-a'])
  })
})

describe('text and links', () => {
  it('slugifies', () => {
    expect(slugify('  Radar: Target — Tracker!  ')).toBe('radar-target-tracker')
    expect(slugify('Café 2')).toBe('cafe-2')
  })
  it('formats dates only when complete', () => {
    expect(formatDate(3, 2026)).toBe('March 2026')
    expect(formatDate(3, null)).toBeNull()
  })
  it('refuses dangerous URLs', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', ' https://x.test', 'ftp://x']) expect(isSafeUrl(bad)).toBe(false)
    expect(isSafeUrl('mailto:a@b.test')).toBe(true)
    expect(isWebUrl('https://example.test/x')).toBe(true)
    expect(isWebUrl('https://')).toBe(false)
    expect(isInternalPath('/projects/x')).toBe(true)
    expect(isInternalPath('//evil.test')).toBe(false)
    expect(isInternalPath('/\\evil.test')).toBe(false)
  })
})

describe('simulated flights', () => {
  it('run between known airports along great circles', () => {
    expect(FLIGHTS.length).toBeGreaterThan(20)
    expect(new Set(FLIGHTS.map((f) => f.id)).size).toBe(FLIGHTS.length)
    for (const f of FLIGHTS) {
      expect(f.at(0)[0]).toBeCloseTo(AIRPORTS[f.from].at[0], 4)
      expect(f.at(1)[1]).toBeCloseTo(AIRPORTS[f.to].at[1], 4)
    }
    // Bengaluru to Delhi is about 1,700 km.
    expect(FLIGHTS.find((f) => f.id === 'BLR-DEL')!.km).toBeGreaterThan(1650)
    expect(FLIGHTS.find((f) => f.id === 'BLR-DEL')!.km).toBeLessThan(1780)
  })
  it('keep progress within the route and move forward', () => {
    const f = FLIGHTS[0]
    for (const t of [0, 10, 1000, 99999]) {
      expect(progressAt(f, t)).toBeGreaterThanOrEqual(0)
      expect(progressAt(f, t)).toBeLessThan(1)
    }
    expect(progressAt(f, 1)).toBeGreaterThan(progressAt(f, 0))
    expect(segment(f, 0.2, 0.4, 4)).toHaveLength(5)
  })
})

describe('map outlines', () => {
  it('loads outlines and leaves disputed boundaries undrawn', async () => {
    const world = await loadWorld()
    expect(world.borders.coordinates.length).toBeGreaterThan(100)
    const kashmir = world.borders.coordinates.flat().filter(([lon, lat]) => lon > 74.5 && lon < 77 && lat > 33.5 && lat < 36)
    expect(kashmir).toEqual([])
  })
})

describe('images', () => {
  it('validates type and size', () => {
    expect(checkImageFile({ type: 'image/svg+xml', size: 10 })).toMatch(/JPEG/)
    expect(checkImageFile({ type: 'image/png', size: 30 * 1024 * 1024 })).toMatch(/larger/)
    expect(checkImageFile({ type: 'image/png', size: 10 })).toBeNull()
  })
  it('downsizes but never upscales', () => {
    expect(fitWithin(4800, 3200)).toEqual({ width: 2400, height: 1600 })
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 })
  })
})

describe('admin forms', () => {
  it('requires month and year together', () => {
    const result = timelineSchema.safeParse({ ...toFormValues(resources[0], null), title: 'x', category: 'y', month: '3' })
    expect(result.success).toBe(false)
    expect(result.error!.issues[0].path).toEqual(['year'])
  })
  it('converts empty inputs to null and dates to numbers', () => {
    const row = toRowValues(resources[0], { ...resources[0].defaults, month: '4', year: '2026' })
    expect(row).toMatchObject({ month: 4, year: 2026, image_path: null, description: '' })
  })
  it('accepts every piece of starter content unchanged', () => {
    const check = (schema: { safeParse: (v: unknown) => { success: boolean } }, form: Parameters<typeof toFormValues>[0], rows: object[]) => {
      for (const row of rows) expect(schema.safeParse(toFormValues(form, row as Record<string, unknown>))).toMatchObject({ success: true })
    }
    check(timelineSchema, resources[0], starter.timeline)
    check(skillSchema, resources[1], starter.skills)
    check(hobbySchema, resources[2], starter.hobbies)
    check(profileSchema, profileForm, [starter.profile])
  })
})

describe('starter content honesty', () => {
  it('invents no links, dates, photos or contact details', () => {
    expect(starter.socials.map((s) => s.url)).toEqual(['https://www.linkedin.com/in/joanna-mariya-james-14b1332a8/'])
    expect(starter.profile.email).toBe('')
    for (const t of starter.timeline) expect(t.year).toBeNull()
  })
  it('carries the owner’s name and only the two requested journey entries', () => {
    expect(starter.profile.name).toBe('Joanna Mariya James')
    expect(starter.timeline.map((t) => t.title)).toEqual(['IronPulse', 'Interject'])
    // Nothing is known about Interject yet, so nothing is claimed.
    expect(starter.timeline[1].description).toBe('')
  })
  it('has no projects section and no pilot or NDA material', () => {
    expect(Object.keys(starter)).not.toContain('projects')
    expect(JSON.stringify(starter)).not.toMatch(/fighter|\bNDA\b|air force|things i.ve built/i)
  })
  it('connects skills to milestones only by exact technology names', () => {
    const entry = { ...starter.timeline[0], technologies: ['C'] } as TimelineEntry
    expect(relatedTo('c', [entry])).toHaveLength(1)
    expect(relatedTo('CSS', [entry])).toEqual([])
  })
})

describe('contact page links', () => {
  it('fills in X and Instagram when the dashboard has neither', () => {
    expect(contactLinks([]).map((l) => handle(l.url))).toEqual(['@bananajoannana', '@joannamariyajames'])
  })
  it('lets a dashboard link replace the built-in one for the same site', () => {
    const own = { label: 'Twitter', url: 'https://twitter.com/someoneelse' }
    expect(contactLinks([own]).map((l) => l.label)).toEqual(['Twitter', 'Instagram'])
  })
  it('drops unsafe addresses', () => {
    expect(contactLinks([{ label: 'Bad', url: 'javascript:alert(1)' }]).map((l) => l.label)).not.toContain('Bad')
  })
})
