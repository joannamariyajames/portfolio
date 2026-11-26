import { signMedia } from '../../data/repository'
import { prepareImage } from '../../lib/image'
import { getSupabase, MEDIA_BUCKET } from '../../lib/supabase'

export type Table = 'timeline_entries' | 'skills' | 'hobbies' | 'social_links'
export type Row = Record<string, unknown> & { id: string; published: boolean; sort_order: number; updated_at: string }
export type Folder = 'timeline' | 'hobbies' | 'profile'

interface DbError { code?: string; message: string }

export function describeError(error: unknown): string {
  const e = error as DbError
  if (e?.code === '23505') return 'An entry with that value already exists.'
  if (e?.code === '42501') return 'The database refused this change: your account is not authorised.'
  if (e?.code === '23514') return `The database rejected a value (${e.message.match(/constraint "([^"]+)"/)?.[1] ?? 'check failed'}).`
  if (e?.code === 'PGRST116') return 'Nothing was saved. The entry may have been deleted, or you are not authorised.'
  if (/fetch|network/i.test(e?.message ?? '')) return 'Could not reach Supabase. Check your connection and try again.'
  return e?.message || 'Something went wrong.'
}

export async function listRows(table: Table): Promise<Row[]> {
  const { data, error } = await getSupabase().from(table).select('*').order('sort_order')
  if (error) throw error
  return data as Row[]
}

export async function createRow(table: Table, values: Record<string, unknown>): Promise<Row> {
  const { data, error } = await getSupabase().from(table).insert(values).select('*').single()
  if (error) throw error
  return data as Row
}

export async function updateRow(table: Table, id: string, values: Record<string, unknown>): Promise<Row> {
  const { data, error } = await getSupabase().from(table).update(values).eq('id', id).select('*').single()
  if (error) throw error
  return data as Row
}

export async function deleteRow(table: Table, row: Row) {
  const { data, error } = await getSupabase().from(table).delete().eq('id', row.id).select('id')
  if (error) throw error
  // RLS hides a refused delete as "zero rows", so check explicitly.
  if (!data?.length) throw new Error('Nothing was deleted. The entry may be gone already, or you are not authorised.')
  await removeMedia(pathsIn(row))
}

export async function reorder(table: Table, ids: string[]) {
  const { error } = await getSupabase().rpc('set_sort_order', { target: table, ids })
  if (error) throw error
}

export async function getProfile() {
  const { data, error } = await getSupabase().from('profiles').select('*').eq('id', 1).maybeSingle()
  if (error) throw error
  return data as Record<string, unknown> | null
}

export async function saveProfile(values: Record<string, unknown>) {
  const { data, error } = await getSupabase().from('profiles').upsert({ ...values, id: 1 }).select('*').single()
  if (error) throw error
  return data as Record<string, unknown>
}

/** Every storage path a row refers to. */
export function pathsIn(row: Record<string, unknown> | null | undefined): string[] {
  if (!row) return []
  const single = ['image_path', 'portrait_path'].map((key) => row[key])
  const many = ['gallery', 'photos'].flatMap((key) => ((row[key] as { path: string }[] | undefined) ?? []).map((p) => p.path))
  return [...single, ...many].filter((p): p is string => typeof p === 'string' && p.length > 0)
}

export async function uploadImage(folder: Folder, file: File): Promise<string> {
  const { blob, extension } = await prepareImage(file)
  const path = `${folder}/${crypto.randomUUID()}.${extension}`
  const { error } = await getSupabase().storage.from(MEDIA_BUCKET)
    .upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false })
  if (error) throw error
  return path
}

/** Best effort: a leftover file is harmless, so failures are logged rather than thrown. */
export async function removeMedia(paths: string[]) {
  if (!paths.length) return
  const { error } = await getSupabase().storage.from(MEDIA_BUCKET).remove(paths)
  if (error) console.warn('Could not remove unused images', error)
}

export const previewUrl = async (path: string) => (await signMedia([path]))[path] ?? null
