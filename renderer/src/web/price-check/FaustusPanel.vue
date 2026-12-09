<template>
  <section class="faustus-panel mx-4 mt-2 mb-2 p-3 shrink-0" :class="{ 'faustus-panel-embedded': !manual && expanded }"
    aria-label="Faustus Currency Exchange">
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
        <div v-if="comparison.verdict !== 'unknown' || itemPrice" class="mb-2" role="group" aria-label="Sell recommendation">
          <div class="faustus-recommendation"
            :class="{ 'faustus-recommendation-with-price': itemPrice, 'faustus-recommendation-neutral':
              comparison.verdict === 'tie' || comparison.verdict === 'unknown' }">
            <template v-if="comparison.verdict !== 'unknown'">
              <div class="faustus-recommendation-copy">
                <strong class="faustus-recommendation-title">{{ recommendation }}</strong>
                <span class="faustus-recommendation-difference">
                  <faustus-orb-amount :amount="number(comparison.difference * differenceQuantity)" currency="chaos" />
                  {{ differenceQuantity === 1 ? 'more per item' : 'more / 1k items' }}
                </span>
              </div>
              <strong class="faustus-recommendation-percent" aria-label="Percentage difference">
                {{ comparison.verdict === 'tie' ? '' : '+' }}{{ number(comparison.percent) }}%
              </strong>
            </template>
            <span v-else class="faustus-recommendation-unavailable text-xs text-gray-300">{{ unavailable[comparison.reason] }}</span>
            <div v-if="itemPrice" class="faustus-item-price" role="group" aria-label="Item price" title="poe.ninja reference price">
              <span class="text-xs font-normal text-gray-300">Item price</span>
              <strong><faustus-orb-amount :amount="itemPrice.amount" :currency="itemPrice.currency" /></strong>
            </div>
          </div>
          <p v-if="comparison.verdict !== 'unknown' && comparison.mixedHours" class="mt-1 text-xs text-gray-400">
            Estimate based on different Faustus trade hours.
          </p>
        </div>
        <p v-else class="mb-2 text-sm text-gray-400">{{ unavailable[comparison.reason] }}</p>
        <div class="faustus-quotes relative rounded border border-gray-700 overflow-hidden"
          :data-recommended-currency="comparison.verdict">
          <span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-1/2 border-l border-gray-700" />
          <div class="grid grid-cols-2 text-left" aria-label="Direct exchange prices">
            <dl v-for="route in saleRoutes" :key="route.currency" class="px-3 py-2 min-w-0 last:border-l last:border-transparent">
              <dt class="text-xs font-semibold text-gray-200">{{ route.label }}</dt>
              <dd v-for="quote in route.quotes" :key="quote.currency" class="min-h-[1.35rem] flex items-center"
                :class="quote.currency === route.currency ? 'text-base font-semibold' : 'text-sm text-gray-300'">
                <faustus-orb-amount v-if="quote.value !== undefined"
                  :amount="formatExchangeRate(quote.value, undefined, '~')" :currency="quote.currency"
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
            <div class="grid grid-cols-2 text-left">
              <div v-for="route in saleRoutes" :key="route.currency"
                class="px-3 pt-0.5 pb-2 min-w-0 last:border-l last:border-transparent"
                :aria-label="`${route.label}, checked stack`">
                <div v-for="quote in route.quotes" :key="quote.currency" class="min-h-[1.2rem] flex items-center"
                  :class="quote.currency === route.currency ? 'font-semibold' : 'text-xs text-gray-300'">
                  <faustus-orb-amount v-if="quote.value !== undefined" :amount="orbTotal(quote.value * checkedStack, '~')"
                    :currency="quote.currency" />
                  <span v-else class="text-gray-400" aria-label="No quote">—</span>
                </div>
              </div>
            </div>
          </section>
        </div>
        <div v-if="orderRate" class="faustus-order mt-2 rounded border border-gray-700"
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
            <div class="min-w-0 pt-2">
              <label class="block px-3 text-xs text-gray-300">
                Items available
                <input type="text" inputmode="numeric" placeholder="Enter quantity" :value="stockText"
                  class="mt-1 block w-full min-w-0 rounded border border-gray-600 bg-gray-900 px-1.5 py-0.5 tabular-nums text-sm text-gray-100 focus:border-gray-400"
                  @input="stockOverride = ($event.target as HTMLInputElement).value" />
              </label>
              <dl class="faustus-order-output mt-2 px-3 py-1.5">
                <dt class="text-xs text-gray-400">I Have</dt>
                <dd class="faustus-order-amount font-semibold tabular-nums">
                  {{ suggestedOrder ? `${number(suggestedOrder.items)} ${suggestedOrder.items === 1 ? 'item' : 'items'}` : '—' }}
                  <button v-if="suggestedOrder" type="button" class="faustus-copy" aria-label="Copy I Have"
                    title="Copy item quantity" @click="copyOrderAmount('items')">
                    <span class="faustus-copy-glyph" aria-hidden="true" />
                  </button>
                </dd>
              </dl>
            </div>
            <div class="min-w-0 pt-2">
              <label class="block px-3 text-xs text-gray-300">
                {{ orderRateLabel }}
                <input type="number" min="0" step="any" inputmode="decimal" aria-label="Target listing rate"
                  :value="listingRateOverride ?? orderRate.amount"
                  class="mt-1 block w-full min-w-0 rounded border border-gray-600 bg-gray-900 px-1.5 py-0.5 tabular-nums text-sm text-gray-100 focus:border-gray-400"
                  @input="listingRateOverride = ($event.target as HTMLInputElement).value" />
              </label>
              <dl class="faustus-order-output relative mt-2 px-3 py-1.5" :class="{ 'pr-10': suggestedOrder }">
                <dt class="text-xs text-gray-400">I Want</dt>
                <dd class="faustus-order-amount font-semibold">
                  <template v-if="suggestedOrder">
                    <faustus-orb-amount :amount="number(suggestedOrder.orbs)" :currency="payoutCurrency" />
                    <button type="button" class="faustus-copy" aria-label="Copy I Want"
                      title="Copy payout quantity" @click="copyOrderAmount('orbs')">
                      <span class="faustus-copy-glyph" aria-hidden="true" />
                    </button>
                    <span class="faustus-order-steps" role="group" aria-label="Adjust payout">
                      <button type="button" class="faustus-order-step faustus-order-step-up" aria-label="Increase payout by one"
                        :disabled="!higherOrder" @click="setOrderPayout(higherOrder?.orbs)" />
                      <button type="button" class="faustus-order-step faustus-order-step-down" aria-label="Decrease payout by one"
                        :disabled="!lowerOrder" @click="setOrderPayout(lowerOrder?.orbs)" />
                    </span>
                  </template>
                  <span v-else>—</span>
                </dd>
              </dl>
            </div>
          </div>
          <div v-if="suggestedOrder"
            class="flex items-center justify-between gap-2 border-t border-gray-700 px-3 py-1 text-xs text-gray-300">
            <span class="inline-flex items-baseline flex-wrap gap-x-2">
              <span v-if="suggestedOrder.left < 0" class="text-yellow-200">{{ number(-suggestedOrder.left) }} more items needed</span>
              <span v-else>{{ number(suggestedOrder.left) }} left over</span>
              <span class="text-yellow-200" role="status">{{ copyFeedback }}</span>
            </span>
            <span v-if="targetInChaos !== undefined" aria-label="Target price in Chaos"
              :title="`${orbTotal(targetInChaos * 1000)} Chaos Orbs per 1,000 items`">
              <faustus-orb-amount :amount="formatExchangeRate(targetInChaos)" currency="chaos" />
            </span>
          </div>
          <div v-else-if="stockText && listingRateOverride !== ''" class="faustus-order-minimum flex items-center justify-between gap-2 border-t border-gray-700 px-3 py-1 text-xs text-gray-400">
            <span class="truncate" :title="orderUnavailable">{{ orderUnavailable }}</span>
            <button v-if="requiredStock !== undefined" type="button" class="faustus-fill" @click="fillMinimumStock">
              Set stock to {{ number(requiredStock) }}
            </button>
          </div>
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
            <faustus-orb-amount amount="" currency="chaos" />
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
        <a :href="wealthyLink" target="_blank" rel="noopener" class="inline-flex gap-1 items-center underline">
          Wealthy Exile
          <faustus-orb-amount v-if="wealthyPrice !== undefined" :amount="formatExchangeRate(wealthyPrice)" currency="chaos" />
        </a>
        <a :href="exilesLink" target="_blank" rel="noopener" class="inline-flex gap-1 items-center underline">
          Exiles Base
          <faustus-orb-amount v-if="exilesPrice" :amount="formatExchangeRate(exilesPrice.chaos)" currency="chaos" />
        </a>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { ITEMS_ITERATOR } from '@/assets/data'
