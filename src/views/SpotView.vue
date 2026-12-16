<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { api, calm, day, errorText, length, loadShop, locale, money, t } from '../app.js'
import Court from '../components/Court.vue'
import Rain from '../components/Rain.vue'

const route = useRoute()
const row = ref(null)
const fresh = !calm && sessionStorage.getItem('dotyk_fresh') === route.params.token
sessionStorage.removeItem('dotyk_fresh')
const error = ref('')
const asking = ref(false)
const busy = ref(false)
const zone = computed(() => ((row.value.spot - 1) % 6) + 1)

async function load() {
  error.value = ''
  try {
    row.value = await api(`/bookings/${route.params.token}`)
  } catch (e) {
    error.value = e.status === 404 ? t('spot.missing') : errorText(e)
  }
}
async function cancel() {
  busy.value = true
  let failed = ''
  try {
    await api(`/bookings/${route.params.token}/cancel`, { method: 'POST', body: {} })
    loadShop()
  } catch (e) {
    failed = errorText(e)
  }
  await load()
  error.value ||= failed
  asking.value = busy.value = false
}
onMounted(load)
</script>

<template>
  <section class="page spot" :class="row?.status">
    <template v-if="row">
      <Rain v-if="fresh" />
      <div class="info">
        <h1>{{ t(`spot.${row.status}`) }}</h1>
        <p class="lead">{{ t(`spot.about.${row.status}`) }}</p>
        <dl v-if="row.status !== 'cancelled'" class="num">
          <div><dt>{{ t('spot.what') }}</dt><dd>{{ t(`kinds.${row.kind}.name`) }}, {{ length(row.minutes) }}</dd></div>
          <div><dt>{{ t('spot.when') }}</dt><dd>{{ day(row.date, { weekday: 'long', day: 'numeric', month: 'long' }) }}, {{ row.hour }}:00</dd></div>
          <div><dt>{{ t('spot.where') }}</dt><dd>{{ t('foot.address') }}</dd></div>
          <div><dt>{{ t('spot.place') }}</dt><dd>{{ t('court.spot', { side: t(`court.${row.spot > 6 ? 'b' : 'a'}`), zone }) }}</dd></div>
          <div><dt>{{ t('spot.price') }}</dt><dd>{{ money(row.price) }}</dd></div>
        </dl>
        <p v-if="row.status === 'new'">{{ t('spot.keep') }}</p>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <div v-if="row.can_cancel" class="act">
          <button v-if="!asking" class="btn btn--quiet" type="button" @click="asking = true">{{ t('spot.cancel') }}</button>
          <template v-else>
            <p>{{ t('spot.sure') }}</p>
            <button class="btn" type="button" @click="asking = false">{{ t('spot.no') }}</button>
            <button class="btn btn--quiet" type="button" :disabled="busy" @click="cancel">{{ t('spot.yes') }}</button>
          </template>
        </div>
        <RouterLink v-else class="btn" :to="{ name: 'play', params: { locale } }">{{ t('spot.again') }}</RouterLink>
      </div>
      <div class="floor" inert><Court :model-value="row.status === 'cancelled' ? null : row.spot" /></div>
    </template>
    <div v-else-if="error" class="info"><p class="lead" role="alert">{{ error }}</p><button class="btn" type="button" @click="load">{{ t('retry') }}</button></div>
    <p v-else>{{ t('loading') }}</p>
  </section>
</template>

<style scoped>
.spot { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 2.4rem clamp(2rem, 5vw, 5rem); align-items: center; min-height: 100svh; background: var(--mint); }
.spot.cancelled { background: var(--white); }
.info { display: grid; justify-items: start; gap: 1.3rem; overflow-wrap: anywhere; }
h1 { font-size: clamp(2rem, 4.4vw, 4.4rem); }
dl { width: 100%; border-top: 3px solid var(--ink); }
dl div { display: grid; grid-template-columns: 6.5rem minmax(0, 1fr); gap: 1rem; padding: 0.65rem 0; border-bottom: 1px solid var(--line); }
dt { color: var(--soft); }
dd { font-weight: 650; }
.act { display: flex; flex-wrap: wrap; align-items: center; gap: 0.8rem 1rem; }
.act p { width: 100%; font-size: 1.2rem; font-weight: 700; }
.floor { padding: clamp(14px, 2.4vw, 36px); background: var(--deep); }
@media (max-width: 900px) { .spot { grid-template-columns: minmax(0, 1fr); } }
</style>
