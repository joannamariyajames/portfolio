// A real Postgres (PGlite, in process) with the minimum of Supabase's auth and
// storage schemas stubbed, so our migrations and RLS policies run unmodified.
import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'

const root = new URL('../../supabase/', import.meta.url)

export const ADMIN = { id: '11111111-1111-4111-8111-111111111111', email: 'admin@example.test', password: 'local-test-admin-password' }
export const VISITOR = { id: '22222222-2222-4222-8222-222222222222', email: 'member@example.test', password: 'local-test-member-password' }

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  grant usage on schema public to anon, authenticated;
  -- Supabase grants these by default; the migrations must lock them down themselves.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;

  create schema auth;
  create table auth.users (id uuid primary key, email text unique);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;

  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text, unique (bucket_id, name));
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated;
  grant select, insert, update, delete on storage.objects to anon, authenticated;
`

export async function createDatabase() {
  const db = new PGlite()
  await db.exec(SUPABASE_STUB)
  for (const file of readdirSync(new URL('migrations/', root)).sort()) {
    await db.exec(readFileSync(new URL(`migrations/${file}`, root), 'utf8'))
  }
  await db.exec(readFileSync(new URL('seed.sql', root), 'utf8'))
  for (const user of [ADMIN, VISITOR]) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [user.id, user.email])
  }
  await db.query('insert into public.admin_users (user_id) values ($1)', [ADMIN.id])
  return db
}

/** Runs fn as an API caller: anonymous when userId is null. Commits on success. */
export function asCaller(db, userId, fn) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? ''])
    await tx.exec(`set local role ${userId ? 'authenticated' : 'anon'}`)
    return fn(tx)
  })
}