import type { ParsedItem } from '@/parser'
import { useLeagues } from '@/web/background/Leagues'
import { displayRounding, usePoeninja } from '@/web/background/Prices'
import FaustusOrbAmount from './FaustusOrbAmount.vue'
import { compareRates, convertExchangeRate, formatExchangeRate, formatTradeVolume, listingRateInput, minimumStockForOrder, orderForStock, searchExchangeItems } from './faustus-rates'
import type { ExchangeItem } from './faustus-rates'
import { EXCHANGE_CHECK_INTERVAL, faustusCardExpanded, faustusPrices, refreshFaustus } from './useFaustus'
import { exilesBasePrice, refreshFaustusReferences, wealthyExilePrice } from './useFaustusReferences'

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
const orderPayout = ref<number>()
const copyFeedback = ref('')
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
function orderForPayout (payout?: number) {
  if (!stock.value || !orderRate.value) return
  return orderForStock(stock.value, target.value, orderRate.value.itemsPerOrb, payout)
}

const suggestedOrder = computed(() => orderForPayout(orderPayout.value))
const lowerOrder = computed(() => suggestedOrder.value && orderForPayout(suggestedOrder.value.orbs - 1))
const higherOrder = computed(() => suggestedOrder.value && orderForPayout(suggestedOrder.value.orbs + 1))
const requiredStock = computed(() => {
  if (!stock.value || !orderRate.value) return
  const minimum = minimumStockForOrder(target.value, orderRate.value.itemsPerOrb)
  if (minimum !== undefined && stock.value < minimum) return minimum
})
const orderUnavailable = computed(() => {
  if (!stock.value) return 'Enter a positive whole number of items.'
  if (!orderRate.value || !Number.isFinite(target.value) || target.value <= 0) return 'Enter a positive target rate.'
  if (requiredStock.value !== undefined) return `Need at least ${number(requiredStock.value)} items at this rate.`
  return 'No whole-number order at this rate.'
})

