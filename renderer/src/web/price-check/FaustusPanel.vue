<template>
  <section class="mx-4 my-2 p-3 rounded bg-gray-900 shrink-0" aria-label="Faustus Currency Exchange">
    <div class="flex items-center justify-between gap-2">
      <strong v-if="manual">Faustus Currency Exchange</strong>
      <button v-else type="button" class="font-semibold text-left" :aria-expanded="expanded"
        @click="faustusCardExpanded = !faustusCardExpanded">
        <i class="fas mr-1" :class="expanded ? 'fa-chevron-down' : 'fa-chevron-right'" aria-hidden="true" />
        Faustus Currency Exchange
      </button>
      <button v-if="expanded" class="btn" :disabled="!league || prices?.loading" @click="refresh(true)">
        {{ prices?.loading ? 'Checking…' : 'Refresh prices' }}
      </button>
    </div>
    <template v-if="manual">
      <label class="block mt-2">
        <span class="sr-only">Search exchange items</span>
        <input ref="searchInput" v-model="query" type="search" class="bg-gray-800 rounded px-2 py-1 w-full"
          placeholder="Search exchange items" @input="selection = undefined" @keydown.enter.prevent="selectFirst" />
      </label>
      <ul v-if="!selection && results.length" class="mt-1">
        <li v-for="result in results" :key="result.refName">
          <button class="btn w-full text-left" @click="select(result)">{{ result.name }}</button>
        </li>
      </ul>
      <p v-else-if="!selection && query.trim().length >= 2" class="mt-1 text-gray-400">No matching exchange items.</p>
    </template>
    <div v-if="expanded && !league" class="mt-2 text-gray-400">Select a supported PC trade league in the title bar.</div>
    <div v-else-if="expanded && current" class="mt-2" aria-live="polite">
      <template v-if="prices?.rates">
        <div class="relative rounded border border-gray-700 bg-gray-800">
          <span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-1/2 border-l border-gray-700" />
          <div class="grid grid-cols-2 text-center" aria-label="Direct exchange prices">
            <dl v-for="route in saleRoutes" :key="route.currency" class="px-3 py-2 min-w-0 last:border-l last:border-transparent">
              <dt class="text-xs text-gray-300">{{ route.label }}</dt>
              <dd v-for="quote in route.quotes" :key="quote.currency" class="min-h-[1.35rem] flex items-center justify-center"
                :class="quote.currency === route.currency ? 'text-base font-semibold' : 'text-sm text-gray-300'">
                <faustus-orb-amount v-if="quote.value !== undefined"
                  :amount="formatExchangeRate(quote.value)" :currency="quote.currency"
                  :title="quote.currency === route.currency ? 'Direct exchange rate' : 'Converted at the Divine exchange rate'" />
                <span v-else class="text-gray-400" aria-label="No quote">—</span>
              </dd>
              <dd v-if="route.rate" class="mt-1 text-xs text-gray-400"
                :title="`${number(route.rate.volume)} traded · ${marketTime(route.rate.timestamp)}`">
                {{ formatTradeVolume(route.rate.volume) }} traded
              </dd>
              <dd v-if="route.rate && !sharedTradeHour" class="text-xs leading-tight text-gray-400">
                {{ marketTime(route.rate.timestamp) }}
              </dd>
            </dl>
          </div>
          <section v-if="checkedStack" class="border-t border-gray-700" aria-label="Checked stack estimate">
            <h3 class="px-3 pt-1.5 text-xs font-semibold text-gray-200">
              Stack estimate · {{ number(checkedStack) }} {{ checkedStack === 1 ? 'item' : 'items' }}
            </h3>
            <div class="grid grid-cols-2 text-center">
              <div v-for="route in saleRoutes" :key="route.currency"
                class="px-3 pt-0.5 pb-2 min-w-0 last:border-l last:border-transparent"
                :aria-label="`${route.label}, checked stack`">
                <div v-for="quote in route.quotes" :key="quote.currency" class="min-h-[1.2rem] flex items-center justify-center"
                  :class="quote.currency === route.currency ? 'font-semibold' : 'text-xs text-gray-300'">
                  <faustus-orb-amount v-if="quote.value !== undefined" :amount="orbTotal(quote.value * checkedStack)"
                    :currency="quote.currency" />
                  <span v-else class="text-gray-400" aria-label="No quote">—</span>
                </div>
              </div>
            </div>
          </section>
        </div>
        <div v-if="comparison.verdict !== 'unknown'" class="mt-2">
          <div class="flex items-baseline justify-between flex-wrap gap-x-2 gap-y-1">
            <strong class="text-yellow-200">{{ recommendation }}</strong>
            <span class="text-xs text-gray-300">
              <faustus-orb-amount :amount="number(comparison.difference * differenceQuantity)" currency="chaos" />
              more per {{ differenceQuantity === 1 ? 'item' : `${number(differenceQuantity)} items` }}
            </span>
            <strong aria-label="Percentage difference" class="ml-auto bg-yellow-900/50 px-1.5 py-0.5 rounded text-base tabular-nums text-yellow-200">
              {{ number(comparison.percent) }}%
            </strong>
          </div>
          <p v-if="comparison.mixedHours" class="mt-1 text-xs text-gray-400">
            Estimate based on different Faustus trade hours.
          </p>
        </div>
        <p v-else class="mt-2 text-gray-400">{{ unavailable[comparison.reason] }}</p>
        <div v-if="orderRate" class="mt-2 rounded border border-gray-700 bg-gray-800"
          aria-label="Suggested Faustus order">
          <div class="flex items-center justify-between flex-wrap gap-1 px-3 py-1.5 border-b border-gray-700">
            <strong class="text-xs text-gray-200">Suggested Faustus order</strong>
            <select aria-label="Payout currency" :value="payoutCurrency"
              class="rounded border border-gray-600 bg-gray-900 px-1.5 py-0.5 text-xs text-gray-100"
              @change="payoutOverride = ($event.target as HTMLSelectElement).value as 'chaos' | 'divine'">
              <option value="chaos" :disabled="orderMarketRates.chaos === undefined">Receive Chaos</option>
              <option value="divine" :disabled="orderMarketRates.divine === undefined">Receive Divines</option>
            </select>
          </div>
          <div class="grid grid-cols-2 divide-x divide-gray-700">
            <div class="px-3 py-2 min-w-0">
              <label class="block text-xs text-gray-300">
                Items available
                <input type="text" inputmode="numeric" placeholder="Enter quantity" :value="stockText"
                  class="mt-1 block w-full min-w-0 rounded border border-gray-600 bg-gray-900 px-1.5 py-0.5 tabular-nums text-sm text-gray-100 focus:border-gray-400"
                  @input="stockOverride = ($event.target as HTMLInputElement).value" />
              </label>
              <dl class="mt-2">
                <dt class="text-xs text-gray-400">I Have</dt>
                <dd class="font-semibold tabular-nums">
                  {{ suggestedOrder ? `${number(suggestedOrder.items)} ${suggestedOrder.items === 1 ? 'item' : 'items'}` : '—' }}
                </dd>
              </dl>
            </div>
            <div class="px-3 py-2 min-w-0">
              <label class="block text-xs text-gray-300">
                {{ orderRateLabel }}
                <input type="number" min="0" step="any" inputmode="decimal" aria-label="Target listing rate"
                  :value="listingRateOverride ?? orderRate.amount"
                  class="mt-1 block w-full min-w-0 rounded border border-gray-600 bg-gray-900 px-1.5 py-0.5 tabular-nums text-sm text-gray-100 focus:border-gray-400"
                  @input="listingRateOverride = ($event.target as HTMLInputElement).value" />
              </label>
              <dl class="mt-2">
                <dt class="text-xs text-gray-400">I Want</dt>
                <dd class="font-semibold">
                  <faustus-orb-amount v-if="suggestedOrder"
                    :amount="number(suggestedOrder.orbs)" :currency="payoutCurrency" />
                  <span v-else>—</span>
                </dd>
              </dl>
            </div>
          </div>
          <div v-if="suggestedOrder"
            class="flex items-center justify-between gap-2 border-t border-gray-700 px-3 py-1 text-xs text-gray-300">
            <span>{{ number(suggestedOrder.left) }} left over</span>
            <span v-if="targetInChaos !== undefined" aria-label="Target price in Chaos"
              :title="`${orbTotal(targetInChaos * 1000)} Chaos Orbs per 1,000 items`">
              <faustus-orb-amount :amount="formatExchangeRate(targetInChaos)" currency="chaos" />
            </span>
          </div>
          <p v-else-if="stockText && listingRateOverride !== ''" class="border-t border-gray-700 px-3 py-1 text-xs text-gray-400">
            {{ orderUnavailable }}
          </p>
        </div>
        <div class="mt-2 flex items-center justify-between flex-wrap gap-x-2 gap-y-1 text-xs text-gray-400">
          <span>
            <template v-if="sharedTradeHour">{{ marketTime(sharedTradeHour) }} · </template>
            <a class="underline" :href="watchLink" target="_blank" rel="noopener">poe.watch</a>
          </span>
          <span v-if="divineOrb" role="group" aria-label="Chaos to Divines calculator"
            :title="`1 Divine Orb = ${number(divineOrb.value)} Chaos Orbs · ${marketTime(divineOrb.timestamp)}`"
            class="inline-flex items-center gap-1 whitespace-nowrap">
            <output class="text-gray-200" aria-label="Divine equivalent">
              <faustus-orb-amount :amount="convertedDivines" currency="divine" />
            </output>
            <span aria-hidden="true">=</span>
            <input type="number" min="0" step="any" inputmode="decimal" aria-label="Chaos Orbs to convert"
              :value="chaosInput ?? Number(divineOrb.value.toFixed(1))"
              class="w-16 rounded border border-gray-600 bg-gray-800 px-1.5 py-0.5 text-right tabular-nums text-gray-100 focus:border-gray-400"
              @input="chaosInput = ($event.target as HTMLInputElement).value"
              @blur="resetEmptyChaosInput" />
            <img src="/images/chaos.png" alt="" class="w-[1em] h-[1em] shrink-0 object-contain" />
            <button type="button" class="w-5 h-5 rounded hover:bg-gray-700 text-gray-300"
              title="Reset to one Divine" aria-label="Reset to one Divine"
              :class="{ invisible: chaosInput === undefined }" @click="chaosInput = undefined">
              <i class="fas fa-undo" aria-hidden="true" />
            </button>
          </span>
        </div>
      </template>
      <p v-else-if="prices?.loading" class="text-gray-400">Loading exchange history…</p>
      <p v-if="prices?.error" class="text-yellow-200">
        Price refresh failed. {{ prices.rates ? 'Showing the last successful snapshot.' : 'Try refreshing again.' }}
      </p>
      <div class="mt-1 text-xs flex items-center gap-x-2 gap-y-1 flex-wrap text-gray-400">
        <a v-if="ninjaPrice" :href="ninjaPrice.url" target="_blank" rel="noopener" class="inline-flex gap-1 items-center underline">
          poe.ninja
          <faustus-orb-amount :amount="formatExchangeRate(ninjaPrice.chaos)" currency="chaos" />
        </a>
        <a href="https://wealthyexile.com/economy" target="_blank" rel="noopener" class="underline">Wealthy Exile</a>
        <a :href="exilesLink" target="_blank" rel="noopener" class="underline">Exiles Base</a>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { ITEMS_ITERATOR } from '@/assets/data'
