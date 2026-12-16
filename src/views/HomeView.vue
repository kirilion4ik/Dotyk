<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ScrollTrigger, calm, count, day, gsap, loadShop, locale, money, shop, t } from '../app.js'
import Court from '../components/Court.vue'
import Juggle from '../components/Juggle.vue'
import Rotation from '../components/Rotation.vue'

const root = ref(null)
const juggle = ref(null)
const words = computed(() => t('brand').split(' '))
const week = computed(() => shop.sessions.slice(0, 7))
// Where the ball meets each player: part of the cut-out's width and height, and the size of the ball against the player
const TOUCHES = [
  { name: 'dig', x: 0.17, y: 0.285, ratio: 0.452 },
  { name: 'set', x: 0.596, y: 0.02, ratio: 0.369 },
  { name: 'hit', x: 0.1, y: -0.035, ratio: 0.44 }
]
let ctx

onMounted(async () => {
  await nextTick()
  if (calm) return
  ctx = gsap.context((self) => {
    const q = self.selector
    gsap.from(q('.name span'), { yPercent: 130, duration: 1.1, ease: 'bounce.out', stagger: 0.05 })
    gsap.from(q('.intro > *'), { y: 30, opacity: 0, duration: 0.9, stagger: 0.1, delay: 0.5, ease: 'power3.out' })

    const stage = q('.stage')[0]
    const ball = q('.flyer')[0]
    const people = q('.player')
    const spot = (i) => {
      const [p, s] = [people[i], TOUCHES[i]]
      return { x: () => p.offsetLeft + p.offsetWidth * s.x - ball.offsetWidth / 2, y: () => p.offsetTop + p.offsetHeight * s.y - ball.offsetHeight / 2 }
    }
    const out = () => stage.clientWidth
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: q('.touches')[0], start: 'top 35%', end: 'bottom bottom', scrub: 0.5, invalidateOnRefresh: true } })
    // Up slowly, down fast: a thrown ball
    const fly = (i, from, length, high) => {
      const to = spot(i)
      tl.to(ball, { x: to.x, duration: length, ease: 'none' }, from)
        .to(ball, { y: high, duration: length * 0.5, ease: 'power2.out' }, from)
        .to(ball, { y: to.y, duration: length * 0.5, ease: 'power2.in' }, from + length * 0.5)
        .to(ball, { rotation: `+=${i % 2 ? 420 : -420}`, duration: length }, from)
    }
    const touch = (i, at) => {
      tl.fromTo(q('.word')[i], { scale: 1 }, { scale: 1.09, duration: 0.07, ease: 'power3.out', repeat: 1, yoyo: true, immediateRender: false }, at)
        .to(people[i], { y: i ? -22 : 22, duration: 0.07, ease: 'power3.out', repeat: 1, yoyo: true }, at)
    }
    const swap = (i, at, color) => {
      tl.to(people[i - 1], { x: () => -out(), duration: 0.5, ease: 'power2.in' }, at)
        .to(q('.word')[i - 1], { xPercent: -130, duration: 0.5, ease: 'power2.in' }, at)
        .to(stage, { backgroundColor: color, duration: 0.3 }, at + 0.3)
        .fromTo(people[i], { x: out }, { x: 0, duration: 0.55, ease: 'power2.out' }, at + 0.35)
        .fromTo(q('.word')[i], { xPercent: 130 }, { xPercent: 0, duration: 0.55, ease: 'power2.out' }, at + 0.35)
        .fromTo(q('.tell')[i], { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.2 }, at + 0.55)
        .to(q('.tell')[i - 1], { autoAlpha: 0, duration: 0.2 }, at)
    }
    gsap.set(ball, { x: () => out() * 1.05, y: () => stage.clientHeight * 0.1 })
    fly(0, 0, 0.8, () => stage.clientHeight * 0.02)
    touch(0, 0.8)
    swap(1, 0.95, '#b9f0d4')
    fly(1, 0.87, 1.03, () => stage.clientHeight * -0.1)
    touch(1, 1.9)
    swap(2, 2.05, '#0b3b36')
    tl.to(q('.tell, .word'), { color: '#fff', duration: 0.3 }, 2.35)
    fly(2, 1.97, 1.03, () => stage.clientHeight * -0.12)
    touch(2, 3)
    // The spike goes straight at the viewer
    tl.to(ball, { x: () => out() / 2 - ball.offsetWidth / 2, y: () => stage.clientHeight / 2 - ball.offsetHeight / 2, scale: () => (2.6 * Math.max(out(), stage.clientHeight)) / ball.offsetWidth, rotation: '+=200', duration: 0.55, ease: 'power3.in' }, 3.06)
      .to(q('.flash'), { autoAlpha: 1, duration: 0.12 }, 3.5)

    ScrollTrigger.batch(q('.week li'), { start: 'top 92%', once: true, onEnter: (els) => gsap.from(els, { y: 70, opacity: 0, duration: 0.9, ease: 'back.out(1.6)', stagger: 0.07 }) })
  }, root.value)
  ScrollTrigger.refresh()
})
onBeforeUnmount(() => ctx?.revert())
</script>

