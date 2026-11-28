import { isSafeUrl } from '../../lib/links'

export interface ContactLink {
  label: string
  url: string
}

/**
 * Shown on the contact page until the dashboard has its own link for the same
 * site. A link added under Social links replaces the matching one here.
 */
export const DEFAULT_LINKS: ContactLink[] = [
  { label: 'X (Twitter)', url: 'https://x.com/bananajoannana' },
  { label: 'Instagram', url: 'https://www.instagram.com/joannamariyajames/' },
]

export function site(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '')
    return host === 'twitter.com' ? 'x.com' : host
  } catch {
    return ''
  }
}

export function contactLinks(socials: ContactLink[]): ContactLink[] {
  const own = socials.filter((s) => isSafeUrl(s.url))
  const covered = new Set(own.map((s) => site(s.url)))
  return [...own, ...DEFAULT_LINKS.filter((d) => !covered.has(site(d.url)))]
}

/** The short line under a link's name: a handle where there is one. */
export function handle(url: string): string {
  const host = site(url)
  if (!host) return url.replace(/^(mailto|tel):/i, '')
  const name = new URL(url).pathname.split('/').filter(Boolean)[0]
  return (host === 'x.com' || host === 'instagram.com') && name ? `@${name}` : host
}
