<template>
  <section class="faustus-panel mx-4 mt-2 mb-2 p-3 shrink-0" :class="{ 'faustus-panel-embedded': !manual && expanded }"
    aria-label="Faustus Currency Exchange">
    <div class="flex items-center justify-between gap-2">
      <strong v-if="manual">Faustus Currency Exchange</strong>
      <button v-else type="button" class="font-semibold text-left" :aria-expanded="expanded"
        @click="updateView({ panelExpanded: !view.panelExpanded })">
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
        <div class="faustus-banner mb-2" role="group" aria-label="Sell recommendation">
          <div class="faustus-recommendation"
            :data-view="view.banner"
            :class="{ 'faustus-recommendation-compact': view.banner !== 'full',
              'faustus-recommendation-with-stack': bannerShowsStack,
              'faustus-recommendation-with-price': view.banner === 'full' && itemPrice, 'faustus-recommendation-neutral':
              comparison.verdict === 'tie' || comparison.verdict === 'unknown' }">
            <template v-if="showRecommendation && comparison.verdict !== 'unknown'">
              <div class="faustus-recommendation-copy">
                <div class="faustus-recommendation-headline">
                  <strong class="faustus-recommendation-title">{{ recommendation }}</strong>
                  <strong v-if="showInlinePremium" class="faustus-inline-premium" aria-label="Percentage difference">
                    {{ recommendationPremium }}
                  </strong>
                </div>
                <span v-if="view.banner === 'full'" class="faustus-recommendation-difference">
                  <faustus-orb-amount :amount="number(comparison.difference * differenceQuantity)" currency="chaos" />
                  {{ differenceQuantity === 1 ? 'more per item' : 'more / 1k items' }}
                </span>
              </div>
            </template>
            <span v-else-if="showRecommendation && comparison.verdict === 'unknown'"
              class="faustus-recommendation-unavailable text-xs text-gray-300">{{ unavailable[comparison.reason] }}</span>
            <div v-if="view.banner !== 'recommendation' && (itemPrice || view.banner !== 'full' || bannerShowsStack)"
              class="faustus-item-price" role="group" aria-label="Item price" title="poe.ninja reference price">
              <span v-if="itemPrice && (view.banner === 'full' || (view.banner === 'price' && stackEstimate !== undefined))"
                class="text-xs font-normal text-gray-300">Item price</span>
              <span v-else-if="itemPrice && view.banner === 'premium' && comparison.verdict === 'unknown'"
                class="text-xs font-normal text-gray-300">poe.ninja price</span>
              <strong v-if="itemPrice"><faustus-orb-amount :amount="itemPrice.amount" :currency="itemPrice.currency" /></strong>
              <span v-else class="text-xs text-gray-300">Item price unavailable</span>
            </div>
            <div v-if="bannerShowsStack && stackEstimate !== undefined"
              class="faustus-item-price faustus-banner-stack" role="group" aria-label="Checked stack estimate"
              :title="stackEstimateTitle">
              <span class="text-xs font-normal text-gray-300">Stack estimate</span>
              <strong><faustus-orb-amount :amount="orbTotal(stackEstimate)" currency="divine" /></strong>
            </div>
            <strong v-if="view.banner !== 'price' && !showInlinePremium && comparison.verdict !== 'unknown'"
              class="faustus-recommendation-percent" aria-label="Percentage difference">
              {{ recommendationPremium }}
              <span v-if="view.banner === 'premium' && comparison.verdict !== 'tie'" class="faustus-premium-currency">
                for {{ comparison.verdict === 'divine' ? 'Divines' : 'Chaos' }}
              </span>
            </strong>
            <span v-else-if="view.banner === 'premium' && comparison.verdict === 'unknown'"
              class="faustus-premium-unavailable text-xs text-gray-300" :title="unavailable[comparison.reason]">
              {{ premiumUnavailable }}
            </span>
            <faustus-view-cycle class="faustus-banner-picker" :active="bannerIndex" :label="bannerLabels[view.banner]"
              :next-label="bannerLabels[nextBannerView]" @click="cycleBannerView" />
          </div>
          <p v-if="comparison.verdict !== 'unknown' && comparison.mixedHours" class="mt-1 text-xs text-gray-400">
            Estimate based on different Faustus trade hours.
          </p>
        </div>
        <div class="faustus-details rounded border border-gray-700 overflow-hidden">
          <div class="faustus-market-header">
            <button type="button" class="faustus-section-heading flex-1 min-w-0" aria-label="Market details"
              :aria-expanded="view.marketExpanded" aria-controls="faustus-market-details"
              @click="updateView({ marketExpanded: !view.marketExpanded })">
              <i class="fas" :class="view.marketExpanded ? 'fa-chevron-down' : 'fa-chevron-right'" aria-hidden="true" />
              <strong>Market details</strong>
              <span v-if="!bannerShowsStack && stackEstimate !== undefined" class="faustus-market-stack"
                aria-label="Checked stack estimate" :title="stackEstimateTitle">
                <span>Stack</span>
                <faustus-orb-amount :amount="orbTotal(stackEstimate)" currency="divine" />
              </span>
              <span v-if="!view.marketExpanded" class="faustus-section-summary" aria-label="Market price summary"
                title="Chaos per item when selling for Chaos or Divines, respectively">
                <span class="text-gray-400">Chaos / Divines</span>
                <span v-for="route in saleRoutes" :key="route.currency">
                  <faustus-orb-amount v-if="route.quotes[0].value !== undefined"
                    :amount="formatExchangeRate(route.quotes[0].value, undefined, '~')" currency="chaos" />
                  <span v-else class="text-gray-400">—</span>
                </span>
              </span>
            </button>
            <div class="shrink-0 mr-1" role="group" aria-label="Market details views">
              <faustus-view-cycle :active="marketIndex" :label="marketLabels[view.market]"
                :next-label="marketLabels[nextMarketView]" @click="cycleMarketView" />
            </div>
          </div>
          <div v-show="view.marketExpanded" id="faustus-market-details" class="border-t border-gray-700"
            aria-live="polite">
            <template v-if="view.market === 'ledger'">
              <table class="faustus-ledger" aria-label="Complete ledger">
                <thead>
                  <tr>
                    <th scope="col">Sell for</th>
                    <th scope="col">Per item</th>
                    <th v-if="checkedStack" scope="col">Stack payout</th>
                    <th scope="col">Traded</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="route in saleRoutes" :key="route.currency" :data-preferred="route.currency === comparison.verdict">
                    <th scope="row">{{ route.currency === 'chaos' ? 'Chaos' : 'Divines' }}</th>
                    <td>
                      <div v-for="quote in route.quotes" :key="quote.currency" class="faustus-ledger-amount">
                        <faustus-orb-amount v-if="quote.value !== undefined"
                          :amount="formatExchangeRate(quote.value, undefined, '~')" :currency="quote.currency"
                          :title="quote.currency === route.currency ? 'Direct exchange rate' : 'Converted equivalent'" />
                        <span v-else class="text-gray-400">—</span>
                      </div>
                    </td>
                    <td v-if="checkedStack">
                      <div v-for="quote in route.quotes" :key="quote.currency" class="faustus-ledger-amount">
                        <faustus-orb-amount v-if="quote.value !== undefined" :amount="orbTotal(quote.value * checkedStack, '~')"
                          :currency="quote.currency" :title="quote.currency === route.currency ? 'Stack payout' : 'Converted equivalent'" />
                        <span v-else class="text-gray-400">—</span>
                      </div>
                    </td>
                    <td :title="route.rate ? `${number(route.rate.volume)} traded · ${marketTime(route.rate.timestamp)}` : undefined">
                      {{ route.rate ? formatTradeVolume(route.rate.volume) : '—' }}
                      <div v-if="route.rate && !sharedTradeHour" class="faustus-ledger-time">
                        {{ marketHour(route.rate.timestamp) }}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
              <div v-if="checkedStack" class="faustus-market-context">
                {{ number(checkedStack) }} {{ checkedStack === 1 ? 'item' : 'items' }} checked
              </div>
            </template>
            <template v-else-if="view.market === 'chaos'">
              <div class="faustus-market-pair" aria-label="Chaos per item">
                <div v-for="route in saleRoutes" :key="route.currency" :data-preferred="route.currency === comparison.verdict">
                  <span class="faustus-market-label">{{ route.label }}</span>
                  <faustus-orb-amount v-if="route.quotes[0].value !== undefined"
                    :amount="formatExchangeRate(route.quotes[0].value, undefined, '~')" currency="chaos" />
                  <span v-else class="text-gray-400">—</span>
                </div>
              </div>
              <template v-if="checkedStack">
                <div class="faustus-market-context">Stack value in Chaos · {{ number(checkedStack) }} {{ checkedStack === 1 ? 'item' : 'items' }}</div>
                <div class="faustus-market-pair border-t border-gray-700" aria-label="Stack value in Chaos">
                  <div v-for="route in saleRoutes" :key="route.currency" :data-preferred="route.currency === comparison.verdict">
                    <faustus-orb-amount v-if="route.quotes[0].value !== undefined"
                      :amount="orbTotal(route.quotes[0].value * checkedStack, '~')" currency="chaos" />
                    <span v-else class="text-gray-400">—</span>
                  </div>
                </div>
              </template>
            </template>
            <template v-else-if="view.market === 'stack'">
              <template v-if="checkedStack">
                <div v-if="stackComparison.gain !== undefined && (comparison.verdict === 'chaos' || comparison.verdict === 'divine')"
                  class="faustus-stack-gain">
                  <strong>Extra from selling for {{ comparison.verdict === 'divine' ? 'Divines' : 'Chaos' }}</strong>
                  <faustus-orb-amount :amount="orbTotal(stackComparison.gain, '~')" :currency="stackComparison.currency" />
                </div>
                <div v-else class="faustus-stack-gain">
                  <span>{{ comparison.verdict === 'tie' ? 'About the same payout' : 'Stack gain unavailable' }}</span>
                </div>
                <div class="faustus-market-pair" aria-label="Stack payouts">
                  <div v-for="route in stackComparison.payouts" :key="route.currency" :data-preferred="route.currency === comparison.verdict">
                    <span class="faustus-market-label">{{ route.label }}</span>
                    <faustus-orb-amount v-if="route.total !== undefined"
                      :amount="orbTotal(route.total, '~')" :currency="stackComparison.currency" />
                    <span v-else class="text-gray-400">—</span>
                  </div>
                </div>
                <div class="faustus-market-context">
                  {{ number(checkedStack) }} {{ checkedStack === 1 ? 'item' : 'items' }} checked
                </div>
              </template>
              <p v-else class="faustus-market-context">Check an item stack to see its payout.</p>
            </template>
            <div v-else class="faustus-market-pair faustus-market-quick" aria-label="Direct rates">
              <div v-for="route in saleRoutes" :key="route.currency" :data-preferred="route.currency === comparison.verdict">
                <span class="faustus-market-label">{{ route.currency === 'chaos' ? 'Chaos' : 'Divines' }}</span>
                <faustus-orb-amount v-if="route.rate" :amount="formatExchangeRate(route.rate.value, undefined, '~')"
                  :currency="route.currency" />
                <span v-else class="text-gray-400">—</span>
              </div>
            </div>
          </div>
        </div>
        <div v-if="orderRate" class="faustus-order mt-2 rounded border border-gray-700"
          aria-label="Suggested Faustus order">
          <div class="faustus-order-heading">
            <button type="button" class="faustus-section-heading flex-1" aria-label="Suggested Faustus order"
              :aria-expanded="view.orderExpanded" aria-controls="faustus-order-details"
              @click="updateView({ orderExpanded: !view.orderExpanded })">
              <i class="fas" :class="view.orderExpanded ? 'fa-chevron-down' : 'fa-chevron-right'" aria-hidden="true" />
              <strong>Suggested Faustus order</strong>
              <span v-if="!view.orderExpanded && suggestedOrder" class="faustus-section-summary" aria-label="Suggested order summary">
                {{ number(suggestedOrder.items) }} {{ suggestedOrder.items === 1 ? 'item' : 'items' }} →
                <faustus-orb-amount :amount="number(suggestedOrder.orbs)" :currency="payoutCurrency" />
              </span>
            </button>
            <select v-if="view.orderExpanded" aria-label="Payout currency" :value="payoutCurrency"
              class="rounded border border-gray-600 bg-gray-900 px-1.5 py-0.5 text-xs text-gray-100"
              @change="payoutOverride = ($event.target as HTMLSelectElement).value as 'chaos' | 'divine'">
              <option value="chaos" :disabled="orderMarketRates.chaos === undefined">Receive Chaos</option>
              <option value="divine" :disabled="orderMarketRates.divine === undefined">Receive Divines</option>
            </select>
            <div v-if="view.orderExpanded && showDivineRateHelp" class="faustus-rate-help">
              <ui-popover tag-name="button" type="button" aria-label="Help with Items per Divine"
                trigger="mouseenter focus" placement="top-end" boundary="#price-window" theme="faustus-help">
                <template #target><span aria-hidden="true">?</span></template>
                <template #content>
                  <div class="faustus-rate-help-copy">
                    <p>This tool helps you sell through Faustus. It starts with the size of the stack you checked and fills in
                      <strong>Items per Divine</strong> using the exchange rate.</p>
                    <p><strong>To get the most out of your sale</strong>, put Divine Orbs in <strong>I Want</strong> in Faustus,
                      then hold <strong>Alt</strong> while hovering over <strong>Market Ratio</strong> to see <strong>Competing Trades</strong>.
                      Enter the competing rate in <strong>Items per Divine</strong> and adjust <strong>Items available</strong> if you’re selling
                      more than one stack. The tool calculates what to enter in <strong>I Have</strong> and <strong>I Want</strong>.</p>
                    <p><strong>Payout arrows</strong> — Click to adjust by 1 Divine, <strong>Ctrl-click</strong> for 10,
                      or <strong>Shift-click</strong> for 100.</p>
                  </div>
                </template>
              </ui-popover>
            </div>
          </div>
          <div v-show="view.orderExpanded" id="faustus-order-details" class="border-t border-gray-700">
            <div class="grid grid-cols-2 divide-x divide-gray-700">
              <dl class="faustus-order-output relative px-3 py-1.5" :class="{ 'pr-10': suggestedOrder }">
                <dt class="faustus-order-label">I Want</dt>
                <dd class="faustus-order-amount font-semibold">
                  <template v-if="suggestedOrder">
                    <faustus-orb-amount :amount="number(suggestedOrder.orbs)" :currency="payoutCurrency" />
                    <button type="button" class="faustus-copy" aria-label="Copy I Want"
                      title="Copy payout quantity" @click="copyOrderAmount('orbs')">
                      <span class="faustus-copy-glyph" aria-hidden="true" />
                    </button>
                    <span class="faustus-order-steps" role="group" aria-label="Adjust payout">
                      <button type="button" class="faustus-order-step faustus-order-step-up" aria-label="Increase payout by one"
                        title="Click for 1, Ctrl-click for 10, Shift-click for 100"
                        :disabled="!higherOrder" @click="setOrderPayout(1, $event)" />
                      <button type="button" class="faustus-order-step faustus-order-step-down" aria-label="Decrease payout by one"
                        title="Click for 1, Ctrl-click for 10, Shift-click for 100"
                        :disabled="!lowerOrder" @click="setOrderPayout(-1, $event)" />
                    </span>
                  </template>
                  <span v-else>—</span>
                </dd>
              </dl>
              <dl class="faustus-order-output px-3 py-1.5">
                <dt class="faustus-order-label">I Have</dt>
                <dd class="faustus-order-amount font-semibold tabular-nums">
                  <template v-if="suggestedOrder">
                    {{ number(suggestedOrder.items) }}
                    <span class="faustus-order-label">{{ suggestedOrder.items === 1 ? 'item' : 'items' }}</span>
                  </template>
                  <span v-else>—</span>
                  <button v-if="suggestedOrder" type="button" class="faustus-copy" aria-label="Copy I Have"
                    title="Copy item quantity" @click="copyOrderAmount('items')">
                    <span class="faustus-copy-glyph" aria-hidden="true" />
                  </button>
                </dd>
              </dl>
            </div>
            <div class="grid grid-cols-2 divide-x divide-gray-700 border-t border-gray-700">
              <label class="block min-w-0 px-3 py-1.5 faustus-order-label">
                Items available
                <input type="text" inputmode="numeric" placeholder="Enter quantity" :value="stockText"
                  class="mt-1 block w-full min-w-0 rounded border border-gray-600 bg-gray-900 px-1.5 py-0.5 tabular-nums faustus-order-input text-gray-100 focus:border-gray-400"
                  @input="stockOverride = ($event.target as HTMLInputElement).value" />
              </label>
              <label class="block min-w-0 px-3 py-1.5 faustus-order-label">
                {{ orderRateLabel }}
                <input type="number" min="0" step="any" inputmode="decimal" aria-label="Target listing rate"
                  :value="listingRateOverride ?? orderRate.amount"
                  class="mt-1 block w-full min-w-0 rounded border border-gray-600 bg-gray-900 px-1.5 py-0.5 tabular-nums faustus-order-input text-gray-100 focus:border-gray-400"
                  @input="listingRateOverride = ($event.target as HTMLInputElement).value" />
              </label>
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
            <div v-else-if="stockText && listingRateOverride !== ''" class="faustus-order-minimum m-1 flex items-center justify-between gap-2 px-2 py-1 text-xs text-gray-300">
              <span class="truncate" :title="orderUnavailable">{{ orderUnavailable }}</span>
              <button v-if="requiredStock !== undefined" type="button" class="faustus-fill" @click="fillMinimumStock">
                Set stock to {{ number(requiredStock) }}
              </button>
            </div>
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
            <output class="inline-flex items-center text-gray-200" aria-label="Divine equivalent">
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
      <div class="faustus-references mt-1 text-xs text-gray-400" aria-label="Price references">
        <a v-if="ninjaPrice" :href="ninjaPrice.url" target="_blank" rel="noopener">
          <span class="underline underline-offset-2">poe.ninja</span>
          <faustus-orb-amount :amount="formatExchangeRate(ninjaPrice.chaos, undefined, '~')" currency="chaos" />
        </a>
        <a :href="wealthyLink" target="_blank" rel="noopener">
          <span class="underline underline-offset-2">Wealthy Exile</span>
          <faustus-orb-amount v-if="wealthyPrice !== undefined" :amount="formatExchangeRate(wealthyPrice, undefined, '~')" currency="chaos" />
        </a>
        <a :href="gggLink" :title="gggTitle" target="_blank" rel="noopener">
          <span class="underline underline-offset-2">GGG</span>
          <faustus-orb-amount v-if="gggPrice" :amount="formatExchangeRate(gggPrice.chaos, undefined, '~')" currency="chaos" />
        </a>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { FAUSTUS_BANNER_VIEWS, FAUSTUS_MARKET_VIEWS } from '@ipc/faustus-view'
