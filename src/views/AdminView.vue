<script setup>
import { onMounted, reactive, ref } from 'vue'
import { api, day, errorText, loadShop, money, t } from '../app.js'

const signed = ref(null)
const password = ref('')
const error = ref('')
const saved = ref(0)
const board = reactive({ bookings: [], slots: [] })

// Any 401 sends the staff back to the password.
async function run(work) {
  error.value = ''
  try {
    await work()
    return true
  } catch (e) {
    if (e.status === 401 && e.message !== 'wrong_password') signed.value = false
    else error.value = errorText(e)
  }
}
const load = () => run(async () => {
  const data = await api('/admin/board')
  Object.assign(board, data, { slots: data.slots.map((s) => ({ ...s, is_active: !!s.is_active })) })
  signed.value = true
})
const login = () => run(async () => {
  await api('/admin/login', { method: 'POST', body: { password: password.value } })
  password.value = ''
  await load()
})
const logout = () => run(async () => {
  await api('/admin/logout', { method: 'POST', body: {} })
  signed.value = false
})
async function setStatus(o, status) {
  await run(() => api(`/admin/bookings/${o.id}`, { method: 'PATCH', body: { status } }))
  const message = error.value
  board.bookings = [] // a refused change must put the select back
  await load()
  error.value ||= message
  loadShop()
}
const save = (p) => run(async () => {
  saved.value = 0
  await api(`/admin/slots/${p.id}`, { method: 'PATCH', body: p })
  saved.value = p.id
  loadShop()
})
onMounted(async () => {
  await load()
  signed.value ??= false
})
</script>

<template>
  <section class="page admin">
    <form v-if="signed === false" class="login" @submit.prevent="login">
      <h1>{{ t('admin.title') }}</h1>
      <label class="field"><span>{{ t('admin.password') }}</span><input v-model="password" class="input" type="password" autocomplete="current-password" required /></label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="btn" type="submit">{{ t('admin.login') }}</button>
    </form>

    <template v-else-if="signed">
      <div class="head"><h1>{{ t('admin.bookings') }}</h1><button class="btn btn--quiet" type="button" @click="logout">{{ t('admin.logout') }}</button></div>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-if="!board.bookings.length">{{ t('admin.empty') }}</p>
      <ul class="rows">
        <li v-for="o in board.bookings" :key="o.id" :class="o.status">
          <div class="num"><strong>{{ day(o.date) }}, {{ o.hour }}:00</strong><span>{{ t(`kinds.${o.kind}.name`) }}, {{ money(o.price) }}</span></div>
          <div><strong>{{ o.name }}</strong><a class="num" :href="`tel:${o.phone}`">{{ o.phone }}</a></div>
          <p class="num">{{ t('court.spot', { side: t(`court.${o.spot > 6 ? 'b' : 'a'}`), zone: ((o.spot - 1) % 6) + 1 }) }}</p>
          <label><span class="hidden">{{ t('admin.status') }}</span><select class="input" :value="o.status" :disabled="o.status === 'cancelled'" @change="(e) => setStatus(o, e.target.value)"><option v-for="k in ['new', 'came', 'cancelled']" :key="k" :value="k">{{ t(`admin.statuses.${k}`) }}</option></select></label>
        </li>
      </ul>

      <h2>{{ t('admin.slots') }}</h2>
      <form v-for="p in board.slots" :key="p.id" class="line" @submit.prevent="save(p)">
        <strong>{{ day(`2024-01-0${p.weekday}`, { weekday: 'long' }) }}, {{ t(`kinds.${p.kind}.name`) }}</strong>
        <label v-for="k in ['price', 'hour', 'minutes']" :key="k" class="field"><span>{{ t(`admin.${k}`) }}</span><input v-model.number="p[k]" class="input num" type="number" min="1" max="1000000" step="1" required /></label>
        <label class="check"><input v-model="p.is_active" type="checkbox" />{{ t('admin.active') }}</label>
        <button class="btn" type="submit">{{ t(saved === p.id ? 'admin.saved' : 'admin.save') }}</button>
      </form>
    </template>
  </section>
</template>

<style scoped>
.admin { min-height: 100svh; background: var(--white); }
.login { display: grid; gap: 1.2rem; max-width: 420px; }
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1.5rem; }
h1 { font-size: clamp(2rem, 4vw, 3.6rem); }
h2 { margin: 4rem 0 1.2rem; font-size: 2.2rem; }
.rows li { display: grid; grid-template-columns: 1.3fr 1.5fr 1.3fr 190px; gap: 0.5rem 1.5rem; align-items: center; padding: 1rem 0; border-top: 1px solid var(--line); }
.rows li > div { display: grid; overflow-wrap: anywhere; }
.rows .cancelled > div { color: var(--soft); text-decoration: line-through; }
.line { display: grid; grid-template-columns: 1.4fr repeat(3, 1fr) auto 150px; align-items: end; gap: 1rem; padding: 1rem 0; border-top: 1px solid var(--line); }
.line > strong, .line .check { align-self: center; }
@media (max-width: 1000px) {
  .rows li { grid-template-columns: 1fr; }
  .line { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .line > strong { grid-column: 1 / -1; }
  .line .check { grid-column: 1; }
  .line .btn { padding: 0.6rem; }
}
</style>
