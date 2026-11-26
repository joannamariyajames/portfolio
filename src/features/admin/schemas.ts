import { z } from 'zod'
import { isInternalPath, isSafeUrl } from '../../lib/links'

// Mirrors the database constraints so problems show next to the field.
const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`)
const required = (max: number) => text(max).min(1, 'This field is required.')
const list = (max: number, length = 60) => z.array(z.string().trim().min(1).max(length)).max(max, `Use ${max} items at most.`)
const month = z.string()
const year = z.string().trim().refine((v) => v === '' || (/^\d{4}$/.test(v) && Number(v) >= 1990 && Number(v) <= 2100), 'Enter a year between 1990 and 2100.')
const photos = z.array(z.object({ path: z.string().min(1), alt: text(300) })).max(40)

const dateTogether = (value: { month: string; year: string }, ctx: z.RefinementCtx) => {
  if (Boolean(value.month) !== Boolean(value.year)) {
    ctx.addIssue({ code: 'custom', path: [value.month ? 'year' : 'month'], message: 'Choose both a month and a year, or leave both empty.' })
  }
}

export const timelineSchema = z.object({
  title: required(160),
  category: required(60),
  description: text(5000),
  month,
  year,
  image_path: z.string(),
  image_alt: text(300),
  technologies: list(30),
  links: z.array(z.object({
    label: required(80),
    url: required(500).refine((v) => isSafeUrl(v) || isInternalPath(v), 'Use https://…, mailto:… or a path on this site such as /journey'),
  })).max(12),
}).superRefine(dateTogether)

export const skillSchema = z.object({
  name: required(80),
  group_name: required(60),
  status: z.enum(['comfortable', 'learning', 'experimented', 'worked', 'interest']),
  note: text(600),
})

export const hobbySchema = z.object({
  title: required(60),
  kicker: text(80),
  description: text(3000),
  topics: list(12),
  photos,
})

export const socialSchema = z.object({
  label: required(60),
  url: required(500).refine(isSafeUrl, 'Use a full address: https://…, mailto:… or tel:…'),
})

export const profileSchema = z.object({
  name: required(120),
  role_line: text(160),
  headline: required(200),
  intro: text(600),
  about_heading: required(160),
  about_body: text(10000),
  statements: list(8, 200),
  details: z.array(z.object({ label: required(60), value: required(160) })).max(12),
  portrait_path: z.string(),
  portrait_alt: text(300),
  gallery: photos,
  closing_line: required(200),
  email: z.union([z.literal(''), z.email('Enter a valid email address.')]),
  location: text(120),
})
