// Runs the real migrations in Postgres and attacks them as each kind of caller.
import { beforeAll, describe, expect, it } from 'vitest'
import { ADMIN, VISITOR, asCaller, createDatabase } from '../support/database.mjs'

const CONTENT = ['projects', 'timeline_entries', 'skills', 'hobbies', 'social_links']
const PATH = {
  draft: 'projects/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.webp',
  live: 'projects/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.webp',
  orphan: 'projects/cccccccc-cccc-4ccc-8ccc-cccccccccccc.webp',
}

type Db = Awaited<ReturnType<typeof createDatabase>>
let db: Db

const run = (user: string | null, sql: string, args: unknown[] = []) => asCaller(db, user, (tx) => tx.query<Record<string, any>>(sql, args))
const count = async (user: string | null, sql: string) => (await run(user, sql)).rows.length

beforeAll(async () => {
  db = await createDatabase()
  await db.exec(`
    insert into public.projects (slug, title, published, cover_path) values ('secret-draft', 'Secret draft', false, '${PATH.draft}');
    insert into public.projects (slug, title, published, cover_path) values ('live-entry', 'Live entry', true, '${PATH.live}');
    insert into public.timeline_entries (title, category) values ('Hidden milestone', 'Event');
    insert into public.skills (name, group_name) values ('Hidden skill', 'X');
    insert into public.hobbies (title) values ('Hidden hobby');
    insert into public.social_links (label, url) values ('Hidden', 'https://example.test');
    insert into storage.objects (bucket_id, name) values ('media', '${PATH.draft}'), ('media', '${PATH.live}'), ('media', '${PATH.orphan}');
  `)
}, 60_000)

describe('migrations and seed', () => {
  it('enable row level security on every public table', async () => {
    const { rows } = await db.query(`select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and relkind = 'r' and not relrowsecurity`)
    expect(rows).toEqual([])
  })
  it('keep the media bucket private with size and type limits', async () => {
    const { rows } = await db.query<any>(`select * from storage.buckets`)
    expect(rows[0]).toMatchObject({ id: 'media', public: false })
    expect(Number(rows[0].file_size_limit)).toBe(8388608)
    expect(rows[0].allowed_mime_types).not.toContain('image/svg+xml')
  })
})

describe.each([['anonymous visitor', null], ['signed-in non-admin', VISITOR.id]])('%s', (_label, user) => {
  it.each(CONTENT)('sees only published rows in %s', async (table) => {
    expect(await count(user, `select * from public.${table} where not published`)).toBe(0)
  })
  it('can read the profile', async () => {
    expect(await count(user, 'select * from public.profiles')).toBe(1)
  })
  it.each(CONTENT)('cannot change or delete anything in %s', async (table) => {
    const before = (await db.query(`select * from public.${table} order by id`)).rows
    for (const sql of [`update public.${table} set published = true returning id`, `delete from public.${table} returning id`]) {
      // Either refused outright (no grant) or silently matching zero rows (RLS).
      const affected = await count(user, sql).catch(() => 0)
      expect(affected).toBe(0)
    }
    expect((await db.query(`select * from public.${table} order by id`)).rows).toEqual(before)
  })
  it('cannot insert content', async () => {
    await expect(run(user, `insert into public.projects (slug, title, published) values ('intruder', 'x', true)`)).rejects.toThrow(/permission denied|row-level security/)
    await expect(run(user, `insert into public.skills (name, group_name) values ('x', 'y')`)).rejects.toThrow(/permission denied|row-level security/)
  })
  it('cannot edit the profile', async () => {
    const affected = await count(user, `update public.profiles set name = 'Hacked' returning id`).catch(() => 0)
    expect(affected).toBe(0)
  })
  it('cannot read or join the admin list', async () => {
    await expect(run(user, 'select * from public.admin_users')).rejects.toThrow(/permission denied/)
    await expect(run(user, `insert into public.admin_users (user_id) values ('${VISITOR.id}')`)).rejects.toThrow(/permission denied/)
  })
  it('cannot reorder content', async () => {
    await expect(run(user, `select public.set_sort_order('projects', '{}'::uuid[])`)).rejects.toThrow(/permission denied|Not authorised/)
  })
  it('can load media of published content only', async () => {
    const names = (await run(user, 'select name from storage.objects')).rows.map((r) => r.name)
    expect(names).toEqual([PATH.live])
  })
  it('cannot upload, overwrite or delete media', async () => {
    await expect(run(user, `insert into storage.objects (bucket_id, name) values ('media', 'projects/dddddddd-dddd-4ddd-8ddd-dddddddddddd.webp')`)).rejects.toThrow(/row-level security/)
    expect(await count(user, `update storage.objects set name = name returning id`)).toBe(0)
    expect(await count(user, `delete from storage.objects returning id`)).toBe(0)
  })
})