import type { FaustusBannerView, FaustusMarketView, FaustusView } from '@ipc/faustus-view'
import { ITEMS_ITERATOR } from '@/assets/data'
import type { ParsedItem } from '@/parser'
import { Host } from '@/web/background/IPC'
import { useLeagues } from '@/web/background/Leagues'
import { displayRounding, usePoeninja } from '@/web/background/Prices'
import UiPopover from '@/web/ui/Popover.vue'
import FaustusOrbAmount from './FaustusOrbAmount.vue'
import FaustusViewCycle from './FaustusViewCycle.vue'
import { compareRates, convertExchangeRate, estimateStackInDivines, formatExchangeRate, formatOrbTotal, formatTradeVolume, listingRateInput, minimumStockForOrder, orderForStock, searchExchangeItems, stackPayoutCurrency, stepOrderPayout } from './faustus-rates'
import type { ExchangeItem } from './faustus-rates'
import { EXCHANGE_CHECK_INTERVAL, faustusPrices, refreshFaustus } from './useFaustus'
import { gggExchangePrice, refreshFaustusReferences, wealthyExilePrice } from './useFaustusReferences'

const props = defineProps<{ manual: boolean, item?: ParsedItem, active: boolean }>()
const view = Host.faustusView
const expanded = computed(() => props.manual || view.value.panelExpanded)
const bannerLabels: Record<FaustusBannerView, string> = {
  full: 'Full',
  premium: 'Price + premium',
  price: 'Price only',
  recommendation: 'Recommendation only'
}
const marketLabels: Record<FaustusMarketView, string> = {
  ledger: 'Complete ledger',
  chaos: 'Chaos comparison',
  stack: 'Stack gain',
  quick: 'Quick glance'
}
const bannerIndex = computed(() => FAUSTUS_BANNER_VIEWS.indexOf(view.value.banner))
const marketIndex = computed(() => FAUSTUS_MARKET_VIEWS.indexOf(view.value.market))
const nextBannerView = computed(() => FAUSTUS_BANNER_VIEWS[(bannerIndex.value + 1) % FAUSTUS_BANNER_VIEWS.length])
const nextMarketView = computed(() => FAUSTUS_MARKET_VIEWS[(marketIndex.value + 1) % FAUSTUS_MARKET_VIEWS.length])
const showRecommendation = computed(() => view.value.banner === 'full' || view.value.banner === 'recommendation')

