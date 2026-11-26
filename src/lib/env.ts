/**
 * The client needs the bare project address. Supabase also displays the API
 * address (…/rest/v1/), which is easy to paste by mistake, so keep the origin only.
 */
export function projectUrl(value: string): string {
  try {
    const parsed = new URL(value.trim())
    return /^https?:$/.test(parsed.protocol) ? parsed.origin : ''
  } catch {
    return ''
  }
}

const url = projectUrl(import.meta.env?.VITE_SUPABASE_URL ?? '')
const anonKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY ?? '').trim()

export const env = {
  supabaseUrl: url,
  supabaseAnonKey: anonKey,
  isConfigured: url !== '' && anonKey.length > 0 && !url.includes('your-project-ref'),
}
