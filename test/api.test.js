import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { unstable_startWorker } from 'wrangler'

let worker
let shop
const call = async (path, { method = 'GET', body, cookie, type = 'application/json', ip = '10.0.0.1' } = {}) => {
  const r = await worker.fetch(`http://localhost/api${path}`, {
    method,
    headers: { 'cf-connecting-ip': ip, ...(body && { 'content-type': type }), ...(cookie && { cookie }) },
    body: body && JSON.stringify(body)
  })
  return { status: r.status, data: await r.json(), cookie: r.headers.get('set-cookie')?.split(';')[0] }
}
const post = (path, body, more) => call(path, { method: 'POST', body, ...more })
const person = { name: 'Тест', phone: '+380 44 000 00 01', agree: true }
const taken = async (key) => (await call('/shop')).data.sessions.find((s) => s.key === key).taken

before(async () => {
  worker = await unstable_startWorker({
    config: 'wrangler.jsonc',
    bindings: { ADMIN_PASSWORD: { type: 'plain_text', value: 'test-password' } },
    dev: { persist: false, server: { port: 0 }, inspector: false, logLevel: 'error' }
  })
  shop = (await call('/shop')).data
})
after(() => worker.dispose())

test('the timetable covers two weeks and every date falls on its weekday', () => {
  assert.equal(shop.sessions.length, 14)
  const days = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 0 }
  for (const s of shop.sessions) assert.equal(new Date(`${s.date}T00:00Z`).getUTCDay(), days[s.slot])
})

test('two people want one spot, one gets it, a cancel frees it once', async () => {
  const { key } = shop.sessions[3]
  const all = await Promise.all([1, 2].map(() => post('/bookings', { ...person, key, spot: 4 })))
  assert.deepEqual(all.map((r) => r.status).sort(), [201, 409])
  assert.equal(all.find((r) => r.status === 409).data.error, 'spot_gone')
  assert.equal((await post('/bookings', { ...person, key, spot: 10 })).status, 201)
  assert.deepEqual(await taken(key), [4, 10])
  const { token } = all.find((r) => r.status === 201).data
  const row = (await call(`/bookings/${token}`)).data
  assert.equal(row.spot, 4)
  assert.equal(row.phone, undefined)
  assert.equal((await post(`/bookings/${token}/cancel`, {})).status, 200)
  assert.equal((await post(`/bookings/${token}/cancel`, {})).status, 409)
  assert.deepEqual(await taken(key), [10])
})

test('bad input is refused', async () => {
  const from = { ip: '10.0.0.3' }
  assert.deepEqual(Object.keys((await post('/bookings', { phone: 'abc' }, from)).data.fields).sort(), ['agree', 'name', 'phone', 'spot'])
  const good = { ...person, key: shop.sessions[1].key, spot: 1 }
  for (const spot of [0, 13, 1.5, 'x']) assert.equal((await post('/bookings', { ...good, spot }, from)).status, 422)
  for (const key of ['2020-01-01-1', undefined, 'zzz']) assert.equal((await post('/bookings', { ...good, key }, from)).data.error, 'session_gone')
  assert.equal((await call('/bookings', { method: 'POST', body: good, type: 'text/plain' })).status, 415)
})

test('admin needs the password, marks people and changes the timetable', async () => {
  assert.equal((await call('/admin/board')).status, 401)
  assert.equal((await call('/admin/board', { cookie: `dotyk_admin=${Date.now() + 1e6}.${'0'.repeat(64)}` })).status, 401)
  assert.equal((await post('/admin/login', { password: 'nope' })).status, 401)
  const { cookie } = await post('/admin/login', { password: 'test-password' })
  const { token } = (await post('/bookings', { ...person, key: shop.sessions[5].key, spot: 7 }, { ip: '10.0.0.4' })).data
  const row = (await call('/admin/board', { cookie })).data.bookings.find((o) => o.token === token)
  const set = (status) => call(`/admin/bookings/${row.id}`, { method: 'PATCH', body: { status }, cookie })
  assert.equal((await set('came')).status, 200)
  assert.equal((await post(`/bookings/${token}/cancel`, {})).status, 409)
  assert.equal((await set('cancelled')).status, 200)
  assert.equal((await set('new')).status, 422)
  const save = (body) => call('/admin/slots/7', { method: 'PATCH', body, cookie })
  assert.equal((await save({ price: 300, hour: 25, minutes: 90, is_active: true })).status, 422)
  assert.equal((await save({ price: 300, hour: 18, minutes: 90, is_active: false })).status, 200)
  assert.equal((await call('/shop')).data.sessions.length, 12)
})