function cycleBannerView () {
  updateView({ banner: nextBannerView.value })
}

function cycleMarketView () {
  updateView({ market: nextMarketView.value, marketExpanded: true })
}

function updateView (change: Partial<FaustusView>) {
  view.value = { ...view.value, ...change }
  Host.sendEvent({ name: 'CLIENT->MAIN::save-faustus-view', payload: view.value })
}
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
const stackEstimate = computed(() => estimateStackInDivines(
  checkedStack.value, rates.value?.chaos, rates.value?.divine, divineOrb.value, now.value
))
const bannerShowsStack = computed(() => stackEstimate.value !== undefined &&
  (view.value.banner === 'full' || view.value.banner === 'price'))
const showInlinePremium = computed(() => view.value.banner === 'full' && bannerShowsStack.value)
const stackEstimateTitle = computed(() => `Estimated Divine value of the ${number(checkedStack.value ?? 0)} checked items at recent Faustus rates`)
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
const stackComparison = computed(() => {
  const [chaos, divine] = saleRoutes.value
  const stock = checkedStack.value ?? 0
  const currency = stackPayoutCurrency(stock, chaos.quotes[1].value, divine.quotes[1].value)
  const index = currency === 'divine' ? 1 : 0
  const payouts = saleRoutes.value.map(route => {
    const rate = route.quotes[index].value
    return { label: route.label, currency: route.currency, total: rate === undefined ? undefined : rate * stock }
  })
  const [chaosTotal, divineTotal] = payouts.map(route => route.total)
  const gain = chaosTotal === undefined || divineTotal === undefined ? undefined : Math.abs(divineTotal - chaosTotal)
  return { currency, payouts, gain }
})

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
const showDivineRateHelp = computed(() => payoutCurrency.value === 'divine' && orderRate.value?.itemsPerOrb)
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
  return orderForStock(stock.value, target.value, orderRate.value.itemsPerOrb, payout, payoutCurrency.value)
}

