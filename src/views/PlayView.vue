<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, count, day, errorText, length, loadShop, locale, money, shop, t } from '../app.js'
import Court from '../components/Court.vue'

const route = useRoute()
const router = useRouter()
const el = ref(null)
const form = reactive({ key: route.query.s || '', spot: null, name: '', phone: '', agree: false })
const fields = ref({})
const error = ref('')
const busy = ref(false)
const session = computed(() => shop.sessions.find((s) => s.key === form.key))
const zone = computed(() => form.spot && ((form.spot - 1) % 6) + 1)

// Someone can take the spot, or the admin can drop the session, while the form is open.
watch(() => shop.sessions, (list) => { if (!session.value) form.key = (list.find((s) => s.taken.length < 12) || list[0])?.key || '' }, { immediate: true })
watch(session, (s) => { if (s?.taken.includes(form.spot)) form.spot = null })

async function send() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  fields.value = {}
  try {
    const { token } = await api('/bookings', { method: 'POST', body: { ...form } })
    sessionStorage.setItem('dotyk_fresh', token)
    loadShop()
    await router.push({ name: 'spot', params: { locale: locale.value, token } })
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
    <p v-if="shop.state === 'loading'">{{ t('loading') }}</p>
    <p v-else-if="shop.state === 'error'">{{ t('shopError') }} <button class="link" type="button" @click="loadShop">{{ t('retry') }}</button></p>
    <p v-else-if="!session" class="lead">{{ t('play.empty') }}</p>
    <form v-else novalidate @input="fields = {}; error = ''" @submit.prevent="send">
      <fieldset class="dates">
        <legend class="hidden">{{ t('play.session') }}</legend>
        <label v-for="s in shop.sessions" :key="s.key" class="date">
          <input v-model="form.key" type="radio" name="session" :value="s.key" :disabled="s.taken.length >= 12" />
          <span class="num"><b>{{ day(s.date, { weekday: 'short' }) }}, {{ day(s.date, { day: 'numeric', month: 'short' }) }}</b>{{ s.hour }}:00, {{ t(`kinds.${s.kind}.short`) }}<small>{{ s.taken.length >= 12 ? t('play.full') : count('free', 12 - s.taken.length) }}</small></span>
        </label>
      </fieldset>

      <div class="floor">
        <fieldset>
          <legend class="lead">{{ t('play.pick') }}</legend>
          <Court v-model="form.spot" :taken="session.taken" :invalid="!!fields.spot" />
          <p v-if="fields.spot" class="error">{{ t('fields.spot') }}</p>
          <p v-else class="lead role" aria-live="polite">{{ zone ? t('play.mine', { side: t(`court.${form.spot > 6 ? 'b' : 'a'}`), zone, role: t('roles')[zone - 1] }) : t('play.none') }}</p>
        </fieldset>

        <div class="side">
          <h2>{{ t(`kinds.${session.kind}.name`) }}</h2>
          <p class="num"><strong>{{ day(session.date, { weekday: 'long', day: 'numeric', month: 'long' }) }}, {{ session.hour }}:00</strong><br />{{ length(session.minutes) }}, {{ money(session.price) }}<br />{{ t(`kinds.${session.kind}.text`) }}</p>
          <label class="field"><span>{{ t('play.name') }}</span><input v-model="form.name" class="input" autocomplete="name" maxlength="80" :aria-invalid="!!fields.name" /><span v-if="fields.name" class="error">{{ t('fields.name') }}</span></label>
          <label class="field"><span>{{ t('play.phone') }}</span><input v-model="form.phone" class="input num" type="tel" autocomplete="tel" maxlength="32" placeholder="+380" :aria-invalid="!!fields.phone" /><span v-if="fields.phone" class="error">{{ t('fields.phone') }}</span></label>
          <label class="check"><input v-model="form.agree" type="checkbox" :aria-invalid="!!fields.agree" /><span>{{ t('play.agree') }}<span v-if="fields.agree" class="error"><br />{{ t('fields.agree') }}</span></span></label>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <button class="btn num" type="submit" :disabled="busy">{{ busy ? t('play.sending') : t('play.send', { price: money(session.price) }) }}</button>
          <p>{{ t('play.pay') }}</p>
        </div>
      </div>
    </form>
  </section>
</template>

<style scoped>
.play { min-height: 100svh; background: var(--mint); }
form { margin-top: clamp(1.2rem, 2.6vw, 2.2rem); }
.dates { display: flex; gap: 6px; margin: 0 calc(var(--edge) * -1); padding: 4px var(--edge) 12px; overflow-x: auto; scrollbar-width: thin; scrollbar-color: var(--deep) transparent; }
.date { position: relative; flex: none; }
.date input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.date > span { display: grid; min-width: 9.6rem; padding: 0.7rem 1rem; border-radius: 12px; background: var(--white); line-height: 1.35; transition: background-color 0.3s, color 0.3s; }
.date b { font-weight: 700; }
.date small { font-size: 0.92rem; }
.date input:hover:not(:disabled) + span { background: #e3faef; }
.date input:checked + span { background: var(--ink); color: var(--white); }
.date input:disabled + span { background: none; text-decoration: line-through; }
.date input:focus-visible + span { outline: 3px solid var(--ink); outline-offset: 2px; }
.floor { display: grid; grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr); gap: 2rem clamp(1.6rem, 4vw, 4rem); align-items: start; margin-top: clamp(1.4rem, 3vw, 2.4rem); }
.floor legend { margin-bottom: 1.4rem; }
.floor .court { box-shadow: 0 0 0 clamp(14px, 2.4vw, 36px) var(--deep); margin: clamp(14px, 2.4vw, 36px); }
.floor .error, .role { margin: 1.4rem clamp(14px, 2.4vw, 36px) 0; }
.side { display: grid; gap: 1.1rem; }
.side .field .error, .side > .error { margin: 0; }
.side h2 { font-size: clamp(1.6rem, 2.4vw, 2.3rem); line-height: 1.08; }
@media (max-width: 960px) { .floor { grid-template-columns: minmax(0, 1fr); } }
</style>