<template>
  <div ref="root" :class="{ still: calm }">
    <section class="hero">
      <div class="intro">
        <p class="lead">{{ t('hero.text') }}</p>
        <div class="acts">
          <RouterLink class="btn" :to="{ name: 'play', params: { locale } }">{{ t('hero.button') }}</RouterLink>
          <button v-if="!calm" class="btn btn--quiet" type="button" @click="juggle.serve()">{{ t('hero.serve') }}</button>
        </div>
        <p v-if="!calm">{{ t('hero.hint') }}</p>
      </div>
      <h1 class="name" :style="{ '--w': locale === 'en' ? 0.86 : 1 }" :aria-label="t('brand')"><b v-for="w in words" :key="w" aria-hidden="true"><span v-for="(l, i) in w" :key="i">{{ l }}</span></b></h1>
      <Juggle v-if="!calm" ref="juggle" letters=".name span" />
      <img v-else class="rest" src="/photos/ball.webp" alt="" />
    </section>

    <section class="touches">
      <h2 class="hidden">{{ t('touches.title') }}</h2>
      <div class="stage">
        <article v-for="(p, i) in TOUCHES" :key="p.name" :class="`t${i}`">
          <h3 class="word big" :style="{ '--n': t(`touches.${p.name}.name`).length }">{{ t(`touches.${p.name}.name`) }}</h3>
          <img class="player" :src="`/photos/${p.name}.webp`" :alt="t('photos')[p.name]" :style="{ aspectRatio: p.ratio }" />
          <p class="tell lead">{{ t(`touches.${p.name}.text`) }}</p>
        </article>
        <img v-if="!calm" class="flyer" src="/photos/ball.webp" alt="" />
        <i class="flash" />
      </div>
    </section>

    <section id="week" class="week">
      <h2>{{ t('week.title') }}</h2>
      <p class="lead">{{ t('week.text') }}</p>
      <p v-if="shop.state === 'loading'">{{ t('loading') }}</p>
      <p v-else-if="shop.state === 'error'">{{ t('shopError') }} <button class="link" type="button" @click="loadShop">{{ t('retry') }}</button></p>
      <ul v-else>
        <li v-for="s in week" :key="s.key">
          <RouterLink :to="{ name: 'play', params: { locale }, query: { s: s.key } }">
            <span class="when big">{{ day(s.date, { weekday: 'short' }) }} <small class="num">{{ day(s.date, { day: 'numeric', month: 'short' }) }}, {{ s.hour }}:00</small></span>
            <span class="what"><strong>{{ t(`kinds.${s.kind}.name`) }}</strong>{{ t(`kinds.${s.kind}.text`) }}</span>
            <Court mini :taken="s.taken" aria-hidden="true" />
            <span class="num free"><strong>{{ money(s.price) }}</strong>{{ count('free', 12 - s.taken.length) }}</span>
          </RouterLink>
        </li>
      </ul>
    </section>

    <Rotation />
  </div>
</template>

<style scoped>
.hero { position: relative; display: flex; flex-direction: column; justify-content: space-between; min-height: 100svh; overflow: hidden; padding: calc(var(--bar) + 1.4rem) var(--edge) 0; touch-action: pan-y; user-select: none; }
.intro { position: relative; z-index: 4; display: grid; gap: 1.1rem; justify-items: start; max-width: 30rem; pointer-events: none; }
.intro a, .intro button { pointer-events: auto; }
.acts { display: flex; flex-wrap: wrap; gap: 0.6rem; }
.name { display: grid; margin: 0 -0.02em; font-size: calc(var(--w) * min(17.2vw, 31svh)); font-weight: 900; line-height: 0.86; text-transform: uppercase; letter-spacing: -0.05em; }
.name b { display: flex; overflow: visible; font-weight: inherit; }
.name b:first-child { justify-content: flex-end; }
.name b:last-child { justify-content: space-between; padding-bottom: 0.17em; border-bottom: 0.05em solid var(--white); }
.name span { display: inline-block; transform-origin: 50% 88%; }
.rest { position: absolute; right: 8vw; top: 16svh; width: 13vw; }

