import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env } from './env'

let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (!env.isConfigured) throw new Error('Supabase is not configured.')
  client ??= createClient(env.supabaseUrl, env.supabaseAnonKey)
  return client
}

export const MEDIA_BUCKET = 'media'
