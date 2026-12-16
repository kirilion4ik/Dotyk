<script setup>
import { RouterLink } from 'vue-router'
import { locale, t } from '../app.js'
</script>

<template>
  <section class="page lost">
    <h1>{{ t('lost.title') }}</h1>
    <p class="lead">{{ t('lost.text') }}</p>
    <RouterLink class="btn" :to="{ name: 'home', params: { locale } }">{{ t('lost.home') }}</RouterLink>
  </section>
</template>

<style scoped>
.lost { display: grid; justify-items: start; align-content: center; gap: 1.4rem; min-height: 100svh; }
h1 { font-size: clamp(5rem, 26vw, 24rem); text-transform: uppercase; }
</style>