describe('administrator', () => {
  const user = ADMIN.id
  it('is recognised', async () => {
    expect((await run(user, 'select public.is_admin() as v')).rows[0].v).toBe(true)
    expect((await run(VISITOR.id, 'select public.is_admin() as v')).rows[0].v).toBe(false)
  })
  it.each(CONTENT)('sees drafts in %s', async (table) => {
    expect(await count(user, `select * from public.${table} where not published`)).toBeGreaterThan(0)
  })
  it('creates, publishes, unpublishes and deletes a project', async () => {
    const id = (await run(user, `insert into public.projects (slug, title, month, year) values ('made-by-admin', 'Made', 3, 2026) returning id`)).rows[0].id
    const visible = () => count(null, `select 1 from public.projects where slug = 'made-by-admin'`)
    expect(await visible()).toBe(0)
    await run(user, `update public.projects set published = true where id = $1`, [id])
    expect(await visible()).toBe(1)
    await run(user, `update public.projects set published = false where id = $1`, [id])
    expect(await visible()).toBe(0)
    expect((await run(user, `delete from public.projects where id = $1 returning id`, [id])).rows).toHaveLength(1)
  })
  it('hides media again when its content is unpublished', async () => {
    const visible = () => count(null, `select 1 from storage.objects where name = '${PATH.live}'`)
    await run(user, `update public.projects set published = false where slug = 'live-entry'`)
    expect(await visible()).toBe(0)
    await run(user, `update public.projects set published = true where slug = 'live-entry'`)
    expect(await visible()).toBe(1)
  })
  it('reorders atomically without touching updated_at', async () => {
    const before = (await db.query<any>('select id, updated_at from public.hobbies order by sort_order')).rows
    const ids = before.map((r) => r.id).reverse()
    await run(user, 'select public.set_sort_order($1, $2::uuid[])', ['hobbies', `{${ids.join(',')}}`])
    const after = (await db.query<any>('select id, updated_at from public.hobbies order by sort_order')).rows
    expect(after.map((r) => r.id)).toEqual(ids)
    expect(after.find((r) => r.id === before[0].id)!.updated_at).toEqual(before[0].updated_at)
  })
  it('cannot reorder the admin table', async () => {
    await expect(run(user, `select public.set_sort_order('admin_users', '{}'::uuid[])`)).rejects.toThrow(/Unknown content type/)
  })
  it('can upload only into expected folders with generated names', async () => {
    const put = (name: string) => run(user, `insert into storage.objects (bucket_id, name) values ('media', $1)`, [name])
    await expect(put('hobbies/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee.webp')).resolves.toBeDefined()
    await expect(put('hobbies/evil.html')).rejects.toThrow(/row-level security/)
    await expect(put('elsewhere/ffffffff-ffff-4fff-8fff-ffffffffffff.webp')).rejects.toThrow(/row-level security/)
  })
})

describe('database validation', () => {
  const attempt = (sql: string) => run(ADMIN.id, sql)
  it.each([
    ['javascript: social link', `insert into public.social_links (label, url) values ('x', 'javascript:alert(1)')`],
    ['data: repository URL', `insert into public.projects (slug, title, repo_url) values ('a', 'a', 'data:text/html,hi')`],
    ['javascript: timeline link', `insert into public.timeline_entries (title, category, links) values ('a', 'b', '[{"label":"x","url":"javascript:alert(1)"}]')`],
    ['protocol-relative timeline link', `insert into public.timeline_entries (title, category, links) values ('a', 'b', '[{"label":"x","url":"//evil.test"}]')`],
    ['month without year', `insert into public.timeline_entries (title, category, month) values ('a', 'b', 3)`],
    ['month 13', `insert into public.timeline_entries (title, category, month, year) values ('a', 'b', 13, 2026)`],
    ['blank title', `insert into public.projects (slug, title) values ('b', '   ')`],
    ['bad slug', `insert into public.projects (slug, title) values ('Not A Slug', 'a')`],
    ['duplicate slug', `insert into public.projects (slug, title) values ('live-entry', 'a')`],
    ['unknown skill status', `insert into public.skills (name, group_name, status) values ('a', 'b', 'expert')`],
    ['malformed gallery', `insert into public.projects (slug, title, gallery) values ('c', 'c', '[{"nope":1}]')`],
    ['second profile', `insert into public.profiles (id, name) values (2, 'x')`],
  ])('rejects %s', async (_name, sql) => {
    await expect(attempt(sql)).rejects.toThrow()
  })
})
