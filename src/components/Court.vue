<script setup>
import { computed } from 'vue'
import { t } from '../app.js'

// The court from above. Spots 1–6 are the zones of side A, 7–12 of side B. `mini` is a picture, otherwise every free spot can be picked.
const props = defineProps({ taken: { type: Array, default: () => [] }, modelValue: { type: Number, default: null }, mini: Boolean, invalid: Boolean })
const emit = defineEmits(['update:modelValue'])
const halves = computed(() => ['a', 'b'].map((side, s) => ({ side, spots: [1, 2, 3, 4, 5, 6].map((zone) => ({ zone, id: zone + s * 6 })) })))
</script>

<template>
  <div class="court" :class="{ mini }">
    <div v-for="h in halves" :key="h.side" class="half" :class="h.side" :data-side="mini ? null : t(`court.letter.${h.side}`)">
      <component :is="mini ? 'span' : 'label'" v-for="p in h.spots" :key="p.id" class="spot" :class="{ taken: taken.includes(p.id), mine: modelValue === p.id }" :style="{ gridArea: `z${p.zone}` }">
        <template v-if="!mini">
          <input type="radio" name="spot" :value="p.id" :checked="modelValue === p.id" :disabled="taken.includes(p.id)" :aria-invalid="invalid || null" @change="emit('update:modelValue', p.id)" />
          <span class="hidden">{{ t('court.spot', { side: t(`court.${h.side}`), zone: p.zone }) }}{{ taken.includes(p.id) ? `, ${t('court.taken')}` : '' }}</span>
        </template>
        <i aria-hidden="true"><img v-if="modelValue === p.id" src="/photos/ball.webp" alt="" /><template v-else-if="!mini && !taken.includes(p.id)">{{ p.zone }}</template></i>
      </component>
    </div>
  </div>
</template>

<style scoped>
.court { position: relative; display: grid; grid-template-columns: 1fr 1fr; aspect-ratio: 1.9; border: 4px solid var(--white); background: var(--orange); color: var(--ink); }
.court::after { content: ''; position: absolute; inset: -5% auto; left: calc(50% - 4px); width: 8px; background: repeating-linear-gradient(0deg, var(--ink) 0 2px, transparent 0 8px), linear-gradient(90deg, var(--white) 2px, rgb(255 255 255 / 0.45) 0 6px, var(--white) 0); pointer-events: none; }
.half { position: relative; display: grid; grid-template-rows: repeat(3, 1fr); }
/* The attack line is a third of the half away from the net */
.a { grid-template-columns: 2fr 1fr; grid-template-areas: 'z5 z4' 'z6 z3' 'z1 z2'; background: linear-gradient(90deg, transparent calc(66.66% - 2px), var(--white) 0 calc(66.66% + 2px), transparent 0); }
.b { grid-template-columns: 1fr 2fr; grid-template-areas: 'z2 z1' 'z3 z6' 'z4 z5'; background: linear-gradient(90deg, transparent calc(33.33% - 2px), var(--white) 0 calc(33.33% + 2px), transparent 0); }
.half[data-side]::before { content: attr(data-side); position: absolute; left: 0.7rem; top: 0.6rem; font: 800 1.5rem/1 'Unbounded Variable', sans-serif; color: var(--white); }
.b[data-side]::before { left: auto; right: 0.7rem; }
.spot { position: relative; display: grid; place-items: center; min-width: 0; }
.spot input { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.spot input:disabled { cursor: default; }
.spot.mine::after { content: ''; position: absolute; width: clamp(44px, 4.6vw, 70px); aspect-ratio: 1; border: 5px solid var(--white); border-radius: 50%; opacity: 0; animation: wave 0.9s 0.3s ease-out; }
@keyframes wave { from { opacity: 1; transform: scale(1); } to { opacity: 0; transform: scale(3.6); } }
.mini .spot::after { display: none; }
.spot i { display: grid; place-items: center; width: clamp(44px, 4.6vw, 70px); aspect-ratio: 1; border: 3px solid var(--ink); border-radius: 50%; font: 800 1.25rem/1 'Unbounded Variable', sans-serif; transition: background-color 0.3s, color 0.3s, transform 0.6s var(--bounce); }
.spot input:hover:not(:disabled) + span + i { background: var(--ink); color: var(--white); transform: scale(1.12); }
.spot input:focus-visible + span + i { outline: 4px solid var(--white); outline-offset: 2px; }
.spot.taken i { border-color: transparent; background: rgb(6 37 31 / 0.3); }
.spot.mine i { border: 0; transform: scale(1.35); }
.spot img { width: 100%; animation: land 0.85s var(--bounce); }
@keyframes land { from { translate: 0 -46vh; rotate: -200deg; } }

.mini { width: 132px; border-width: 2px; }
.mini::after { left: calc(50% - 1px); width: 2px; background: var(--white); }
.mini .a { background: linear-gradient(90deg, transparent calc(66.66% - 0.5px), var(--white) 0 calc(66.66% + 0.5px), transparent 0); }
.mini .b { background: linear-gradient(90deg, transparent calc(33.33% - 0.5px), var(--white) 0 calc(33.33% + 0.5px), transparent 0); }
.mini .spot i { width: 9px; border-width: 1.5px; }
.mini .spot.taken i { background: var(--ink); }
.mini .spot.mine i { width: 22px; transform: none; }

@media (max-width: 700px) {
  .a[data-side]::before { top: auto; bottom: 0.6rem; }
  .b[data-side]::before { right: auto; left: 0.7rem; }
  .court:not(.mini) { grid-template-columns: 1fr; grid-template-rows: 1fr 1fr; aspect-ratio: 0.78; }
  .court:not(.mini)::after { inset: calc(50% - 4px) -3% auto; width: auto; height: 8px; background: repeating-linear-gradient(90deg, var(--ink) 0 2px, transparent 0 8px), linear-gradient(var(--white) 2px, rgb(255 255 255 / 0.45) 0 6px, var(--white) 0); }
  .court:not(.mini) .half { grid-template-columns: repeat(3, 1fr); }
  .court:not(.mini) .b { order: -1; grid-template-rows: 1.6fr 1fr; grid-template-areas: 'z1 z6 z5' 'z2 z3 z4'; background: linear-gradient(transparent calc(61.5% - 2px), var(--white) 0 calc(61.5% + 2px), transparent 0); }
  .court:not(.mini) .a { grid-template-rows: 1fr 1.6fr; grid-template-areas: 'z4 z3 z2' 'z5 z6 z1'; background: linear-gradient(transparent calc(38.5% - 2px), var(--white) 0 calc(38.5% + 2px), transparent 0); }
}
</style>
