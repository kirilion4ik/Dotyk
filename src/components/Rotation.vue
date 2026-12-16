<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { calm, t } from '../app.js'

// Six photos stand in the six zones and move the way players do: clockwise, zone 2 goes to serve from zone 1.
const PHOTOS = ['floor', 'gym', 'block', 'spike', 'ready', 'thirteen']
// column, row of each stop, clockwise; stop 0 is zone 1
const STOPS = [[2, 1], [1, 1], [0, 1], [0, 0], [1, 0], [2, 0]]
const turn = ref(0)
const root = ref(null)
const at = (i) => STOPS[(i + turn.value) % 6]
let timer, eye, seen
const next = () => turn.value++
function go() {
  next()
  clearInterval(timer)
  if (!calm) timer = setInterval(() => seen && next(), 3200)
}
onMounted(() => {
  if (calm) return
  eye = new IntersectionObserver(([e]) => (seen = e.isIntersecting), { threshold: 0.4 })
  eye.observe(root.value)
  timer = setInterval(() => seen && next(), 3200)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  eye?.disconnect()
})
</script>

<template>
  <section class="rotation">
    <div class="text">
      <h2>{{ t('rotation.title') }}</h2>
      <p class="lead">{{ t('rotation.text') }}</p>
      <button class="btn" type="button" @click="go">{{ t('rotation.button') }}</button>
    </div>
    <ul ref="root" class="six">
      <li v-for="(p, i) in PHOTOS" :key="p" :style="{ translate: `${at(i)[0] * 100}% ${at(i)[1] * 100}%`, zIndex: at(i)[1] }"><img :src="`/photos/${p}.webp`" :srcset="`/photos/${p}-m.webp 700w, /photos/${p}.webp 1600w`" sizes="34vw" :alt="t('photos')[p]" loading="lazy" /></li>
    </ul>
  </section>
</template>

<style scoped>
.rotation { background: var(--white); }
.text { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 1.4rem clamp(2rem, 6vw, 6rem); align-items: end; padding: clamp(4rem, 8vw, 7rem) var(--edge) clamp(2rem, 4vw, 3.5rem); }
.text h2 { grid-row: span 2; }
.text .btn { justify-self: start; }
.six { position: relative; height: min(52vw, 100svh); overflow: hidden; border-top: 8px solid var(--ink); }
.six li { position: absolute; left: 0; top: 0; width: 33.334%; height: 50%; overflow: hidden; border: 3px solid var(--white); transition: translate 0.95s cubic-bezier(0.7, 0, 0.2, 1); }
.six img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 35%; }
@media (max-width: 860px) { .text { grid-template-columns: minmax(0, 1fr); } .six { height: 96vw; } }
</style>
