<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap, t } from '../app.js'

// A real ball with gravity. It waits at its `home` next to the text and comes back there after it has fallen. It bounces off the walls, the floor and every letter; the pointer knocks it back up.
const props = defineProps({ letters: { type: String, required: true }, home: { type: String, required: true } })
const ball = ref(null)
const dust = ref(null)
let bits = [], rings = [], trail = []
const score = ref(0)
const b = { x: 0, y: 0, vx: 0, vy: 0, turn: 0, r: 60 }
const hand = { x: -999, y: -999, vx: 0, vy: 0, at: 0 }
let host, boxes = [], size = { w: 0, h: 0 }, seen = true, hits = 0, eye, watcher
let waits = false, way
const home = { x: 0, y: 0 }

function measure() {
  const o = host.getBoundingClientRect()
  size = { w: o.width, h: o.height }
  b.r = ball.value.offsetWidth / 2
  let el = host.querySelector(props.home)
  Object.assign(home, { x: el.offsetWidth / 2, y: el.offsetHeight / 2 })
  for (; el !== host; el = el.offsetParent) { home.x += el.offsetLeft; home.y += el.offsetTop }
  dust.value.width = size.w
  dust.value.height = size.h
  boxes = [...host.querySelectorAll(props.letters)].map((el) => {
    // offset* ignores transforms: the letters may still be flying in. Glyphs are lower than their line box.
    const [l, t, w, h] = [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight]
    return { el, l: l + 4, r: l + w - 4, t: t + h * 0.08, b: t + h * 0.92 }
  })
}
function rest() {
  waits = true
  score.value = 0
  Object.assign(b, { vx: 0, vy: 0 })
  way?.kill()
  way = gsap.to(b, { x: home.x, y: home.y, turn: b.turn + 360, duration: 1.1, ease: 'power3.out' })
}
function serve() {
  way?.kill()
  waits = false
  Object.assign(b, { x: home.x, y: home.y, vx: size.w * 0.32, vy: -Math.sqrt(2 * G * Math.max(home.y - b.r, 60)) * 0.9 })
  score.value = 0
  hits = performance.now()
  puff(b.x, b.y + b.r * 0.6, 1300)
}
const G = 2100
function bump(el, power) {
  const k = Math.min(power / 1600, 1)
  if (k < 0.06) return
  gsap.killTweensOf(el)
  gsap.fromTo(el, { scaleY: 1 - 0.34 * k, scaleX: 1 + 0.1 * k }, { scaleY: 1, scaleX: 1, duration: 1.1, ease: 'elastic.out(1.1, 0.35)' })
}
// Dust and a ring fly out of the place the ball has hit
function puff(x, y, power, color = '#fff') {
  if (power < 260) return
  const k = Math.min(power / 1500, 1)
  rings.push({ x, y, r: b.r * 0.5, to: b.r * (1.2 + 2 * k), life: 1, color })
  for (let i = 0; i < 6 + 16 * k; i++) {
    const a = Math.random() * Math.PI * 2
    const s = (120 + Math.random() * 420) * (0.5 + k)
    bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, r: 2 + Math.random() * 5, life: 1, color })
  }
}
function paint(dt) {
  const c = dust.value.getContext('2d')
  c.clearRect(0, 0, size.w, size.h)
  // The faster the ball, the longer its tail
  trail.unshift({ x: b.x, y: b.y })
  trail.length = Math.min(trail.length, 14)
  const fast = Math.min(Math.hypot(b.vx, b.vy) / 1500, 1)
  c.fillStyle = '#fff'
  trail.forEach((p, i) => {
    c.globalAlpha = 0.2 * fast * (1 - i / trail.length)
    c.beginPath()
    c.arc(p.x, p.y, b.r * (0.92 - i * 0.045), 0, 7)
    c.fill()
  })
  for (const p of bits) {
    p.life -= dt * 1.5
    p.vy += 900 * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    c.globalAlpha = Math.max(p.life, 0)
    c.fillStyle = p.color
    c.beginPath()
    c.arc(p.x, p.y, p.r, 0, 7)
    c.fill()
  }
  for (const p of rings) {
    p.life -= dt * 2.2
    p.r += (p.to - p.r) * 0.16
    c.globalAlpha = Math.max(p.life, 0)
    c.strokeStyle = p.color
    c.lineWidth = 7 * Math.max(p.life, 0)
    c.beginPath()
    c.arc(p.x, p.y, p.r, 0, 7)
    c.stroke()
  }
  bits = bits.filter((p) => p.life > 0)
  rings = rings.filter((p) => p.life > 0)
}
function knock(vx = 0) {
  way?.kill()
  waits = false
  b.vy = -Math.sqrt(2 * G * Math.max(b.y - b.r, size.h * 0.35))
  b.vx = b.vx * 0.4 + vx
  score.value++
  hits = performance.now()
  puff(b.x, b.y + b.r * 0.6, 1300)
  // Every tenth touch in a row is a small party
  const party = score.value % 10 === 0
  if (party) for (let i = 0; i < 4; i++) puff(Math.random() * size.w, Math.random() * size.h * 0.6, 1500, ['#fff', '#b9f0d4', '#06251f'][i % 3])
  gsap.fromTo(host.querySelector('.score'), { scale: party ? 2.4 : 1.35, rotation: party ? -14 : 0 }, { scale: 1, rotation: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)' })
  gsap.fromTo(ball.value.firstElementChild, { scale: 0.86 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1.2, 0.4)' })
}
function step(_, delta) {
  if (!seen || document.hidden) return
  const dt = Math.min(delta, 34) / 1000 / 2
  for (let i = 0; i < 2 && !waits; i++) {
    b.vy += G * dt
    b.x += b.vx * dt
    b.y += b.vy * dt
    if (b.x < b.r || b.x > size.w - b.r) { b.x = gsap.utils.clamp(b.r, size.w - b.r, b.x); b.vx *= -0.82 }
    if (b.y < b.r && b.vy < 0) { b.y = b.r; b.vy *= -0.5 }
    if (b.y > size.h - b.r) { puff(b.x, size.h, b.vy); b.y = size.h - b.r; b.vy *= -0.72; b.vx *= 0.985; score.value = 0 }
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
      if (v < 0) { b.vx -= 1.74 * v * nx; b.vy -= 1.74 * v * ny; bump(q.el, -v); puff(cx, cy, -v) }
    }
  }
  if (performance.now() - hits > 260 && Math.hypot(hand.x - b.x, hand.y - b.y) < b.r + 14 && performance.now() - hand.at < 90) knock(gsap.utils.clamp(-900, 900, hand.vx * 0.5 + (b.x - hand.x) * 5))
  // Nobody has touched it for a while: it may lie on the floor or between the letters
  if (!waits && performance.now() - hits > 7000) rest()
  const bob = waits && !way.isActive() ? Math.abs(Math.sin(performance.now() / 420)) * 16 : 0
  paint(Math.min(delta, 34) / 1000)
  b.turn += (b.vx / b.r) * (delta / 1000) * 45
  ball.value.style.transform = `translate3d(${b.x - b.r}px,${b.y - b.r - bob}px,0)`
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
  measure()
  Object.assign(b, { x: -b.r, y: home.y })
  rest()
  watcher = new ResizeObserver(() => {
    measure()
    if (waits && !way.isActive()) Object.assign(b, home)
  })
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
  way?.kill()
  gsap.ticker.remove(step)
})
defineExpose({ serve })
</script>

<template>
  <canvas ref="dust" class="dust" aria-hidden="true" />
  <div ref="ball" class="ball" aria-hidden="true"><img src="/photos/ball.webp" alt="" draggable="false" /></div>
  <p class="score big num" :class="{ on: score > 0 }" aria-hidden="true">{{ score }}</p>
</template>

<style scoped>
.dust { position: absolute; inset: 0; z-index: 2; width: 100%; height: 100%; pointer-events: none; }
.ball { position: absolute; left: 0; top: 0; z-index: 3; width: clamp(86px, 11vw, 170px); cursor: pointer; will-change: transform; }
.ball img { width: 100%; filter: drop-shadow(0 14px 12px rgb(6 37 31 / 0.28)); }
.score { transform-origin: 100% 0; position: absolute; right: var(--edge); top: calc(var(--bar) + 0.6rem); font-size: clamp(3rem, 8vw, 7.5rem); color: var(--white); opacity: 0; transition: opacity 0.4s; }
.score.on { opacity: 1; }
</style>
