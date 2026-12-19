<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ScrollTrigger, calm, count, day, gsap, loadShop, locale, money, shop, t } from '../app.js'
import Court from '../components/Court.vue'
import Juggle from '../components/Juggle.vue'
import Net from '../components/Net.vue'
import Rotation from '../components/Rotation.vue'
import Wake from '../components/Wake.vue'

const root = ref(null)
const juggle = ref(null)
const words = computed(() => t('brand').split(' '))
// The nearest training with a free spot, straight from the timetable
const next = computed(() => shop.sessions.find((s) => s.kind !== 'game' && s.taken.length < 12))
const week = computed(() => shop.sessions.slice(0, 7))
// Where the ball meets each player: part of the cut-out's width and height, and the size of the ball against the player
const TOUCHES = [
  { name: 'dig', x: 0.17, y: 0.285, ratio: 0.452 },
  { name: 'set', x: 0.596, y: 0.02, ratio: 0.369 },
  { name: 'hit', x: 0.1, y: -0.035, ratio: 0.44 }
]
let ctx
let tail
let chase
// The ball rolls after the pointer along the timetable
function roll(e) {
  if (calm || e.pointerType !== 'mouse') return
  const box = e.currentTarget.getBoundingClientRect()
  const el = e.currentTarget.querySelector('.runner')
  chase ||= { x: gsap.quickTo(el, 'x', { duration: 0.7, ease: 'power3' }), y: gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3' }), r: gsap.quickTo(el, 'rotation', { duration: 0.7, ease: 'power3' }) }
  chase.x(e.clientX - box.left)
  chase.y(e.clientY - box.top)
  chase.r((e.clientX - box.left) * 1.6)
}

onMounted(async () => {
  await nextTick()
  if (calm) return
  ctx = gsap.context((self) => {
    const q = self.selector
    gsap.from(q('.name span'), { yPercent: 130, duration: 1.1, ease: 'bounce.out', stagger: 0.05 })
    gsap.from(q('.intro > *'), { y: 30, duration: 0.9, stagger: 0.1, ease: 'power3.out' })

    const stage = q('.stage')[0]
    const ball = q('.flyer.main')[0]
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

    // Copies of the ball run after it and fade, so fast flights leave a tail
    const path = []
    tail = () => {
      const s = gsap.getProperty(ball, 'scaleX')
      path.unshift([gsap.getProperty(ball, 'x'), gsap.getProperty(ball, 'y'), gsap.getProperty(ball, 'rotation')])
      path.length = Math.min(path.length, 16)
      q('.ghost').forEach((g, i) => {
        const p = path[Math.min((i + 1) * 3, path.length - 1)]
        const far = Math.hypot(p[0] - path[0][0], p[1] - path[0][1])
        gsap.set(g, { x: p[0], y: p[1], rotation: p[2], opacity: s > 1.05 ? 0 : Math.min(far / 260, 1) * (0.42 - i * 0.09) })
      })
    }
    gsap.ticker.add(tail)

    // The spike shakes the gym and throws lines out of the hand
    const shake = gsap.timeline({ paused: true })
      .fromTo(q('.gym'), { x: 0, y: 0, rotation: 0 }, { keyframes: [{ x: -26, y: 16, rotation: -0.8 }, { x: 20, y: -12, rotation: 0.6 }, { x: -11, y: 7, rotation: -0.3 }, { x: 0, y: 0, rotation: 0 }], duration: 0.5, ease: 'none' }, 0)
      .fromTo(q('.burst i'), { scaleX: 0, opacity: 1, transformOrigin: '0 50%' }, { scaleX: 1, opacity: 0, duration: 0.65, ease: 'power3.out', stagger: 0.006 }, 0)
    let hitAt = 0
    tl.eventCallback('onUpdate', () => {
      const now = tl.time()
      if (hitAt < 3 && now >= 3 && now < 3.4) {
        const p = spot(2)
        gsap.set(q('.burst'), { x: p.x() + ball.offsetWidth / 2, y: p.y() + ball.offsetHeight / 2 })
        shake.restart()
      }
      hitAt = now
    })

    // Words of the big headings drop onto the line like balls
    gsap.utils.toArray(q('.week h2 span')).forEach((w, i) => gsap.from(w, { y: -170, rotation: i % 2 ? 9 : -9, opacity: 0, duration: 1.15, delay: i * 0.12, ease: 'bounce.out', scrollTrigger: { trigger: w.parentElement, start: 'top 80%', once: true } }))

    ScrollTrigger.batch(q('.week li:not(.runner)'), { start: 'top 92%', once: true, onEnter: (els) => gsap.from(els, { y: 70, opacity: 0, duration: 0.9, ease: 'back.out(1.6)', stagger: 0.07 }) })
  }, root.value)
  ScrollTrigger.refresh()
})
onBeforeUnmount(() => {
  gsap.ticker.remove(tail)
  ctx?.revert()
})
</script>

<template>
  <div ref="root" :class="{ still: calm }">
    <section class="hero">
      <div class="intro">
        <div class="say">
          <p class="lead">{{ t('hero.text') }}</p>
          <div class="acts">
            <RouterLink class="btn" :to="{ name: 'play', params: { locale } }">{{ t('hero.button') }}</RouterLink>
            <div :data-live="t('loading')"><p v-if="shop.state === 'loading'">{{ t('loading') }}</p><RouterLink v-else-if="next" class="next num" :to="{ name: 'play', params: { locale }, query: { s: next.key } }"><b>{{ t('hero.next') }}</b>{{ day(next.date, { weekday: 'long', day: 'numeric', month: 'long' }) }}, {{ next.hour }}:00</RouterLink></div>
          </div>
          <Wake />
        </div>
        <div class="serve">
          <div class="spot"><img v-if="calm" src="/photos/ball.webp" alt="" /></div>
          <div v-if="!calm">
            <button class="btn btn--quiet" type="button" @click="juggle.serve()">{{ t('hero.serve') }}</button>
            <p>{{ t('hero.hint') }}</p>
          </div>
        </div>
      </div>
      <h1 class="name" :style="{ '--w': locale === 'en' ? 0.86 : 1 }" :aria-label="t('brand')"><b v-for="w in words" :key="w" aria-hidden="true"><span v-for="(l, i) in w" :key="i">{{ l }}</span></b></h1>
      <Juggle v-if="!calm" ref="juggle" letters=".name span" home=".spot" />
    </section>

    <section class="touches">
      <h2 class="hidden">{{ t('touches.title') }}</h2>
      <div class="stage"><div class="gym">
        <article v-for="(p, i) in TOUCHES" :key="p.name" :class="`t${i}`">
          <h3 class="word big" :style="{ '--n': t(`touches.${p.name}.name`).length }">{{ t(`touches.${p.name}.name`) }}</h3>
          <img class="player" :src="`/photos/${p.name}.webp`" :alt="t('photos')[p.name]" :style="{ aspectRatio: p.ratio }" />
          <p class="tell lead">{{ t(`touches.${p.name}.text`) }}</p>
        </article>
        <template v-if="!calm">
          <img v-for="n in 4" :key="n" class="flyer ghost" src="/photos/ball.webp" alt="" />
          <div class="burst" aria-hidden="true"><i v-for="n in 18" :key="n" :style="{ rotate: `${n * 20 + (n % 3) * 5}deg`, width: `${26 + (n % 4) * 9}vmax` }" /></div>
          <img class="flyer main" src="/photos/ball.webp" alt="" />
        </template>
        <i class="flash" />
      </div></div>
    </section>

    <section id="week" class="week">
      <h2 :aria-label="t('week.title')"><span v-for="w in t('week.title').split(' ')" :key="w" aria-hidden="true">{{ w }}&nbsp;</span></h2>
      <p class="lead">{{ t('week.text') }}</p>
      <div :data-live="t('loading')">
      <p v-if="shop.state === 'loading'">{{ t('loading') }}</p>
      <p v-else-if="shop.state === 'error'">{{ t('shopError') }} <button class="link" type="button" @click="loadShop">{{ t('retry') }}</button></p>
      <ul v-else @pointermove="roll">
        <li v-if="!calm" class="runner" aria-hidden="true"><img src="/photos/ball.webp" alt="" /></li>
        <li v-for="s in week" :key="s.key">
          <RouterLink :to="{ name: 'play', params: { locale }, query: { s: s.key } }">
            <span class="when big">{{ day(s.date, { weekday: 'short' }) }} <small class="num">{{ day(s.date, { day: 'numeric', month: 'short' }) }}, {{ s.hour }}:00</small></span>
            <span class="what"><strong>{{ t(`kinds.${s.kind}.name`) }}</strong>{{ t(`kinds.${s.kind}.text`) }}</span>
            <Court mini :taken="s.taken" aria-hidden="true" />
            <span class="num free"><strong>{{ money(s.price) }}</strong>{{ count('free', 12 - s.taken.length) }}</span>
          </RouterLink>
        </li>
      </ul>
      </div>
    </section>

    <Net />
    <Rotation />
  </div>
</template>

<style scoped>
.hero { position: relative; display: flex; flex-direction: column; justify-content: space-between; min-height: 100svh; overflow: hidden; padding: calc(var(--bar) + 1.4rem) var(--edge) 0; touch-action: pan-y; user-select: none; }
.intro { position: relative; z-index: 4; display: flex; flex-wrap: wrap; align-items: start; gap: 1.4rem clamp(1.5rem, 4vw, 4.5rem); pointer-events: none; }
.say { display: grid; gap: 1.3rem; max-width: 31rem; }
.next { display: grid; padding: 0.3rem 0.4rem; text-underline-offset: 0.25em; }
.next b { font-weight: 700; }
.serve { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 1.2rem; max-width: 25rem; }
.serve p { margin-top: 0.6rem; }
.spot { width: clamp(86px, 11vw, 170px); aspect-ratio: 1; }
.intro a, .intro button { pointer-events: auto; }
.acts { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 1rem; }
.name { display: grid; margin: 0 -0.02em; font-size: calc(var(--w) * min(17.2vw, 31svh)); font-weight: 900; line-height: 0.86; text-transform: uppercase; letter-spacing: -0.05em; }
.name b { display: flex; overflow: visible; font-weight: inherit; }
.name b:first-child { justify-content: flex-end; }
.name b:last-child { justify-content: space-between; padding-bottom: 0.17em; border-bottom: 0.05em solid var(--white); }
.name span { display: inline-block; transform-origin: 50% 88%; }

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

.gym { position: absolute; inset: 0; }
.burst { position: absolute; left: 0; top: 0; }
.burst i { position: absolute; left: 0; top: -3px; height: 6px; background: linear-gradient(90deg, transparent 22%, var(--white) 22%); opacity: 0; transform: scaleX(0); }
.week { padding: clamp(4rem, 9vw, 8rem) var(--edge); background: var(--mint); }
.week h2 + p { max-width: 44ch; margin: 1.2rem 0 clamp(1.6rem, 4vw, 3rem); }
.week h2 span { display: inline-block; }
.week ul { position: relative; border-top: 4px solid var(--ink); }
.week .runner { position: absolute; left: -42px; top: -42px; z-index: 2; width: 84px; border: 0; pointer-events: none; }
.week .runner img { scale: 0; transition: scale 0.5s var(--bounce); }
.week ul:hover .runner img { scale: 1; }
@media (hover: none) { .week .runner { display: none; } }
.week li { border-bottom: 4px solid var(--ink); }
.week a { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1.3fr) auto 9.5rem; gap: 0.6rem clamp(1rem, 3vw, 3rem); align-items: center; padding: 1.1rem 0; text-decoration: none; transition: padding 0.6s var(--ease), background-color 0.3s, color 0.3s; }
.week a:hover, .week a:focus-visible { padding-inline: 1.4rem; background: var(--ink); color: var(--white); }
.when { font-size: clamp(2rem, 4.4vw, 4.2rem); text-transform: capitalize; }
.when small { display: inline-block; font: 600 1.0625rem/1.4 'Onest Variable', sans-serif; letter-spacing: 0; text-transform: none; }
.what strong, .free strong { display: block; font-size: 1.2rem; font-weight: 700; }
.free { text-align: right; }

