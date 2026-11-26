export interface Photo {
  path: string
  alt: string
}

export interface ExternalLink {
  label: string
  url: string
}

export interface Detail {
  label: string
  value: string
}

interface Row {
  id: string
  published: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export interface Dated {
  month: number | null
  year: number | null
  sort_order: number
}

export interface TimelineEntry extends Row, Dated {
  title: string
  category: string
  description: string
  image_path: string | null
  image_alt: string
  technologies: string[]
  links: ExternalLink[]
}

export const SKILL_STATUSES = {
  comfortable: { label: 'Comfortable using', short: 'Comfortable' },
  learning: { label: 'Currently learning', short: 'Learning' },
  experimented: { label: 'Have experimented with', short: 'Experimented' },
  worked: { label: 'Have worked with', short: 'Worked with' },
  interest: { label: 'Interested in', short: 'Interest' },
} as const
export type SkillStatus = keyof typeof SKILL_STATUSES

export interface Skill extends Row {
  name: string
  group_name: string
  status: SkillStatus
  note: string
}

export interface Hobby extends Row {
  title: string
  kicker: string
  description: string
  topics: string[]
  photos: Photo[]
}

export interface SocialLink extends Row {
  label: string
  url: string
}

export interface Profile {
  id: number
  name: string
  role_line: string
  headline: string
  intro: string
  about_heading: string
  about_body: string
  statements: string[]
  details: Detail[]
  portrait_path: string | null
  portrait_alt: string
  gallery: Photo[]
  closing_line: string
  email: string
  location: string
  updated_at: string
}

export interface SiteContent {
  profile: Profile
  timeline: TimelineEntry[]
  skills: Skill[]
  hobbies: Hobby[]
  socials: SocialLink[]
  /** storage path -> time-limited URL the current visitor is allowed to load */
  media: Record<string, string>
}
