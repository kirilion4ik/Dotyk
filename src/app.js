import { computed, reactive, ref } from 'vue'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import uk from './locales/uk.json'
import en from './locales/en.json'

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })
export { gsap, ScrollTrigger }

// ---------- language

const texts = { uk, en }
export const LOCALES = ['uk', 'en']
export const locale = ref('uk')
export function t(key, vars = {}) {
  const s = key.split('.').reduce((o, k) => o?.[k], texts[locale.value])
  return typeof s === 'string' ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k]) : s ?? key
}
export const tr = (row, field) => row?.[`${field}_${locale.value}`] ?? ''
const tag = computed(() => (locale.value === 'uk' ? 'uk-UA' : 'en-GB'))
export const money = (n) => `${new Intl.NumberFormat(tag.value).format(n)} ₴`
export const count = (key, n) => t(`count.${key}.${new Intl.PluralRules(tag.value).select(n)}`, { n })
// dates are plain YYYY-MM-DD strings
export const day = (date, options = { day: 'numeric', month: 'long' }) =>
  new Intl.DateTimeFormat(tag.value, { ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00Z`))

export const length = (minutes) => (minutes % 60 ? t('hours', { n: new Intl.NumberFormat(tag.value).format(minutes / 60) }) : count('hours', minutes / 60))

// ---------- api

export async function api(path, { method = 'GET', body } = {}) {
  let res
  let data = null
  try {
    res = await fetch(`/api${path}`, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body) })
    data = await res.json()
  } catch {}
  if (!res?.ok || !data) throw Object.assign(new Error(data?.error || 'network'), { status: res?.status, fields: data?.fields })
  return data
}
export const errorText = (e) => t(`errors.${uk.errors[e.message] ? e.message : 'server_error'}`)

export const shop = reactive({ state: 'loading', sessions: [] })
export async function loadShop() {
  if (!shop.sessions.length) shop.state = 'loading'
  try {
    Object.assign(shop, await api('/shop'), { state: 'ready' })
  } catch {
    if (!shop.sessions.length) shop.state = 'error'
  }
}

// ---------- motion: always on at first, by the owner's choice; the switch in the footer (or a ?motion=off link) turns it off

const KEY = 'dotyk_motion'
const asked = new URLSearchParams(location.search).get('motion')
if (asked === 'on' || asked === 'off') localStorage.setItem(KEY, asked)
export const calm = localStorage.getItem(KEY) === 'off'
document.documentElement.classList.toggle('calm', calm)
export function setMotion(on) {
  localStorage.setItem(KEY, on ? 'on' : 'off')
  location.href = location.pathname
}