.still .touches { height: auto; }
.still .stage { position: relative; height: auto; }
.still .gym { position: static; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); height: auto; }
.still .stage::before { display: none; }
.still article { position: relative; height: 80svh; overflow: hidden; background: var(--orange); }
.still .t1 { background: var(--mint); }
.still .t2 { background: var(--deep); color: var(--white); }
.still .word { font-size: calc(31vw / var(--n)); top: 12%; margin: 0; }
.still .player { height: 56svh; }
.still .tell { left: 0 !important; right: 0 !important; bottom: 0; max-width: none; padding: 1rem var(--edge); background: var(--white); color: var(--ink); }
@media (max-width: 860px) {
  /* One picture on a phone: the name, what it is, the button, the ball */
  .hero { justify-content: flex-start; gap: 1rem; padding-top: calc(var(--bar) + 0.8rem); padding-bottom: 1rem; }
  .name { order: -1; font-size: calc(var(--w) * min(16.3vw, 15svh)); }
  .intro { flex: 1; flex-direction: column; flex-wrap: nowrap; align-items: stretch; gap: 1rem; }
  .say { gap: 0.9rem; }
  .serve { flex: 1; max-width: none; grid-template-columns: auto minmax(0, 1fr); }
  .spot { width: min(44vw, 27svh); }
  .hero :deep(.ball) { width: min(44vw, 27svh); }
  .touches { height: 420svh; }
  .stage::before { bottom: 17svh; }
  .player { height: 62svh; bottom: 17svh; margin-left: -14svh; }
  .t1 .player { height: 64svh; margin-left: -12svh; }
  .t2 .player { height: 56svh; bottom: 24svh; margin-left: -10svh; }
  .word { top: 36%; }
  .tell, .t1 .tell { left: 0; right: 0; bottom: 0; display: grid; align-content: center; max-width: none; height: 17svh; padding: 0 var(--edge); }
  .flyer { width: 11svh; }
  .week a { grid-template-columns: minmax(0, 1fr) auto; }
  .what { grid-column: 1 / -1; grid-row: 2; }
  .still .gym { grid-template-columns: minmax(0, 1fr); }
  .still .word { font-size: calc(97vw / var(--n)); }
  .week .court { grid-column: 1; }
}
</style>
