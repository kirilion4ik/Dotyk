import schema from './schema.sql'

const SPAN = 14 // how many days ahead can be booked
const STATUSES = ['new', 'came', 'cancelled']

class HttpError extends Error {
  constructor(status, code, fields) {
    super(code)
    this.status = status
    this.body = { error: code, ...(fields && { fields }) }
  }
}
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } })

const kyivToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date())
const addDays = (date, n) => new Date(Date.parse(`${date}T00:00Z`) + n * 864e5).toISOString().slice(0, 10)

// ---------- input

async function body(request) {
  // A cross-site form cannot send this type, so it doubles as the CSRF check.
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new HttpError(415, 'json_only')
  try {
    const data = await request.json()
    if (data && typeof data === 'object') return data
  } catch {}
  throw new HttpError(400, 'bad_request')
}
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

async function limit(db, key, max, seconds) {
  const now = Math.floor(Date.now() / 1000)
  const [, count] = await db.batch([
    db.prepare('DELETE FROM attempts WHERE at < ?').bind(now - 3600),
    db.prepare('SELECT count(*) AS n FROM attempts WHERE key = ? AND at > ?').bind(key, now - seconds)
  ])
  if (count.results[0].n >= max) throw new HttpError(429, 'too_many')
  await db.prepare('INSERT INTO attempts (key, at) VALUES (?, ?)').bind(key, now).run()
}
const ip = (request) => request.headers.get('cf-connecting-ip') || 'local'

// ---------- admin session: a signed expiry, so there is nothing to store

const enc = new TextEncoder()
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
async function sign(value, secret) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(value)))
}
function same(a, b) {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}
async function requireAdmin(request, env) {
  if (!env.ADMIN_PASSWORD) throw new HttpError(503, 'admin_not_configured')
  const [exp, mac] = (request.headers.get('cookie')?.match(/(?:^|;\s*)dotyk_admin=([^;]+)/)?.[1] || '').split('.')
  if (!mac || !(Number(exp) > Date.now()) || !same(mac, await sign(exp, env.ADMIN_PASSWORD))) throw new HttpError(401, 'unauthorized')
}
const cookie = (request, value, age) =>
  `dotyk_admin=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${age}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`

// ---------- bookings

// Sessions from tomorrow on, each with the spots already taken
async function sessions(db) {
  const today = kyivToday()
  const [slots, rows] = await db.batch([
    db.prepare('SELECT * FROM slots WHERE is_active ORDER BY hour'),
    db.prepare(`SELECT slot_id, date, spot FROM bookings WHERE status <> 'cancelled' AND date > ?`).bind(today)
  ])
  return Array.from({ length: SPAN }, (_, i) => addDays(today, i + 1)).flatMap((date) => {
    const weekday = new Date(`${date}T00:00Z`).getUTCDay() || 7
    return slots.results.filter((s) => s.weekday === weekday).map(({ is_active, weekday: _, id, ...s }) => ({
      ...s, slot: id, date, key: `${date}-${id}`,
      taken: rows.results.filter((r) => r.slot_id === id && r.date === date).map((r) => r.spot).sort((a, b) => a - b)
    }))
  })
}

