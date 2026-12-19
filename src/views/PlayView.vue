<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, count, day, errorText, length, loadShop, locale, money, shop, t } from '../app.js'
import Court from '../components/Court.vue'
import DemoNote from '../components/DemoNote.vue'

const route = useRoute()
const router = useRouter()
const el = ref(null)
const form = reactive({ key: String(route.query.s || ''), spot: Number(route.query.spot) || null, name: '', phone: '', agree: false })
const fields = ref({})
const error = ref('')
const busy = ref(false)
const session = computed(() => shop.sessions.find((s) => s.key === form.key))
const zone = computed(() => form.spot && ((form.spot - 1) % 6) + 1)

// The nearest four days first, the rest on demand
const all = ref(false)
const dates = computed(() => {
  const map = new Map()
  for (const s of shop.sessions) map.set(s.date, [...(map.get(s.date) || []), s])
  return [...map]
})
const near = computed(() => (all.value || dates.value.slice(4).some(([d]) => d === session.value?.date) ? dates.value : dates.value.slice(0, 4)))
const note = ref('') // why the visitor has to choose again
const place = computed(() => zone.value && t('play.place', { side: t(`court.${form.spot > 6 ? 'b' : 'a'}`), zone: zone.value }))
const when = (s, long) => `${day(s.date, long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'long' })}, ${s.hour}:00`

// Someone can take the spot, or the admin can drop the session, while the form is open.
watch(() => shop.sessions, (list) => {
  if (session.value || !list.length) return
  if (form.key) { note.value = t('play.gone'); form.spot = null }
  form.key = (list.find((s) => s.taken.length < 12) || list[0]).key
}, { immediate: true })
watch(session, (s, old) => {
  if (!s || !form.spot) return
  // A spot belongs to one session: another session asks for it again.
  if (old && old.key !== s.key) note.value = t('play.again')
  else if (!s.taken.includes(form.spot) && form.spot <= 12) return
  form.spot = null
}, { immediate: true })
watch(() => form.spot, (n) => { if (n) note.value = '' })
// The choice lives in the address: reload, "back" and the language switch keep it. Personal details never go there.
watch(() => [session.value?.key, form.spot], ([s, spot]) => {
  if (s && route.name === 'play') router.replace({ query: { s, spot: spot || undefined }, hash: route.hash })
}, { immediate: true })
const fill = () => Object.assign(form, { name: t('demoNote.name'), phone: '+380 00 000 00 00', agree: true })

async function send() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  fields.value = {}
  try {
    const { token } = await api('/bookings', { method: 'POST', body: { ...form } })
    sessionStorage.setItem('dotyk_fresh', token)
    await router.push({ name: 'spot', params: { locale: locale.value, token } })
    loadShop() // only after the page has changed: the new days would rewrite the address and cancel the move
  } catch (e) {
    error.value = errorText(e)
    fields.value = e.fields || (e.message === 'spot_gone' ? { spot: 'required' } : {})
    if (e.status === 409) await loadShop()
    await nextTick()
    el.value?.querySelector('[aria-invalid=true]:not(:disabled)')?.focus()
  }
  busy.value = false
}
</script>

