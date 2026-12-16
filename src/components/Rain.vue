<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap } from '../app.js'

// Balls rain down and bounce away once, when a spot has just been booked.
const root = ref(null)
let ctx
onMounted(() => {
  ctx = gsap.context(() => {
    for (const b of root.value.children) {
      const r = gsap.utils.random
      const high = r(0.2, 0.5)
      gsap.set(b, { x: r(0, innerWidth), y: -200, scale: r(0.45, 1.15) * Math.min(1, innerWidth / 900 + 0.25) })
      gsap.timeline({ delay: r(0.5, 1.6), onComplete: () => b.remove() })
        .to(b, { y: innerHeight - 90, duration: 0.75, ease: 'power2.in' })
        .to(b, { y: innerHeight * (1 - high), duration: 0.5, ease: 'power2.out' })
        .to(b, { y: innerHeight + 200, duration: 0.8, ease: 'power2.in' })
        .to(b, { x: `+=${r(-320, 320)}`, rotation: r(-720, 720), duration: 2.05, ease: 'none' }, 0)
    }
  }, root.value)
})
onBeforeUnmount(() => ctx?.revert())
</script>

<template><div ref="root" class="rain" aria-hidden="true"><img v-for="n in 26" :key="n" src="/photos/ball.webp" alt="" /></div></template>

<style scoped>
.rain { position: fixed; inset: 0; z-index: 30; overflow: hidden; pointer-events: none; }
.rain img { position: absolute; left: -50px; top: 0; width: 100px; max-width: none; }
</style>