import type { ParsedItem } from '@/parser'
import { useLeagues } from '@/web/background/Leagues'
import { usePoeninja } from '@/web/background/Prices'
import FaustusOrbAmount from './FaustusOrbAmount.vue'
import { compareRates, convertExchangeRate, formatExchangeRate, formatTradeVolume, listingRateInput, orderForStock, searchExchangeItems } from './faustus-rates'
import type { ExchangeItem } from './faustus-rates'
import { EXCHANGE_CHECK_INTERVAL, faustusCardExpanded, faustusPrices, refreshFaustus } from './useFaustus'

const props = defineProps<{ manual: boolean, item?: ParsedItem, active: boolean }>()
const expanded = computed(() => props.manual || faustusCardExpanded.value)
const leagues = useLeagues()
const ninja = usePoeninja()
const query = ref('')
const searchInput = ref<HTMLInputElement>()
const selection = ref<ExchangeItem>()
const chaosInput = ref<string>()
const listingRateOverride = ref<string>()
const stockOverride = ref<string>()
const payoutOverride = ref<'chaos' | 'divine'>()
const now = ref(Date.now())
const catalog = [...new Map(Array.from(ITEMS_ITERATOR('"exchangeable":true'), item => [item.refName, item])).values()]
const current = computed(() => props.manual ? selection.value : props.item?.info)
const checkedStack = computed(() => {
  const count = props.manual ? undefined : props.item?.stackSize?.value
  if (count && count > 0 && Number.isSafeInteger(count)) return count
})
const stockText = computed(() => stockOverride.value ?? (checkedStack.value ? number(checkedStack.value) : ''))
const stock = computed(() => {
  const digits = stockText.value.replace(/[\s,]/g, '')
  if (!/^\d+$/.test(digits)) return
  const quantity = Number(digits)
  if (Number.isSafeInteger(quantity) && quantity > 0) return quantity
})
const results = computed(() => searchExchangeItems(catalog, query.value))
const league = computed(() => {
  const selected = leagues.selected.value
  if (selected?.realm === 'pc-ggg' && selected.isPopular) return selected.id
})
const prices = computed(() => league.value ? faustusPrices.get(league.value) : undefined)
const rates = computed(() => current.value ? prices.value?.rates?.get(current.value.refName) : undefined)
const divineOrb = computed(() => prices.value?.rates?.get('Divine Orb')?.chaos)
const convertedDivines = computed(() => {
  if (!divineOrb.value) return '—'
  if (chaosInput.value === undefined) return '1'

  const chaos = Number(chaosInput.value)
  if (!chaosInput.value || !Number.isFinite(chaos) || chaos < 0) return '—'
  return orbTotal(chaos / divineOrb.value.value)
})
const saleRoutes = computed(() => ([
  { currency: 'chaos', label: 'Sell for Chaos' },
  { currency: 'divine', label: 'Sell for Divines' }
] as const).map(route => {
  const rate = rates.value?.[route.currency]
  const equivalent = convertExchangeRate(rate, divineOrb.value, route.currency, now.value)
  const quotes = [
    { currency: 'chaos', value: route.currency === 'chaos' ? rate?.value : equivalent },
    { currency: 'divine', value: route.currency === 'divine' ? rate?.value : equivalent }
  ] as const
  return { ...route, rate, quotes }
}))
const sharedTradeHour = computed(() => {
  const { chaos, divine } = rates.value ?? {}
  if (!chaos || !divine || chaos.timestamp === divine.timestamp) return chaos?.timestamp ?? divine?.timestamp
})
const comparison = computed(() => compareRates(rates.value?.chaos, rates.value?.divine, divineOrb.value, now.value))
const orderMarketRates = computed(() => {
  const [chaos, divine] = saleRoutes.value
  return {
    chaos: chaos.rate?.value ?? divine.quotes[0].value,
    divine: divine.rate?.value ?? chaos.quotes[1].value
  }
})
const payoutCurrency = computed(() => {
  const preferred = payoutOverride.value ?? (comparison.value.verdict === 'divine' ? 'divine' : 'chaos')
  if (orderMarketRates.value[preferred] !== undefined) return preferred
  return preferred === 'chaos' ? 'divine' : 'chaos'
})
const orderRate = computed(() => {
  const rate = orderMarketRates.value[payoutCurrency.value]
  if (rate !== undefined) return listingRateInput(rate)
})
const orderRateLabel = computed(() => {
  const currency = payoutCurrency.value === 'divine' ? 'Divine' : 'Chaos'
  return orderRate.value?.itemsPerOrb ? `Items per ${currency}` : `${currency} per item`
})
const target = computed(() => Number(listingRateOverride.value ?? orderRate.value?.amount))
const targetInChaos = computed(() => {
  if (payoutCurrency.value !== 'divine' || !divineOrb.value || !orderRate.value ||
      !Number.isFinite(target.value) || target.value <= 0) return

  const chaosPerDivine = divineOrb.value.value
  const equivalent = orderRate.value.itemsPerOrb ? chaosPerDivine / target.value : chaosPerDivine * target.value
  if (Number.isFinite(equivalent)) return equivalent
})
const suggestedOrder = computed(() => {
  if (!stock.value || !orderRate.value) return
  return orderForStock(stock.value, target.value, orderRate.value.itemsPerOrb)
})
const orderUnavailable = computed(() => {
  if (!stock.value) return 'Enter a positive whole number of items.'
  if (!Number.isFinite(target.value) || target.value <= 0) return 'Enter a positive target rate.'
  return 'This stock cannot make a whole-number order at this rate.'
})
const recommendation = computed(() => ({
  chaos: 'Sell for Chaos', divine: 'Sell for Divines', tie: 'Roughly equal', unknown: ''
})[comparison.value.verdict])
const unavailable = {
  missing: 'Insufficient data for both direct sale routes.',
  thin: 'Low confidence in one or more markets.',
  stale: 'At least one Faustus trade rate is too old for a recommendation.'
}
const ninjaPrice = computed(() => {
  const item = current.value && catalog.find(item => item.refName === current.value?.refName)
  return item ? ninja.findPriceByQuery({ name: item.refName, ns: item.namespace, variant: undefined }) : undefined
})
const watchLink = computed(() => `https://poe.watch/?league=${encodeURIComponent(league.value ?? '')}`)
const exilesLink = computed(() => `https://exilesbase.com/poe1/economy/${encodeURIComponent((league.value ?? '').toLowerCase().replace(/\s+/g, '-'))}`)