<template>
  <section ref="el" class="page play">
    <h1>{{ t('play.title') }}</h1>
    <p class="lead">{{ t('play.lead') }}</p>
    <div class="live" :data-live="t('loading')">
    <p v-if="shop.state === 'loading'" role="status">{{ t('loading') }}</p>
    <p v-else-if="shop.state === 'error'" role="alert">{{ t('shopError') }} <button class="link" type="button" @click="loadShop">{{ t('retry') }}</button></p>
    <p v-else-if="!session" class="lead">{{ t('play.empty') }}</p>
    <form v-else novalidate @input="fields = {}; error = ''" @submit.prevent="send">
      <fieldset>
        <legend class="hidden">{{ t('play.session') }}</legend>
        <div class="dates num">
          <div v-for="[d, list] in near" :key="d" class="date">
            <p>{{ day(d, { weekday: 'short' }) }}, {{ day(d, { day: 'numeric', month: 'long' }) }}</p>
            <label v-for="s in list" :key="s.key">
              <input v-model="form.key" type="radio" name="session" :value="s.key" :disabled="s.taken.length >= 12" />
              <span><b>{{ s.hour }}:00, {{ t(`kinds.${s.kind}.short`) }}</b><small>{{ s.taken.length >= 12 ? t('play.full') : count('free', 12 - s.taken.length) }}</small></span>
            </label>
          </div>
        </div>
        <button v-if="near.length < dates.length" class="link" type="button" @click="all = true">{{ t('play.more') }}</button>
      </fieldset>

      <section class="facts num" aria-live="polite">
        <h2>{{ t(`kinds.${session.kind}.name`) }}</h2>
        <dl>
          <div><dt>{{ t('play.when') }}</dt><dd>{{ when(session, true) }}</dd></div>
          <div><dt>{{ t('play.level') }}</dt><dd>{{ t(`kinds.${session.kind}.level`) }}</dd></div>
          <div><dt>{{ t('play.format') }}</dt><dd>{{ t(`kinds.${session.kind}.format`) }}, {{ length(session.minutes) }}</dd></div>
          <div><dt>{{ t('play.price') }}</dt><dd>{{ money(session.price) }}</dd></div>
        </dl>
      </section>

      <div class="floor">
        <fieldset>
          <legend class="lead">{{ t('play.pick') }}</legend>
          <p v-if="note" class="note" role="status">{{ note }}</p>
          <Court v-model="form.spot" :taken="session.taken" :invalid="!!fields.spot" />
          <p v-if="fields.spot" class="error">{{ t('fields.spot') }}</p>
          <p v-else class="role">{{ zone ? `${place}. ${t('roles')[zone - 1]}` : t('play.none') }}</p>
          <label class="field list"><span>{{ t('play.list') }}</span>
            <select v-model="form.spot" class="input">
              <option :value="null">{{ t('play.choose') }}</option>
              <optgroup v-for="side in ['a', 'b']" :key="side" :label="t(`court.${side}`)">
                <option v-for="(role, i) in t('roles')" :key="i" :value="i + 1 + (side === 'b' ? 6 : 0)" :disabled="session.taken.includes(i + 1 + (side === 'b' ? 6 : 0))">{{ i + 1 }}. {{ role }}{{ session.taken.includes(i + 1 + (side === 'b' ? 6 : 0)) ? ` (${t('court.taken')})` : '' }}</option>
              </optgroup>
            </select>
          </label>
        </fieldset>

        <div class="side">
          <DemoNote @fill="fill" />
          <label class="field"><span>{{ t('play.name') }}</span><input v-model="form.name" class="input" autocomplete="off" maxlength="80" :placeholder="t('demoNote.name')" :aria-invalid="!!fields.name" /><span v-if="fields.name" class="error">{{ t('fields.name') }}</span></label>
          <label class="field"><span>{{ t('play.phone') }}</span><input v-model="form.phone" class="input num" type="tel" autocomplete="off" maxlength="32" placeholder="+380 00 000 00 00" :aria-invalid="!!fields.phone" /><span v-if="fields.phone" class="error">{{ t('fields.phone') }}</span></label>
          <label class="check"><input v-model="form.agree" type="checkbox" :aria-invalid="!!fields.agree" /><span>{{ t('play.agree') }}<span v-if="fields.agree" class="error"><br />{{ t('fields.agree') }}</span></span></label>
          <p class="sum num" aria-live="polite"><b>{{ t(`kinds.${session.kind}.name`) }}</b><br />{{ when(session) }}<br />{{ place || t('fields.spot') }}</p>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <button class="btn num" type="submit" :disabled="busy">{{ busy ? t('play.sending') : t('play.send', { price: money(session.price) }) }}</button>
          <p>{{ t('play.pay') }}</p>
        </div>
      </div>
    </form>
    </div>
  </section>
</template>

<style scoped>
.play { min-height: 100svh; background: var(--mint); }
.live { min-height: 70svh; margin-top: clamp(0.9rem, 2.6vw, 2rem); }
.dates { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(9.4rem, 100%), 1fr)); gap: 0.9rem 8px; align-items: start; }
.date { display: grid; gap: 6px; }
.date p { font-weight: 700; }
.date label { position: relative; display: block; }
.date input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.date span { display: grid; min-height: 56px; align-content: center; padding: 0.5rem 0.9rem; border-radius: 12px; background: var(--white); line-height: 1.35; transition: background-color 0.3s, color 0.3s; }
.date b { font-weight: 600; }
.date small { font-size: 0.92rem; }
.date input:hover:not(:disabled) + span { background: #e3faef; }
.date input:checked + span { background: var(--ink); color: var(--white); box-shadow: inset 0 0 0 3px var(--ink), inset 0 0 0 5px var(--white); }
.date input:disabled + span { background: none; text-decoration: line-through; }
.date input:focus-visible + span { outline: 3px solid var(--ink); outline-offset: 2px; }
.facts { margin-top: 1.3rem; padding: 1.1rem 0; border-block: 4px solid var(--ink); }
.facts h2 { font-size: clamp(1.4rem, 2.4vw, 2.3rem); line-height: 1.08; }
.facts dl { display: flex; flex-wrap: wrap; gap: 0.5rem 2.4rem; margin-top: 0.7rem; }
.facts dt { font-size: 0.95rem; }
.facts dd { font-weight: 700; }
.note { margin-bottom: 1rem; padding: 0.7rem 1rem; border-radius: 12px; background: var(--white); font-weight: 600; }
.list { margin: 1.1rem clamp(14px, 2.4vw, 36px) 0; }
.sum { padding: 0.9rem 1.1rem; border-radius: 12px; background: var(--white); }
.floor { display: grid; grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr); gap: 2rem clamp(1.6rem, 4vw, 4rem); align-items: start; margin-top: clamp(1.4rem, 3vw, 2.4rem); }
.floor legend { margin-bottom: 1.4rem; }
.floor .court { box-shadow: 0 0 0 clamp(14px, 2.4vw, 36px) var(--deep); margin: clamp(14px, 2.4vw, 36px); }
.floor .error, .role { margin: 1.4rem clamp(14px, 2.4vw, 36px) 0; }
.side { display: grid; gap: 1.1rem; }
.side .field .error, .side > .error { margin: 0; }
@media (max-width: 960px) { .floor { grid-template-columns: minmax(0, 1fr); } }
</style>