function setOrderPayout (payout: number | undefined) {
  if (payout === undefined) return
  orderPayout.value = payout
  copyFeedback.value = ''
}

function fillMinimumStock () {
  if (requiredStock.value === undefined) return
  stockOverride.value = String(requiredStock.value)
}

async function copyOrderAmount (field: 'items' | 'orbs') {
  const order = suggestedOrder.value
  if (!order) return

  try {
    await navigator.clipboard.writeText(String(order[field]))
    if (suggestedOrder.value === order) copyFeedback.value = `Copied ${order[field]}`
  } catch {
    if (suggestedOrder.value === order) copyFeedback.value = 'Could not copy'
  }
}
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
const itemPrice = computed(() => {
  const chaos = ninjaPrice.value?.chaos
  if (chaos === undefined || !Number.isFinite(chaos) || chaos <= 0) return

  const quote = current.value?.refName === 'Divine Orb' ? { min: chaos, currency: 'chaos' } : ninja.autoCurrency(chaos)
  return {
    amount: displayRounding(quote.min, props.manual || props.item?.stackSize != null),
    currency: quote.currency === 'div' ? 'divine' as const : 'chaos' as const
  }
})
const watchLink = computed(() => `https://poe.watch/?league=${encodeURIComponent(league.value ?? '')}`)
const wealthyCategory = computed(() => {
  const category = ninjaPrice.value && new URL(ninjaPrice.value.url).pathname.split('/').at(-2)
  if (!category) return
  if (category === 'threads') return 'Fragments'
  return category.charAt(0).toUpperCase() + category.slice(1).replace(/-/g, ' ')
})
const wealthyPrice = computed(() => league.value && current.value && wealthyCategory.value
  ? wealthyExilePrice(league.value, wealthyCategory.value, current.value.refName) : undefined)
