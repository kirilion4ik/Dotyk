<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { LOCALES, ScrollTrigger, calm, gsap, locale, portfolio, setMotion, t } from './app.js'

const route = useRoute()
const foot = ref(null)
const admin = computed(() => route.name === 'admin')
const params = computed(() => ({ locale: locale.value }))
// The same page in the other language, with its choices and its place
const there = (l) => ({ name: route.name || 'home', params: { ...route.params, locale: l }, query: route.query, hash: route.hash })

// The header leaves while reading down and comes back on the way up.
const away = ref(false)
let last = 0
let size
let ctx
function scrolled() {
  const y = scrollY
  if (Math.abs(y - last) < 7) return
  away.value = y > last && y > 200
  last = y
}
onMounted(() => {
  addEventListener('scroll', scrolled, { passive: true })
  // Late data changes the page height, so the scroll scenes have to be measured again.
  let wait
  size = new ResizeObserver(() => {
    clearTimeout(wait)
    wait = setTimeout(() => ScrollTrigger.refresh(), 150)
  })
  size.observe(document.body)
  if (calm) return
  ctx = gsap.context(() => {
    // The ball rolls along the floor of the page
    gsap.fromTo('.roll', { x: 0, rotation: 0 }, { x: () => foot.value.querySelector('.small').offsetWidth - foot.value.querySelector('.roll').offsetWidth, rotation: 620, ease: 'none', scrollTrigger: { trigger: foot.value, start: 'top bottom', end: 'bottom bottom', scrub: 0.8, invalidateOnRefresh: true } })
  }, foot.value)
})
onBeforeUnmount(() => {
  removeEventListener('scroll', scrolled)
  size.disconnect()
  ctx?.revert()
})
</script>

<template>
  <header class="bar" :class="{ away }" @focusin="away = false">
    <RouterLink class="brand big" :to="{ name: 'home', params }">{{ t('brand') }}</RouterLink>
    <div class="langs" role="group" :aria-label="t('nav.language')">
      <RouterLink v-for="l in LOCALES" :key="l" :to="there(l)" replace :lang="l" :hreflang="l">{{ l === 'uk' ? 'Укр' : 'Eng' }}</RouterLink>
    </div>
    <RouterLink v-if="!admin" class="go" :to="{ name: 'play', params }">{{ t('nav.play') }}</RouterLink>
  </header>

  <main><RouterView /></main>

  <footer ref="foot" class="foot" :class="{ plain: admin }">
    <template v-if="!admin">
      <h2>{{ t('foot.title') }}</h2>
      <p class="lead num">{{ t('foot.address') }}<br />{{ t('foot.bring') }}<br /><a href="tel:+380440000000">+380 44 000 00 00</a></p>
      <img class="roll" src="/photos/ball.webp" alt="" loading="lazy" />
    </template>
    <div class="small">
      <p>{{ t('demo') }}</p>
      <a class="link" :href="portfolio()">{{ t('back') }}</a>
      <button class="link" type="button" @click="setMotion(calm)">{{ t(calm ? 'motion.on' : 'motion.off') }}</button>
    </div>
  </footer>
</template>

<style scoped>
.bar { position: fixed; inset: 0 0 auto; z-index: 20; display: flex; align-items: center; gap: 0.4rem 1.4rem; height: var(--bar); padding: 0 var(--edge); transition: transform 0.6s var(--ease); pointer-events: none; view-transition-name: bar; }
.bar > * { pointer-events: auto; }
.bar.away { transform: translateY(-110%); }
.brand { margin-right: auto; padding: 0.6rem 1.1rem; border-radius: 24px; background: var(--white); font-size: 1.05rem; text-decoration: none; }
.langs { display: flex; padding: 0 0.4rem; border-radius: 24px; background: var(--white); }
.langs a { display: inline-grid; place-items: center; color: inherit; text-decoration: none; min-width: 44px; min-height: 44px; border: 0; background: none; font-size: 0.95rem; font-weight: 600; }
.langs a[aria-current] { text-decoration: underline; text-underline-offset: 0.35em; text-decoration-thickness: 2px; }
.go { display: inline-flex; align-items: center; min-height: 44px; padding: 0 1.3rem; border-radius: 24px; background: var(--ink); color: var(--white); font-weight: 650; text-decoration: none; transition: background-color 0.3s, color 0.3s; }
.go:hover { background: var(--deep); color: var(--mint); }

.foot { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2.4rem 3rem; align-items: end; overflow: hidden; padding: clamp(4rem, 9vw, 8rem) var(--edge) 1.6rem; background: var(--deep); color: var(--white); }
.foot h2 { font-size: clamp(2.2rem, 7.4vw, 7.4rem); color: var(--mint); }
.roll { grid-column: 1 / -1; width: clamp(90px, 13vw, 190px); margin-bottom: -2.4rem; }
.small { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.4rem 2rem; padding-top: 1.2rem; border-top: 4px solid var(--white); }
.small p { max-width: 78ch; }
.foot.plain { padding: 1.2rem var(--edge); }
@media (max-width: 860px) { .foot { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 520px) {
  .bar { gap: 0.4rem; }
  .brand { padding: 0.75rem 0.8rem; font-size: 0.82rem; }
  .langs { padding: 0; }
  .langs a { min-width: 40px; font-size: 0.88rem; }
  .go { padding: 0 0.9rem; }
}
@media (max-width: 359px) { .brand { font-size: 0.7rem; padding: 0.8rem 0.6rem; } .langs a { min-width: 34px; } }
</style>
