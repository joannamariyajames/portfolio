// TEST DOUBLE, not Supabase. It speaks the subset of the Auth, REST and Storage
// HTTP APIs this app uses, and executes every data and storage request against
// the real migrations under the caller's database role, so RLS decides access.
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { ADMIN, VISITOR, asCaller, createDatabase } from './database.mjs'

const port = Number(process.env.FAKE_SUPABASE_PORT ?? 54399)
let db = await createDatabase()
const sessions = new Map()
const files = new Map()
const signed = new Map()

const TABLES = ['profiles', 'projects', 'timeline_entries', 'skills', 'hobbies', 'social_links']
const ident = (name) => {
  if (!/^[a-z_]+$/.test(name)) throw Object.assign(new Error('bad identifier'), { code: '42703' })
  return `"${name}"`
}

const read = async (req) => {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return Buffer.concat(chunks)
}
const send = (res, status, body, headers = {}) => {
  const raw = Buffer.isBuffer(body)
  res.writeHead(status, {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    ...(raw || body === undefined ? {} : { 'content-type': 'application/json' }),
    ...headers,
  })
  res.end(body === undefined ? undefined : raw ? body : JSON.stringify(body))
}

const caller = (req) => {
  const token = req.headers.authorization?.replace(/^Bearer /, '')
  return sessions.get(token) ?? null
}