async function createBooking(request, env) {
  const db = env.DB
  const b = await body(request)
  const fields = {}
  const name = text(b.name, 80)
  const phone = text(b.phone, 32).replace(/[\s()-]/g, '')
  const spot = Number(b.spot)
  if (name.length < 2) fields.name = 'required'
  if (!/^\+?\d{9,15}$/.test(phone)) fields.phone = 'phone'
  if (!b.agree) fields.agree = 'required'
  if (!Number.isInteger(spot) || spot < 1 || spot > 12) fields.spot = 'required'
  if (Object.keys(fields).length) throw new HttpError(422, 'invalid', fields)
  await limit(db, `booking:${ip(request)}`, 12, 3600)

  const s = (await sessions(db)).find((x) => x.key === b.key)
  if (!s) throw new HttpError(409, 'session_gone')
  const token = crypto.randomUUID().replaceAll('-', '')
  try {
    await db.prepare('INSERT INTO bookings (token, slot_id, date, hour, spot, name, phone, price) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(token, s.slot, s.date, s.hour, spot, name, phone, s.price).run()
  } catch (e) {
    // Two people went for one spot: the unique index lets one in.
    if (/UNIQUE/.test(e.message)) throw new HttpError(409, 'spot_gone')
    throw e
  }
  return json({ token }, 201)
}

const BOOKING = 'SELECT b.*, s.kind, s.minutes FROM bookings b JOIN slots s ON s.id = b.slot_id'
async function bookingByToken(db, token) {
  const row = await db.prepare(`${BOOKING} WHERE b.token = ?`).bind(token).first()
  if (!row) throw new HttpError(404, 'not_found')
  return row
}
const canCancel = (b) => b.status === 'new' && b.date > kyivToday()

// ---------- routes

async function route(request, env, method, path) {
  const db = env.DB
  let m
  if (method === 'GET' && path === '/shop') return json({ sessions: await sessions(db) })
  if (method === 'POST' && path === '/bookings') return createBooking(request, env)
  if (method === 'GET' && (m = path.match(/^\/bookings\/([0-9a-f]{32})$/))) {
    const { id, phone, ...b } = await bookingByToken(db, m[1])
    return json({ ...b, can_cancel: canCancel(b) })
  }
  if (method === 'POST' && (m = path.match(/^\/bookings\/([0-9a-f]{32})\/cancel$/))) {
    await body(request)
    if (!canCancel(await bookingByToken(db, m[1]))) throw new HttpError(409, 'too_late')
    await db.prepare(`UPDATE bookings SET status = 'cancelled' WHERE token = ?`).bind(m[1]).run()
    return json({ ok: true })
  }

  if (path === '/admin/login' && method === 'POST') {
    if (!env.ADMIN_PASSWORD) throw new HttpError(503, 'admin_not_configured')
    const { password } = await body(request)
    await limit(db, `login:${ip(request)}`, 8, 900)
    if (typeof password !== 'string' || !same(await sign(password, 'compare'), await sign(env.ADMIN_PASSWORD, 'compare'))) throw new HttpError(401, 'wrong_password')
    const exp = String(Date.now() + 12 * 3600e3)
    return json({ ok: true }, 200, { 'set-cookie': cookie(request, `${exp}.${await sign(exp, env.ADMIN_PASSWORD)}`, 12 * 3600) })
  }
  if (path.startsWith('/admin/')) {
    await requireAdmin(request, env)
    if (path === '/admin/logout' && method === 'POST') return json({ ok: true }, 200, { 'set-cookie': cookie(request, '', 0) })
    if (path === '/admin/board' && method === 'GET') {
      const [rows, slots] = await db.batch([
        db.prepare(`${BOOKING} WHERE b.date >= ? ORDER BY b.date, b.hour, b.spot`).bind(addDays(kyivToday(), -30)),
        db.prepare('SELECT * FROM slots ORDER BY weekday, hour')
      ])
      return json({ bookings: rows.results, slots: slots.results })
    }
    if (method === 'PATCH' && (m = path.match(/^\/admin\/bookings\/(\d+)$/))) {
      const { status } = await body(request)
      if (!STATUSES.includes(status)) throw new HttpError(422, 'invalid')
      // The spot of a cancelled booking may be taken by someone else, so it stays cancelled.
      const r = await db.prepare(`UPDATE bookings SET status = ? WHERE id = ? AND status <> 'cancelled'`).bind(status, Number(m[1])).run()
      if (!r.meta.changes) throw new HttpError(422, 'invalid')
      return json({ ok: true })
    }
    if (method === 'PATCH' && (m = path.match(/^\/admin\/slots\/(\d+)$/))) {
      const b = await body(request)
      const [price, hour, minutes] = [b.price, b.hour, b.minutes].map(Number)
      const ok = (v, min, max) => Number.isInteger(v) && v >= min && v <= max
      if (!ok(price, 1, 100000) || !ok(hour, 6, 22) || !ok(minutes, 30, 240)) throw new HttpError(422, 'invalid')
      const r = await db.prepare('UPDATE slots SET price = ?, hour = ?, minutes = ?, is_active = ? WHERE id = ?').bind(price, hour, minutes, b.is_active ? 1 : 0, Number(m[1])).run()
      if (!r.meta.changes) throw new HttpError(404, 'not_found')
      return json({ ok: true })
    }
  }
  throw new HttpError(404, 'not_found')
}

// shortcut: the schema is created on the first request, switch to `wrangler d1 migrations` once it has to change on live data
let ready
const prepare = (db) => (ready ||= db.batch(schema.replace(/--.*$/gm, '').split(/;\s*$/m).map((s) => s.trim()).filter(Boolean).map((s) => db.prepare(s)))
  .catch((e) => { ready = null; throw e }))

// Pages are saved HTML files. `/` picks the language, private addresses get an empty page that the app fills in, an unknown address is a real 404.
function page(request, env, url) {
  if (url.pathname === '/') {
    const lang = request.headers.get('cookie')?.match(/\blang=(uk|en)\b/)?.[1] || (/^(uk|ru)/i.test(request.headers.get('accept-language') || 'uk') ? 'uk' : 'en')
    return new Response(null, { status: 302, headers: { location: `/${lang}${url.search}`, vary: 'accept-language, cookie' } })
  }
  const own = url.pathname.match(/^\/(uk|en)\/(?:admin|spot\/[^/]+)\/?$/)
  return env.ASSETS.fetch(own ? new Request(new URL(`/${own[1]}/shell`, url), request) : request)
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return page(request, env, url)
    try {
      await prepare(env.DB)
      return await route(request, env, request.method, url.pathname.slice(4))
    } catch (e) {
      if (e instanceof HttpError) return json(e.body, e.status)
      console.error(e)
      return json({ error: 'server_error' }, 500)
    }
  }
}