const exilesPrice = computed(() => league.value && current.value
  ? exilesBasePrice(league.value, current.value.refName) : undefined)
const wealthyLink = computed(() => {
  if (!league.value || !current.value) return 'https://wealthyexile.com/economy'
  const query = new URLSearchParams({ league: league.value, name: current.value.refName })
  if (wealthyCategory.value) query.set('category', wealthyCategory.value)
  return `https://wealthyexile.com/economy?${query}`
})
const exilesLink = computed(() => {
  const leagueSlug = league.value?.toLowerCase().replace(/\s+/g, '-')
  const root = 'https://exilesbase.com/poe1/economy'
  if (!leagueSlug) return root
  const itemSlug = exilesPrice.value?.slug
  return `${root}/${encodeURIComponent(leagueSlug)}${itemSlug ? `/${itemSlug}` : ''}`
})

function refresh (manual = false) {
  now.value = Date.now()
  if (league.value && props.active && expanded.value) {
    void refreshFaustus(league.value, manual)
    if (current.value) refreshFaustusReferences(league.value, wealthyCategory.value, manual)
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
function orbTotal (value: number, approximation?: string): string {
  if (value > 0 && value < 0.01) return formatExchangeRate(value, undefined, approximation)
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 })
}
const differenceQuantity = computed(() => {
  const result = comparison.value
  return result.verdict !== 'unknown' && result.difference > 0 && result.difference < 0.1 ? 1000 : 1
})
const marketTime = (timestamp: number) => new Date(timestamp * 1000).toLocaleString([], {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short'
})

watch([league, expanded, () => props.active, () => current.value?.refName, wealthyCategory], () => refresh(), { immediate: true })
watch([league, () => current.value?.refName], () => {
  payoutOverride.value = undefined
})
watch([league, () => current.value?.refName, checkedStack], () => {
  stockOverride.value = undefined
})
watch([league, () => current.value?.refName, payoutCurrency, () => orderRate.value?.itemsPerOrb],
  () => { listingRateOverride.value = undefined })
watch([league, () => current.value?.refName, stock, target, payoutCurrency], () => {
  orderPayout.value = undefined
  copyFeedback.value = ''
})
watch(searchInput, input => input?.focus(), { flush: 'post' })
let timer: ReturnType<typeof setInterval>
onMounted(() => { timer = setInterval(() => refresh(), EXCHANGE_CHECK_INTERVAL) })
onUnmounted(() => clearInterval(timer))
</script>

<style scoped>
.faustus-panel {
  border: 1px solid #455f82;
  border-radius: 12px;
  background: #172336;
}

.faustus-panel-embedded {
  margin-bottom: -0.25rem;
}

.faustus-recommendation {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 2px 8px;
  padding: 8px 11px;
  border-inline-start: 3px solid #f7d184;
  border-radius: 5px;
  color: #f7d184;
  background: #25395e;
}

