import type { z } from 'zod'
import { formatShortDate } from '../../lib/format'
import { SKILL_STATUSES, type SkillStatus } from '../../types/content'
import type { Folder, Row, Table } from './api'
import { hobbySchema, profileSchema, skillSchema, socialSchema, timelineSchema } from './schemas'

export type Field = { name: string; label: string; help?: string; half?: boolean } & (
  | { type: 'text' | 'url' | 'email' | 'month' | 'year' | 'checkbox' }
  | { type: 'textarea'; rows?: number }
  | { type: 'select'; options: [string, string][] }
  | { type: 'suggest'; suggestions: string[] }
  | { type: 'tags'; suggestions?: string[] }
  | { type: 'lines' | 'links' | 'details' }
  | { type: 'image'; folder: Folder; altName: string }
  | { type: 'photos'; folder: Folder }
)

export interface FieldGroup { title: string; fields: Field[] }

export interface FormDefinition {
  schema: z.ZodType
  groups: FieldGroup[]
  defaults: Record<string, unknown>
  /** Columns stored as NULL when the input is left empty. */
  nullable: string[]
}

export interface Resource extends FormDefinition {
  key: string
  table: Table
  singular: string
  plural: string
  orderHelp: string
  title: (row: Row) => string
  meta: (row: Row) => string
}

const date: Field[] = [
  { name: 'month', label: 'Month', type: 'month', half: true },
  { name: 'year', label: 'Year', type: 'year', half: true, help: 'Leave month and year empty if you haven’t pinned the date down.' },
]

export const resources: Resource[] = [
  {
    key: 'timeline', table: 'timeline_entries', singular: 'milestone', plural: 'Timeline',
    orderHelp: 'The public timeline sorts by date. Position orders entries that share a month, and all undated ones.',
    title: (r) => String(r.title),
    meta: (r) => `${formatShortDate(r.month as number, r.year as number) ?? 'Undated'} · ${r.category}`,
    schema: timelineSchema,
    nullable: ['image_path'],
    defaults: { title: '', category: '', description: '', month: '', year: '', image_path: '', image_alt: '', technologies: [], links: [] },
    groups: [
      { title: 'Milestone', fields: [
        { name: 'title', label: 'Title', type: 'text' },
        { name: 'category', label: 'Category', type: 'suggest', suggestions: ['Project', 'Skill', 'Academic', 'Achievement', 'Interest', 'Experience', 'Event'], help: 'Pick one or type your own. It becomes a filter.' },
        ...date,
        { name: 'description', label: 'Description', type: 'textarea', rows: 6 },
      ] },
      { title: 'Extras', fields: [
        { name: 'image_path', label: 'Image', type: 'image', folder: 'timeline', altName: 'image_alt' },
        { name: 'technologies', label: 'Technologies', type: 'tags' },
        { name: 'links', label: 'External links', type: 'links' },
      ] },
    ],
  },
  {
    key: 'skills', table: 'skills', singular: 'skill', plural: 'Skills',
    orderHelp: 'Groups appear in the order of their first skill.',
    title: (r) => String(r.name),
    meta: (r) => `${r.group_name} · ${SKILL_STATUSES[r.status as SkillStatus].label}`,
    schema: skillSchema,
    nullable: [],
    defaults: { name: '', group_name: '', status: 'learning', note: '' },
    groups: [{ title: 'Skill', fields: [
      { name: 'name', label: 'Name', type: 'text' },
      { name: 'group_name', label: 'Category', type: 'suggest', suggestions: ['Programming', 'Web Development', 'Tools and Platforms', 'Areas of Interest'] },
      { name: 'status', label: 'Where you are with it', type: 'select', options: Object.entries(SKILL_STATUSES).map(([k, v]) => [k, v.label]) },
      { name: 'note', label: 'Context', type: 'textarea', rows: 3, help: 'Shown when a visitor selects this skill.' },
    ] }],
  },
  {
    key: 'hobbies', table: 'hobbies', singular: 'hobby', plural: 'Hobbies',
    orderHelp: 'Position is the order of the spreads on the public page.',
    title: (r) => String(r.title),
    meta: (r) => `${(r.photos as unknown[]).length} photo(s)`,
    schema: hobbySchema,
    nullable: [],
    defaults: { title: '', kicker: '', description: '', topics: [], photos: [] },
    groups: [{ title: 'Hobby', fields: [
      { name: 'title', label: 'Title', type: 'text', help: 'Short works best: it is set very large.' },
      { name: 'kicker', label: 'Small caption', type: 'text' },
      { name: 'description', label: 'Description', type: 'textarea', rows: 5 },
      { name: 'topics', label: 'Topics', type: 'tags' },
      { name: 'photos', label: 'Photographs', type: 'photos', folder: 'hobbies', help: 'The first photo is the large one; the others appear below it.' },
    ] }],
  },
  {
    key: 'links', table: 'social_links', singular: 'link', plural: 'Social links',
    orderHelp: 'Links appear in this order on the landing page.',
    title: (r) => String(r.label),
    meta: (r) => String(r.url),
    schema: socialSchema,
    nullable: [],
    defaults: { label: '', url: '' },
    groups: [{ title: 'Link', fields: [
      { name: 'label', label: 'Label', type: 'text', help: 'For example LinkedIn or GitHub.' },
      { name: 'url', label: 'Address', type: 'url', help: 'https://…, mailto:… or tel:…' },
    ] }],
  },
]