const suggestedOrder = computed(() => orderForPayout(orderPayout.value))
function steppedOrder (step: number) {
  if (!stock.value || !orderRate.value || !suggestedOrder.value) return
  return stepOrderPayout(stock.value, target.value, orderRate.value.itemsPerOrb, suggestedOrder.value.orbs, step, payoutCurrency.value)
}

const lowerOrder = computed(() => steppedOrder(-1))
const higherOrder = computed(() => steppedOrder(1))
const requiredStock = computed(() => {
  if (!stock.value || !orderRate.value) return
  const minimum = minimumStockForOrder(target.value, orderRate.value.itemsPerOrb, payoutCurrency.value)
  if (minimum !== undefined && stock.value < minimum) return minimum
})
const orderUnavailable = computed(() => {
  if (!stock.value) return 'Enter a positive whole number of items.'
  if (!orderRate.value || !Number.isFinite(target.value) || target.value <= 0) return 'Enter a positive target rate.'
  if (requiredStock.value !== undefined) return `Need at least ${number(requiredStock.value)} items at this rate.`
  return 'No whole-number order at this rate.'
})

function setOrderPayout (direction: 1 | -1, event: MouseEvent) {
  const step = event.shiftKey ? 100 : event.ctrlKey ? 10 : 1
  const order = steppedOrder(direction * step)
  if (!order) return
  orderPayout.value = order.orbs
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
const recommendationPremium = computed(() => {
  const result = comparison.value
  if (result.verdict === 'unknown') return
  return `${result.verdict === 'tie' ? '' : '+'}${number(result.percent)}%`
})
const unavailable = {
  missing: 'Insufficient data for both direct sale routes.',
  thin: 'Low confidence in one or more markets.',
  stale: 'At least one Faustus trade rate is too old for a recommendation.'
}
const premiumUnavailable = computed(() => {
  const { chaos, divine } = rates.value ?? {}
  if (chaos && !divine) return 'No Divine rate'
  if (divine && !chaos) return 'No Chaos rate'
  return 'Premium unavailable'
})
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
const gggPrice = computed(() => league.value && current.value
  ? gggExchangePrice(league.value, current.value.refName) : undefined)
const wealthyLink = computed(() => {
  if (!league.value || !current.value) return 'https://wealthyexile.com/economy'
  const query = new URLSearchParams({ league: league.value, name: current.value.refName })
  if (wealthyCategory.value) query.set('category', wealthyCategory.value)
  return `https://wealthyexile.com/economy?${query}`
})
const gggLink = computed(() => gggPrice.value
  ? `https://web.poecdn.com/api/currency-exchange/${gggPrice.value.timestamp}`
  : 'https://www.pathofexile.com/developer/docs/reference#currencyexchange')
const gggTitle = computed(() => {
  const quote = gggPrice.value
  if (!quote) return 'No GGG Exchange quote for this item'
  const market = quote.viaDivine ? 'Divine trades converted to Chaos' : 'Direct Chaos trades'
  return `GGG Exchange · ${market} · ${league.value} · Hour starting ${marketTime(quote.timestamp)}`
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
const orbTotal = (value: number, approximation?: string) => formatOrbTotal(value, undefined, approximation)
const differenceQuantity = computed(() => {
  const result = comparison.value
  return result.verdict !== 'unknown' && result.difference > 0 && result.difference < 0.1 ? 1000 : 1
})
const marketHour = (timestamp: number) => new Date(timestamp * 1000).toLocaleTimeString([], {
  hour: 'numeric', minute: '2-digit'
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

.faustus-banner {
  container-type: inline-size;
}

.faustus-recommendation,
.faustus-details,
.faustus-order {
  --faustus-amount-size: 1rem;
  --faustus-orb-art: 0.9375rem;
  font-size: var(--faustus-amount-size);
}

:is(.faustus-recommendation, .faustus-details, .faustus-order) :deep(.faustus-orb-slot) {
  position: relative;
  display: inline-block;
  flex: none;
  width: calc(1.08 * var(--faustus-orb-art));
  height: var(--faustus-orb-art);
}

:is(.faustus-recommendation, .faustus-details, .faustus-order) :deep(.faustus-orb-icon) {
  /* Match the visible artwork while keeping the same alignment slot in every column. */
  position: absolute;
  top: 50%;
  left: 50%;
  width: calc(1.237 * var(--faustus-orb-art));
  max-width: none;
  height: auto;
  margin: 0;
  transform: translate(-48%, -49%);
}

:is(.faustus-recommendation, .faustus-details, .faustus-order) :deep(.faustus-orb-icon-divine) {
  width: calc(1.068 * var(--faustus-orb-art));
  transform: translate(-51%, -49%);
}

.faustus-recommendation {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  block-size: 3.125rem;
  gap: 6px;
  padding-inline: 11px 36px;
  border-inline-start: 3px solid #f7d184;
  border-radius: 5px;
  color: #f7d184;
  background: #25395e;
}

.faustus-recommendation-with-price {
  grid-template-columns: minmax(0, 1fr) max-content minmax(max-content, 1fr);
  padding-inline-start: 8px;
}

.faustus-recommendation[data-view="full"].faustus-recommendation-with-stack {
  grid-template-columns: minmax(0, 1.9fr) minmax(0, 0.85fr) minmax(0, 0.95fr);
}

.faustus-recommendation[data-view="full"] .faustus-banner-stack {
  grid-column: 3;
}

.faustus-recommendation[data-view="full"].faustus-recommendation-with-stack .faustus-recommendation-headline {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  white-space: nowrap;
}

.faustus-recommendation[data-view="full"].faustus-recommendation-with-stack .faustus-recommendation-title {
  font-size: min(var(--faustus-amount-size), 8.8cqi);
}

.faustus-inline-premium {
  font-size: min(0.875rem, 7.5cqi);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.faustus-recommendation > .faustus-banner-picker {
  --faustus-dot-size: 5px;
  --faustus-dot-gap: 4px;
  position: absolute;
  inset: 0 3px 0 auto;
  width: 32px;
  height: auto;
}

.faustus-recommendation-neutral {
  border-inline-start-color: #9eb4d1;
  color: #d7e4f6;
}

.faustus-recommendation-copy {
  grid-column: 1;
  grid-row: 1;
  container-type: inline-size;
}

.faustus-recommendation-title {
  display: block;
  font-size: min(var(--faustus-amount-size), 12.5cqi);
  line-height: 1.2;
  white-space: nowrap;
}

.faustus-recommendation-percent {
  grid-column: 2;
  grid-row: 1;
  font-size: var(--faustus-amount-size);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.faustus-recommendation-with-price .faustus-recommendation-percent {
  grid-column: 3;
  justify-self: center;
  align-self: center;
}

.faustus-item-price {
  display: grid;
  grid-column: 2;
  grid-row: 1;
  justify-items: center;
  color: #eef5ff;
  line-height: 1.1;
}

.faustus-item-price strong {
  font-size: var(--faustus-amount-size);
}

.faustus-recommendation-compact {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.faustus-recommendation-compact .faustus-recommendation-copy {
  container-type: normal;
}

.faustus-recommendation-compact .faustus-recommendation-title {
  font-size: min(var(--faustus-amount-size), 4.7cqi);
}

.faustus-recommendation-compact .faustus-item-price {
  grid-column: 1;
}

.faustus-recommendation-compact .faustus-recommendation-percent {
  justify-self: center;
  white-space: nowrap;
}

.faustus-premium-unavailable {
  grid-area: 1 / 2;
  justify-self: center;
  text-align: center;
}

.faustus-recommendation[data-view="price"] {
  --faustus-amount-size: 1.25rem;
  --faustus-orb-art: 1.1875rem;
  grid-template-columns: minmax(0, 1fr);
  padding-inline: 34px 37px;
}

.faustus-recommendation[data-view="price"].faustus-recommendation-with-stack {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  padding-inline-start: 11px;
}

.faustus-recommendation-compact .faustus-banner-stack {
  grid-column: 2;
}

.faustus-premium-currency {
  font-size: 0.76em;
}

.faustus-recommendation-unavailable {
  grid-column: 1;
  grid-row: 1;
}

.faustus-recommendation-difference {
  color: #e0e9fa;
  font-size: min(0.75rem, 8.5cqi);
  white-space: nowrap;
}

.faustus-recommendation-difference :deep(.tabular-nums) {
  font-size: var(--faustus-amount-size);
}

.faustus-details,
.faustus-order {
  background: #101e34;
}

.faustus-market-header {
  display: flex;
  align-items: flex-start;
}

.faustus-market-header > div {
  margin-block-start: 2px;
}

.faustus-market-header > .faustus-section-heading {
  flex-wrap: wrap;
}

.faustus-market-stack {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-inline-start: 0.2rem;
  padding-inline-start: 0.55rem;
  border-inline-start: 1px solid #455674;
  color: #dceaff;
  white-space: nowrap;
}

.faustus-ledger {
  width: 100%;
  font-size: var(--faustus-amount-size);
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}

.faustus-ledger th,
.faustus-ledger td {
  padding: 0.35rem clamp(0.25rem, 1.8%, 0.65rem);
  text-align: right;
  vertical-align: top;
  font-weight: inherit;
}

.faustus-ledger th:first-child {
  text-align: left;
}

.faustus-ledger tbody tr,
.faustus-market-context {
  border-top: 1px solid #455674;
}

.faustus-ledger thead,
.faustus-ledger-time,
.faustus-market-context,
.faustus-market-label {
  color: #c4d2e8;
}

.faustus-ledger thead,
.faustus-market-label {
  font-size: 0.8125rem;
}

.faustus-ledger-amount {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  min-height: 1.25em;
}

.faustus-ledger-time {
  margin-top: 0.14rem;
}

.faustus-ledger [data-preferred="true"],
.faustus-market-pair [data-preferred="true"] {
  background: #20304a;
}

.faustus-market-context {
  padding: 0.25rem 0.75rem;
  font-size: 0.75rem;
}

.faustus-market-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  text-align: center;
}

.faustus-market-pair > div {
  padding: 0.42rem 0.55rem;
}

.faustus-market-pair > div + div {
  border-inline-start: 1px solid #455674;
}

.faustus-market-label {
  display: block;
}

.faustus-market-quick > div {
  display: flex;
  align-items: center;
  justify-content: space-evenly;
  gap: 0.3rem;
}

.faustus-stack-gain {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  padding: 0.35rem 0.75rem;
  color: #f7d184;
  background: #25395e;
}

.faustus-section-heading {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 1.8rem;
  padding: 0.25rem 0.75rem;
  text-align: left;
  font-size: 0.75rem;
  color: #e0e9fa;
}

.faustus-section-heading:hover,
.faustus-section-heading:focus-visible {
  background: #20304a;
}

.faustus-section-heading i {
  flex: 0 0 0.65rem;
  font-size: 0.65rem;
}

.faustus-section-summary {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  column-gap: 0.45rem;
  margin-inline-start: auto;
  text-align: right;
  color: #dceaff;
}

.faustus-order-heading {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  padding-inline-end: 0.5rem;
}

.faustus-order-heading select {
  font-size: 0.8125rem;
}

.faustus-order-label {
  color: #c4d2e8;
  font-size: 0.8125rem;
}

.faustus-order-input,
.faustus-order-amount {
  font-size: var(--faustus-amount-size);
}

.faustus-order [aria-label="Target price in Chaos"] {
  font-size: var(--faustus-amount-size);
}

.faustus-references {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.2rem 0.45rem;
}

.faustus-references a {
  display: inline-flex;
  align-items: baseline;
  gap: 0.22rem;
  white-space: nowrap;
  text-decoration: none;
}

.faustus-order-output {
  background: #284570;
}

.faustus-rate-help :deep(button) {
  display: grid;
  place-items: center;
  width: 1.1875rem;
  height: 1.1875rem;
  border: 1px solid #6b83a8;
  border-radius: 50%;
  color: #dceaff;
  font: 600 0.7rem/1 system-ui, sans-serif;
}

.faustus-rate-help :deep(button:hover),
.faustus-rate-help :deep(button:focus-visible) {
  background: #284570;
}

.faustus-rate-help-copy {
  display: grid;
  gap: 0.5rem;
  width: min(20rem, calc(100vw - 2rem));
  padding: 0.5rem;
  font: 0.8rem/1.45 system-ui, sans-serif;
}

:global(.tippy-box[data-theme~='faustus-help']) {
  --faustus-help-background: #304866;
  background-color: var(--faustus-help-background);
  color: #edf4ff;
  box-shadow: 0 0 0 1px #6682a6, 0 5px 16px #0f1929aa;
}

:global(.tippy-box[data-theme~='faustus-help'] > .tippy-arrow) {
  color: var(--faustus-help-background);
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
  border-inline-start: 3px solid #98aed1;
  border-radius: 5px;
  background: #192c49;
}

.faustus-fill {
  flex: none;
  padding: 0.2rem 0.45rem;
}
</style>