.faustus-recommendation-with-price {
  grid-template-columns: minmax(0, 1fr) max-content minmax(0, 1fr);
  padding-inline-start: 8px;
}

.faustus-recommendation-neutral {
  border-inline-start-color: #9eb4d1;
  color: #d7e4f6;
}

.faustus-recommendation-copy {
  grid-column: 1;
  grid-row: 1 / span 2;
  container-type: inline-size;
}

.faustus-recommendation-title {
  display: block;
  font-size: min(1.2rem, 12.5cqi);
  line-height: 1.2;
  white-space: nowrap;
}

.faustus-recommendation-percent {
  grid-column: 2;
  grid-row: 1 / span 2;
  font-size: 1.5rem;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.faustus-recommendation-with-price .faustus-recommendation-percent {
  grid-column: 3;
  justify-self: center;
  align-self: center;
}

.faustus-item-price {
  --faustus-orb-scale: 0.83;
  display: grid;
  grid-column: 2;
  grid-row: 1 / span 2;
  justify-items: center;
  color: #eef5ff;
  line-height: 1.1;
}

.faustus-item-price strong {
  font-size: 1.5rem;
}

.faustus-recommendation-unavailable {
  grid-column: 1;
  grid-row: 1 / span 2;
}

.faustus-recommendation-difference {
  color: #e0e9fa;
  font-size: min(0.75rem, 8.5cqi);
  white-space: nowrap;
}

.faustus-quotes,
.faustus-order {
  background: #101e34;
}

.faustus-quotes[data-recommended-currency="chaos"] {
  background: linear-gradient(to right, #20304a 50%, #101e34 50%);
}

.faustus-quotes[data-recommended-currency="divine"] {
  background: linear-gradient(to right, #101e34 50%, #20304a 50%);
}

.faustus-order-output {
  background: #284570;
}

.faustus-order-amount {
  display: flex;
  min-height: 1.5rem;
  align-items: center;
  gap: 0.25rem;
}

.faustus-copy {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 1.5rem;
  height: 1.5rem;
  padding: 0;
  color: #dceaff;
  border-radius: 3px;
}

.faustus-copy:hover {
  color: #fff;
}

.faustus-copy-glyph {
  position: relative;
  display: block;
  width: 1rem;
  height: 1rem;
}

.faustus-copy-glyph::before,
.faustus-copy-glyph::after {
  content: '';
  position: absolute;
  border: 1px solid currentColor;
  border-radius: 2px;
}

.faustus-copy-glyph::before {
  inset: 1px auto auto 1px;
  width: 8px;
  height: 9px;
  border-inline-end: 0;
  border-block-end: 0;
  border-radius: 2px 0 0;
}

.faustus-copy-glyph::after {
  inset: 4px auto auto 4px;
  width: 10px;
  height: 11px;
}

.faustus-order-steps {
  position: absolute;
  inset-inline-end: 0.5rem;
  inset-block-start: 50%;
  display: grid;
  gap: 2px;
  transform: translateY(-50%);
}

.faustus-order-step,
.faustus-fill {
  border: 1px solid #6b83a8;
  border-radius: 4px;
  background: #1b304e;
  color: #e6f0ff;
}

.faustus-order-step {
  display: grid;
  place-items: center;
  width: 1.5rem;
  height: 1.25rem;
  font: 0.8rem/1 system-ui, sans-serif;
}

.faustus-order-step-up::before { content: '↑'; }
.faustus-order-step-down::before { content: '↓'; }

.faustus-order-step:disabled {
  opacity: 0.45;
}

.faustus-order-step:hover:enabled,
.faustus-fill:hover {
  background: #31517a;
}

.faustus-order-minimum {
  border-inline-start: 2px solid #98aed1;
}

.faustus-fill {
  flex: none;
  padding: 0.2rem 0.45rem;
}
</style>
