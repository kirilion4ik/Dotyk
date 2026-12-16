<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap, t } from '../app.js'

// A real ball with gravity. It bounces off the walls, the floor and every letter; the pointer knocks it back up.
const props = defineProps({ letters: { type: String, required: true } })
const ball = ref(null)
const score = ref(0)
const b = { x: 0, y: 0, vx: 0, vy: 0, turn: 0, r: 60 }
const hand = { x: -999, y: -999, vx: 0, vy: 0, at: 0 }
let host, boxes = [], size = { w: 0, h: 0 }, seen = true, still = 0, hits = 0, eye, watcher

function measure() {
  const o = host.getBoundingClientRect()
  size = { w: o.width, h: o.height }
  b.r = ball.value.offsetWidth / 2
  boxes = [...host.querySelectorAll(props.letters)].map((el) => {
    // offset* ignores transforms: the letters may still be flying in. Glyphs are lower than their line box.
    const [l, t, w, h] = [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight]
    return { el, l: l + 4, r: l + w - 4, t: t + h * 0.08, b: t + h * 0.92 }
  })
}
function serve() {
  measure()
  Object.assign(b, { x: size.w * 0.08, y: size.h * 0.55, vx: size.w * 0.42, vy: -Math.sqrt(2 * G * size.h * 0.42) })
  score.value = 0
}
const G = 2100
function bump(el, power) {
  const k = Math.min(power / 1600, 1)
  if (k < 0.06) return
  gsap.killTweensOf(el)
  gsap.fromTo(el, { scaleY: 1 - 0.34 * k, scaleX: 1 + 0.1 * k }, { scaleY: 1, scaleX: 1, duration: 1.1, ease: 'elastic.out(1.1, 0.35)' })
}
function knock(vx = 0) {
  b.vy = -Math.sqrt(2 * G * Math.max(b.y - b.r, size.h * 0.35))
  b.vx = b.vx * 0.4 + vx
  score.value++
  hits = performance.now()
  gsap.fromTo(ball.value.firstElementChild, { scale: 0.86 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1.2, 0.4)' })
}
function step(_, delta) {
  if (!seen || document.hidden) return
  const dt = Math.min(delta, 34) / 1000 / 2
  for (let i = 0; i < 2; i++) {
    b.vy += G * dt
    b.x += b.vx * dt
    b.y += b.vy * dt
    if (b.x < b.r || b.x > size.w - b.r) { b.x = gsap.utils.clamp(b.r, size.w - b.r, b.x); b.vx *= -0.82 }
    if (b.y < b.r && b.vy < 0) { b.y = b.r; b.vy *= -0.5 }
    if (b.y > size.h - b.r) { b.y = size.h - b.r; b.vy *= -0.72; b.vx *= 0.985; score.value = 0 }
    for (const q of boxes) {
      const [cx, cy] = [gsap.utils.clamp(q.l, q.r, b.x), gsap.utils.clamp(q.t, q.b, b.y)]
      const [dx, dy] = [b.x - cx, b.y - cy]
      const d = Math.hypot(dx, dy)
      if (d >= b.r) continue
      if (!d) { b.y = q.t - b.r; b.vy = -Math.abs(b.vy) * 0.6; continue }
      const [nx, ny] = [dx / d, dy / d]
      const v = b.vx * nx + b.vy * ny
      b.x = cx + nx * b.r
      b.y = cy + ny * b.r
      if (v < 0) { b.vx -= 1.74 * v * nx; b.vy -= 1.74 * v * ny; bump(q.el, -v) }
    }
  }
  if (performance.now() - hits > 260 && Math.hypot(hand.x - b.x, hand.y - b.y) < b.r + 14 && performance.now() - hand.at < 90) knock(gsap.utils.clamp(-900, 900, hand.vx * 0.5 + (b.x - hand.x) * 5))
  still = Math.hypot(b.vx, b.vy) < 70 ? still + delta : 0
  if (still > 900) { still = 0; b.vy = -1250; b.vx = (b.x > size.w / 2 ? -1 : 1) * (260 + Math.random() * 260) }
  b.turn += (b.vx / b.r) * (delta / 1000) * 45
  ball.value.style.transform = `translate3d(${b.x - b.r}px,${b.y - b.r}px,0)`
  ball.value.firstElementChild.style.rotate = `${b.turn}deg`
}
function move(e) {
  const o = host.getBoundingClientRect()
  const now = performance.now()
  const [x, y] = [e.clientX - o.left, e.clientY - o.top]
  const dt = Math.max(now - hand.at, 8) / 1000
  Object.assign(hand, { vx: (x - hand.x) / dt, vy: (y - hand.y) / dt, x, y, at: now })
  if (e.type === 'pointerdown' && Math.hypot(x - b.x, y - b.y) < b.r * 1.5) knock((b.x - x) * 6)
}
onMounted(async () => {
  host = ball.value.parentElement
  await document.fonts.ready
  if (!ball.value) return
  serve()
  watcher = new ResizeObserver(measure)
  watcher.observe(host)
  eye = new IntersectionObserver(([e]) => (seen = e.isIntersecting))
  eye.observe(host)
  host.addEventListener('pointermove', move)
  host.addEventListener('pointerdown', move)
  gsap.ticker.add(step)
})
onBeforeUnmount(() => {
  watcher?.disconnect()
  eye?.disconnect()
  gsap.ticker.remove(step)
})
defineExpose({ serve })
</script>

<template>
  <div ref="ball" class="ball" aria-hidden="true"><img src="/photos/ball.webp" alt="" draggable="false" /></div>
  <p class="score big num" :class="{ on: score > 0 }" aria-hidden="true">{{ score }}</p>
</template>

<style scoped>
.ball { position: absolute; left: 0; top: 0; z-index: 3; width: clamp(86px, 11vw, 170px); cursor: pointer; will-change: transform; }
.ball img { width: 100%; filter: drop-shadow(0 14px 12px rgb(6 37 31 / 0.28)); }
.score { position: absolute; right: var(--edge); top: calc(var(--bar) + 0.6rem); font-size: clamp(3rem, 8vw, 7.5rem); color: var(--white); opacity: 0; transition: opacity 0.4s; }
.score.on { opacity: 1; }
</style>
