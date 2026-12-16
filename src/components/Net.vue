<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { calm, gsap, t } from '../app.js'

// A net that behaves like cloth: every knot is pulled by its neighbours, so a hit runs through it as a wave.
// The pointer pushes it, balls fly into it on their own, a click throws one more.
const el = ref(null)
const ROWS = 9
let c, cols, gap, w, h, z, v, eye, size, seen = false, wait = 0.6, owed = 0
const balls = []
const ball = new Image()
ball.src = '/photos/ball.webp'

function measure() {
  const k = Math.min(devicePixelRatio, 2)
  ;[w, h] = [el.value.clientWidth, el.value.clientHeight]
  el.value.width = w * k
  el.value.height = h * k
  c = el.value.getContext('2d')
  c.scale(k, k)
  gap = (h * 0.62) / (ROWS - 1)
  cols = Math.ceil(w / gap) + 5
  z = new Float32Array(cols * ROWS)
  v = new Float32Array(cols * ROWS)
  paint()
}
const top = () => h * 0.16
function push(x, y, power, r) {
  for (let i = 0; i < z.length; i++) {
    const d = Math.hypot((i % cols - 2) * gap - x, top() + Math.floor(i / cols) * gap - y)
    if (d < r * 2.5) v[i] -= power * Math.exp(-((d / r) ** 2))
  }
}
function knot(i) {
  const [x, y, d] = [(i % cols - 2) * gap, top() + Math.floor(i / cols) * gap, z[i]]
  const k = 1 + d / 700
  return [w / 2 + (x - w / 2) * k + d * 0.12, h / 2 + (y - h / 2) * k - d * 0.3]
}
function paint() {
  c.clearRect(0, 0, w, h)
  const at = Array.from(z, (_, i) => knot(i))
  const line = (from, step, n) => { for (let k = 0; k < n; k++) c[k ? 'lineTo' : 'moveTo'](...at[from + k * step]) }
  for (const b of balls) if (b.hit) draw(b)
  c.lineJoin = 'round'
  c.strokeStyle = 'rgba(255,255,255,.85)'
  c.lineWidth = 1.6
  c.beginPath()
  for (let x = 0; x < cols; x++) line(x, cols, ROWS)
  for (let y = 1; y < ROWS - 1; y++) line(y * cols, 1, cols)
  c.stroke()
  c.strokeStyle = '#fff'
  for (const [y, width] of [[0, 16], [ROWS - 1, 7]]) {
    c.lineWidth = width
    c.beginPath()
    line(y * cols, 1, cols)
    c.stroke()
  }
  for (const b of balls) if (!b.hit) draw(b)
}
function draw(b) {
  c.save()
  c.translate(b.x, b.y)
  c.rotate(b.turn)
  c.drawImage(ball, -b.r, -b.r, b.r * 2, b.r * 2)
  c.restore()
}
const small = () => Math.min(gap * 1.5, w * 0.12)
function fling(x = w * (0.15 + Math.random() * 0.7), y = top() + gap * (2 + Math.random() * 4)) {
  if (balls.length < 5) balls.push({ tx: x, ty: y, sx: x + (Math.random() - 0.5) * w * 0.5, time: 0, x: -999, y: 0, r: 0, turn: 0, hit: false, vy: 0 })
}
function step(_, delta) {
  if (!seen || document.hidden) return
  const dt = Math.min(delta, 34) / 1000
  if ((wait -= dt) < 0) { fling(); wait = 2.4 }
  // Fixed steps, so the cloth moves the same on 60 and 165 Hz screens
  owed += dt * 300
  for (; owed >= 1; owed--) {
    for (let i = 0; i < z.length; i++) {
      const [x, y] = [i % cols, Math.floor(i / cols)]
      const pull = (z[x ? i - 1 : i] + z[x < cols - 1 ? i + 1 : i] + z[y ? i - cols : i] + z[y < ROWS - 1 ? i + cols : i]) / 4 - z[i]
      // The top tape is stretched tight
      v[i] = (v[i] + pull * 0.42 - z[i] * (y ? 0.006 : 0.12)) * 0.986
    }
    for (let i = 0; i < z.length; i++) z[i] += v[i]
  }
  for (const b of [...balls]) {
    b.time += dt
    b.turn += dt * (b.hit ? 2 : 9)
    if (!b.hit) {
      const k = Math.min(b.time / 0.75, 1)
      b.x = b.sx + (b.tx - b.sx) * k
      b.y = h * 1.25 + (b.ty - h * 1.25) * k - Math.sin(k * Math.PI) * h * 0.28
      b.r = small() * (3.4 - 2.4 * k)
      if (k === 1) { b.hit = true; b.vy = -60; push(b.x, b.y, 46, gap * 1.9) }
    } else {
      b.vy += 1500 * dt
      b.y += b.vy * dt
      if (b.y - b.r > h) balls.splice(balls.indexOf(b), 1)
    }
  }
  paint()
}
let last = null
function move(e) {
  const o = el.value.getBoundingClientRect()
  const [x, y] = [e.clientX - o.left, e.clientY - o.top]
  if (last) push(x, y, Math.min(Math.hypot(x - last[0], y - last[1]) * 0.22, 9), gap * 1.4)
  last = [x, y]
}
function click(e) {
  const o = el.value.getBoundingClientRect()
  fling(e.clientX - o.left, Math.max(top() + gap, Math.min(e.clientY - o.top, top() + gap * (ROWS - 2))))
}
onMounted(() => {
  measure()
  size = new ResizeObserver(measure)
  size.observe(el.value)
  if (calm) return
  eye = new IntersectionObserver(([e]) => (seen = e.isIntersecting))
  eye.observe(el.value)
  gsap.ticker.add(step)
})
onBeforeUnmount(() => {
  size.disconnect()
  eye?.disconnect()
  gsap.ticker.remove(step)
})
</script>

<template>
  <section class="net">
    <canvas ref="el" aria-hidden="true" @pointermove="(e) => calm || move(e)" @pointerleave="last = null" @click="(e) => calm || click(e)" />
    <p v-if="!calm" class="lead">{{ t('net') }}</p>
  </section>
</template>

<style scoped>
.net { position: relative; overflow: hidden; background: var(--deep); color: var(--white); }
canvas { display: block; width: 100%; height: min(78svh, 62vw + 120px); cursor: pointer; touch-action: pan-y; }
.net p { position: absolute; left: var(--edge); bottom: 1.4rem; pointer-events: none; }
</style>