export const profileForm: FormDefinition = {
  schema: profileSchema,
  nullable: ['portrait_path'],
  defaults: { name: '', role_line: '', headline: '', intro: '', about_heading: '', about_body: '', statements: [], details: [], portrait_path: '', portrait_alt: '', gallery: [], closing_line: '', email: '', location: '' },
  groups: [
    { title: 'Introduction', fields: [
      { name: 'name', label: 'Your name', type: 'text' },
      { name: 'role_line', label: 'Role line', type: 'text' },
      { name: 'headline', label: 'Hero headline', type: 'text', help: 'Wrap words in *asterisks* to set them in the italic serif.' },
      { name: 'intro', label: 'Short introduction', type: 'textarea', rows: 3 },
      { name: 'location', label: 'Location', type: 'text', help: 'Optional. Leave empty to show nothing.' },
    ] },
    { title: 'About me', fields: [
      { name: 'about_heading', label: 'Heading', type: 'text' },
      { name: 'about_body', label: 'About text', type: 'textarea', rows: 14, help: 'Blank lines start new paragraphs.' },
      { name: 'statements', label: 'Personal statements', type: 'lines' },
      { name: 'details', label: 'Personal details', type: 'details' },
      { name: 'portrait_path', label: 'Profile photograph', type: 'image', folder: 'profile', altName: 'portrait_alt' },
      { name: 'gallery', label: 'Collage photos', type: 'photos', folder: 'profile' },
    ] },
    { title: 'Contact', fields: [
      { name: 'email', label: 'Public email', type: 'email', help: 'Shown on the site. Leave empty to hide it.' },
      { name: 'closing_line', label: 'Closing line', type: 'text' },
    ] },
  ],
}

/** Database row -> form inputs. */
export function toFormValues(form: FormDefinition, row: Record<string, unknown> | null | undefined) {
  return Object.fromEntries(Object.entries(form.defaults).map(([key, fallback]) => {
    const value = row?.[key]
    if (value === undefined || value === null) return [key, fallback]
    return [key, key === 'month' || key === 'year' ? String(value) : value]
  }))
}

/** Validated form inputs -> database columns. */
export function toRowValues(form: FormDefinition, values: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => {
    if (key === 'month' || key === 'year') return [key, value === '' ? null : Number(value)]
    if (form.nullable.includes(key) && value === '') return [key, null]
    return [key, value]
  }))
}
