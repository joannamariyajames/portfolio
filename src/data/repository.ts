import { env } from '../lib/env'
import { getSupabase, MEDIA_BUCKET } from '../lib/supabase'
import type { Hobby, Profile, SiteContent, Skill, SocialLink, TimelineEntry } from '../types/content'
import starter from './starter.json'

export const SIGNED_URL_SECONDS = 60 * 60 * 6

/** Resolves storage paths to signed URLs. Storage policies decide what is allowed. */
export async function signMedia(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {}
  const { data, error } = await getSupabase().storage.from(MEDIA_BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS)
  if (error) throw error
  const media: Record<string, string> = {}
  for (const item of data ?? []) {
    if (item.signedUrl && item.path) media[item.path] = item.signedUrl
  }
  return media
}

export function mediaPaths(content: Omit<SiteContent, 'media'>): string[] {
  const paths = [
    content.profile.portrait_path,
    ...content.profile.gallery.map((p) => p.path),
    ...content.timeline.map((t) => t.image_path),
    ...content.hobbies.flatMap((h) => h.photos.map((p) => p.path)),
  ]
  return [...new Set(paths.filter((p): p is string => Boolean(p)))]
}

/** Published content only — even when the viewer is the signed-in admin. */
export async function fetchSiteContent(): Promise<SiteContent> {
  if (!env.isConfigured) return { ...(starter as unknown as Omit<SiteContent, 'media'>), media: {} }

  const db = getSupabase()
  const published = <T,>(table: string) =>
    db.from(table).select('*').eq('published', true).order('sort_order').returns<T[]>()

  const [profile, timeline, skills, hobbies, socials] = await Promise.all([
    db.from('profiles').select('*').eq('id', 1).maybeSingle(),
    published<TimelineEntry>('timeline_entries'),
    published<Skill>('skills'),
    published<Hobby>('hobbies'),
    published<SocialLink>('social_links'),
  ])
  for (const result of [profile, timeline, skills, hobbies, socials]) {
    if (result.error) throw result.error
  }

  const content = {
    profile: (profile.data as Profile | null) ?? (starter.profile as Profile),
    timeline: (timeline.data ?? []) as TimelineEntry[],
    skills: (skills.data ?? []) as Skill[],
    hobbies: (hobbies.data ?? []) as Hobby[],
    socials: (socials.data ?? []) as SocialLink[],
  }

  // A failed image signature should not take the whole page down.
  const media = await signMedia(mediaPaths(content)).catch((error: unknown) => {
    console.error('Could not load images', error)
    return {}
  })
  return { ...content, media }
}