.touches { height: 620svh; }
.stage { position: sticky; top: 0; height: 100svh; overflow: hidden; background: var(--orange); }
.stage::before { content: ''; position: absolute; inset: auto 0 9svh; height: 8px; background: var(--white); }
.word { position: absolute; left: 0; right: 0; top: 50%; font-size: min(calc(97vw / var(--n)), 62svh); line-height: 0.8; margin-top: -0.42em; text-align: center; text-transform: uppercase; white-space: nowrap; }
.player { position: absolute; bottom: 0; left: 50%; height: 84svh; margin-left: -19svh; max-width: none; }
.t1 .player { height: 86svh; margin-left: -16svh; }
.t2 .player { height: 78svh; bottom: 11svh; margin-left: -14svh; }
.tell { position: absolute; left: var(--edge); bottom: calc(9svh + 2rem); max-width: 21rem; }
.t1 .tell { left: auto; right: var(--edge); }
.flyer { position: absolute; left: 0; top: 0; width: 15svh; max-width: none; will-change: transform; }
.flash { position: absolute; inset: 0; background: var(--mint); opacity: 0; visibility: hidden; }

.week { padding: clamp(4rem, 9vw, 8rem) var(--edge); background: var(--mint); }
.week h2 + p { max-width: 44ch; margin: 1.2rem 0 clamp(1.6rem, 4vw, 3rem); }
.week ul { border-top: 4px solid var(--ink); }
.week li { border-bottom: 4px solid var(--ink); }
.week a { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1.3fr) auto 9.5rem; gap: 0.6rem clamp(1rem, 3vw, 3rem); align-items: center; padding: 1.1rem 0; text-decoration: none; transition: padding 0.6s var(--ease), background-color 0.3s, color 0.3s; }
.week a:hover, .week a:focus-visible { padding-inline: 1.4rem; background: var(--ink); color: var(--white); }
.when { font-size: clamp(2rem, 4.4vw, 4.2rem); text-transform: capitalize; }
.when small { display: inline-block; font: 600 1.0625rem/1.4 'Onest Variable', sans-serif; letter-spacing: 0; text-transform: none; }
.what strong, .free strong { display: block; font-size: 1.2rem; font-weight: 700; }
.free { text-align: right; }

.still .touches { height: auto; }
.still .stage { position: relative; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); height: auto; }
.still .stage::before { display: none; }
.still article { position: relative; height: 80svh; overflow: hidden; background: var(--orange); }
.still .t1 { background: var(--mint); }
.still .t2 { background: var(--deep); color: var(--white); }
.still .word { font-size: calc(31vw / var(--n)); top: 12%; margin: 0; }
.still .player { height: 56svh; }
.still .tell { left: 0 !important; right: 0 !important; bottom: 0; max-width: none; padding: 1rem var(--edge); background: var(--white); color: var(--ink); }
@media (max-width: 860px) {
  .name { font-size: calc(var(--w) * min(17vw, 22svh)); }
  .stage::before { bottom: 17svh; }
  .player { height: 62svh; bottom: 17svh; margin-left: -14svh; }
  .t1 .player { height: 64svh; margin-left: -12svh; }
  .t2 .player { height: 56svh; bottom: 24svh; margin-left: -10svh; }
  .word { top: 36%; }
  .tell, .t1 .tell { left: 0; right: 0; bottom: 0; display: grid; align-content: center; max-width: none; height: 17svh; padding: 0 var(--edge); }
  .flyer { width: 11svh; }
  .week a { grid-template-columns: minmax(0, 1fr) auto; }
  .what { grid-column: 1 / -1; grid-row: 2; }
  .still .stage { grid-template-columns: minmax(0, 1fr); }
  .still .word { font-size: calc(97vw / var(--n)); }
  .week .court { grid-column: 1; }
}
</style>