function refresh (manual = false) {
  now.value = Date.now()
  if (league.value && props.active && expanded.value) {
    void refreshFaustus(league.value, manual)
    if (manual) ninja.queuePricesFetch()
  }
}

function select (item: ExchangeItem) {
  selection.value = item
  query.value = item.name
  ninja.queuePricesFetch()
}

function selectFirst () {
  if (results.value[0]) select(results.value[0])
}

function resetEmptyChaosInput () {
  if (chaosInput.value === '') chaosInput.value = undefined
}

const formatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })
const number = (value: number) => value > 0 && value < 0.1
  ? `<${formatter.format(0.1)}`
  : formatter.format(value)
function orbTotal (value: number): string {
  if (value > 0 && value < 0.01) return formatExchangeRate(value)
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 })
}
const differenceQuantity = computed(() => {
  const result = comparison.value
  return result.verdict !== 'unknown' && result.difference > 0 && result.difference < 0.1 ? 1000 : 1
})
const marketTime = (timestamp: number) => new Date(timestamp * 1000).toLocaleString([], {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short'
})

watch([league, expanded, () => props.active, () => current.value?.refName], () => refresh(), { immediate: true })
watch([league, () => current.value?.refName], () => {
  payoutOverride.value = undefined
})
watch([league, () => current.value?.refName, checkedStack], () => {
  stockOverride.value = undefined
})
watch([league, () => current.value?.refName, payoutCurrency, () => orderRate.value?.itemsPerOrb],
  () => { listingRateOverride.value = undefined })
watch(searchInput, input => input?.focus(), { flush: 'post' })
let timer: ReturnType<typeof setInterval>
onMounted(() => { timer = setInterval(() => refresh(), EXCHANGE_CHECK_INTERVAL) })
onUnmounted(() => clearInterval(timer))
</script>