const userBody = (user) => ({ id: user.id, email: user.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' })

function issue(user) {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const token = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: user.id, role: 'authenticated', exp, jti: randomUUID() })}.test`
  sessions.set(token, user.id)
  return { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: randomUUID(), user: userBody(user) }
}

function filters(params, values) {
  const clauses = []
  for (const [key, value] of params) {
    if (['select', 'order', 'limit', 'on_conflict', 'columns'].includes(key)) continue
    const [op, ...rest] = value.split('.')
    if (op !== 'eq') throw Object.assign(new Error(`unsupported filter ${op}`), { code: '0A000' })
    values.push(rest.join('.'))
    clauses.push(`${ident(key)}::text = $${values.length}`)
  }
  return clauses.length ? ` where ${clauses.join(' and ')}` : ''
}

async function rest(req, res, url, userId) {
  const [, , , name, fn] = url.pathname.split('/')
  const body = ['POST', 'PATCH'].includes(req.method) ? JSON.parse((await read(req)).toString() || '{}') : null

  if (name === 'rpc') {
    const result = await asCaller(db, userId, async (tx) => {
      if (fn === 'is_admin') return (await tx.query('select public.is_admin() as v')).rows[0].v
      if (fn === 'set_sort_order') {
        await tx.query('select public.set_sort_order($1, $2::uuid[])', [body.target, `{${body.ids.join(',')}}`])
        return null
      }
      throw Object.assign(new Error('unknown function'), { code: '42883' })
    })
    return send(res, 200, result)
  }
  if (!TABLES.includes(name)) return send(res, 404, { code: '42P01', message: 'unknown table' })
  const table = `public.${ident(name)}`
  const values = []
  let sql

  if (req.method === 'GET') {
    const where = filters(url.searchParams, values)
    const order = url.searchParams.get('order')
    const by = order ? ` order by ${order.split(',').map((o) => { const [c, d] = o.split('.'); return `${ident(c)} ${d === 'desc' ? 'desc' : 'asc'}` }).join(', ')}` : ''
    sql = `select * from ${table}${where}${by}`
  } else if (req.method === 'POST') {
    const columns = Object.keys(body).map(ident)
    values.push(JSON.stringify(body))
    const upsert = req.headers.prefer?.includes('resolution=merge-duplicates')
    sql = `insert into ${table} (${columns}) select ${columns} from jsonb_populate_record(null::${table}, $1::jsonb)` +
      (upsert ? ` on conflict (id) do update set ${columns.map((c) => `${c} = excluded.${c}`)}` : '') + ' returning *'
  } else if (req.method === 'PATCH') {
    const columns = Object.keys(body).map(ident)
    values.push(JSON.stringify(body))
    const where = filters(url.searchParams, values)
    const source = `from jsonb_populate_record(null::${table}, $1::jsonb)`
    sql = `update ${table} set ${columns.map((c) => `${c} = (select ${c} ${source})`)}${where} returning *`
  } else if (req.method === 'DELETE') {
    sql = `delete from ${table}${filters(url.searchParams, values)} returning *`
  }

  const rows = (await asCaller(db, userId, (tx) => tx.query(sql, values))).rows
  if (req.headers.accept?.includes('vnd.pgrst.object')) {
    if (rows.length !== 1) return send(res, 406, { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' })
    return send(res, req.method === 'POST' ? 201 : 200, rows[0])
  }
  return send(res, req.method === 'POST' ? 201 : 200, rows)
}

async function storage(req, res, url, userId) {
  const path = decodeURIComponent(url.pathname.replace('/storage/v1/object/', ''))

  if (path.startsWith('sign/')) {
    if (req.method === 'GET') {
      const key = signed.get(url.searchParams.get('token'))
      const file = key && files.get(key)
      if (!file || `sign/media/${key}` !== path) return send(res, 400, { message: 'invalid token' })
      return send(res, 200, file.bytes, { 'content-type': file.type })
    }
    const { paths } = JSON.parse((await read(req)).toString())
    const visible = (await asCaller(db, userId, (tx) => tx.query(`select name from storage.objects where bucket_id = 'media'`))).rows.map((r) => r.name)
    return send(res, 200, paths.map((p) => {
      if (!visible.includes(p)) return { path: p, signedURL: null, error: 'Object not found' }
      const token = randomUUID()
      signed.set(token, p)
      return { path: p, signedURL: `/object/sign/media/${p}?token=${token}`, error: null }
    }))
  }

  if (req.method === 'DELETE' && path === 'media') {
    const { prefixes } = JSON.parse((await read(req)).toString())
    const removed = []
    for (const name of prefixes) {
      const result = await asCaller(db, userId, (tx) => tx.query(`delete from storage.objects where bucket_id = 'media' and name = $1 returning name`, [name]))
      for (const row of result.rows) { files.delete(row.name); removed.push({ name: row.name }) }
    }
    return send(res, 200, removed)
  }

  if (req.method === 'POST' && path.startsWith('media/')) {
    const name = path.slice('media/'.length)
    const raw = await read(req)
    const type = req.headers['content-type'] ?? ''
    let bytes = raw
    let mime = type
    if (type.startsWith('multipart/')) {
      const form = await new Response(raw, { headers: { 'content-type': type } }).formData()
      const file = [...form.values()].find((v) => typeof v !== 'string')
      bytes = Buffer.from(await file.arrayBuffer())
      mime = file.type
    }
    const bucket = (await db.query(`select * from storage.buckets where id = 'media'`)).rows[0]
    if (bytes.length > Number(bucket.file_size_limit)) return send(res, 413, { statusCode: '413', error: 'Payload too large', message: 'The object exceeded the maximum allowed size' })
    if (!bucket.allowed_mime_types.includes(mime)) return send(res, 415, { statusCode: '415', error: 'invalid_mime_type', message: `mime type ${mime} is not supported` })
    await asCaller(db, userId, (tx) => tx.query(`insert into storage.objects (bucket_id, name) values ('media', $1)`, [name]))
    files.set(name, { bytes, type: mime })
    return send(res, 200, { Key: `media/${name}`, Id: randomUUID() })
  }
  return send(res, 404, { message: 'not implemented in test double' })
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`)
  try {
    if (req.method === 'OPTIONS') return send(res, 204)
    if (url.pathname === '/health') return send(res, 200, { ok: true })

    // Test-only controls.
    if (url.pathname === '/__test/reset') {
      await db.close()
      db = await createDatabase()
      sessions.clear(); files.clear(); signed.clear()
      return send(res, 200, { ok: true })
    }
    if (url.pathname === '/__test/files') return send(res, 200, [...files.keys()])

    if (url.pathname === '/auth/v1/token') {
      const body = JSON.parse((await read(req)).toString())
      const user = [ADMIN, VISITOR].find((u) => u.email === body.email && u.password === body.password)
      if (!user) return send(res, 400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
      return send(res, 200, issue(user))
    }
    if (url.pathname === '/auth/v1/user') {
      const user = [ADMIN, VISITOR].find((u) => u.id === caller(req))
      return user ? send(res, 200, userBody(user)) : send(res, 401, { msg: 'invalid token' })
    }
    if (url.pathname === '/auth/v1/logout') {
      sessions.delete(req.headers.authorization?.replace(/^Bearer /, ''))
      return send(res, 204)
    }
    if (url.pathname.startsWith('/rest/v1/')) return await rest(req, res, url, caller(req))
    if (url.pathname.startsWith('/storage/v1/object/')) return await storage(req, res, url, caller(req))
    return send(res, 404, { message: 'not implemented in test double' })
  } catch (error) {
    const status = error.code === '42501' ? 403 : error.code === '23505' ? 409 : 400
    if (url.pathname.startsWith('/storage/')) return send(res, status, { statusCode: String(status), error: error.code, message: error.message })
    return send(res, status, { code: error.code, message: error.message, details: error.detail ?? null, hint: null })
  }
}).listen(port, () => console.log(`Test Supabase double listening on ${port}`))
