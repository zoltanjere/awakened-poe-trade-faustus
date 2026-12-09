import { distance } from 'fastest-levenshtein'

export interface ExchangeItem {
  name: string
  refName: string
}

export function formatExchangeRate (value: number, locale?: string, approximation = '≈'): string {
  const { orbs, items } = roundedRate(value)
  const options = { maximumFractionDigits: 1 }
  if (value > 0 && value < 0.1) return `${approximation}1/${(items / orbs).toLocaleString(locale, options)}`
  return (orbs / items).toLocaleString(locale, options)
}

export function formatOrbTotal (value: number, locale?: string, approximation?: string): string {
  if (value > 0 && value < 0.05) return formatExchangeRate(value, locale, approximation)
  return value.toLocaleString(locale, { maximumFractionDigits: 1 })
}

export function stackPayoutCurrency (
  stock: number, chaosSaleInDivines: number | undefined, divineSaleInDivines: number | undefined
): 'divine' | 'chaos' {
  return Math.max(chaosSaleInDivines ?? 0, divineSaleInDivines ?? 0) * stock >= 1 ? 'divine' : 'chaos'
}

function roundedRate (value: number) {
  if (value > 0 && value < 0.1) {
    const reciprocal = 1 / value
    const scale = reciprocal >= 100 ? 1 : 10
    return { orbs: scale, items: Math.round(reciprocal * scale) }
  }
  return { orbs: Math.round(value * 10), items: 10 }
}

export function listingRateInput (value: number) {
  const { orbs, items } = roundedRate(value)
  const itemsPerOrb = value > 0 && value < 0.1
  return { amount: itemsPerOrb ? items / orbs : orbs / items, itemsPerOrb }
}

type PayoutCurrency = 'chaos' | 'divine'

export function orderForStock (
  stock: number, target: number, itemsPerPayoutOrb: boolean, requestedOrbs?: number, currency?: PayoutCurrency
) {
  if (!Number.isSafeInteger(stock) || stock < 1 || !positive(target)) return

  const itemsPerOrb = itemsPerPayoutOrb ? target : 1 / target
  const orbs = requestedOrbs ?? floorOrderAmount(stock / itemsPerOrb)
  if (!Number.isSafeInteger(orbs) || orbs < 1) return

  let calculatedItems = floorOrderAmount(orbs * itemsPerOrb)
  // A payout rounded down to whole Chaos can still cover the next whole item.
  if (currency === 'chaos' && itemsPerOrb < 1 && floorOrderAmount((calculatedItems + 1) / itemsPerOrb) <= orbs) {
    calculatedItems++
  }
  const items = requestedOrbs === undefined ? Math.min(stock, calculatedItems) : calculatedItems
  if (!Number.isSafeInteger(items) || items < 1) return
  return { items, orbs, left: stock - items }
}

export function minimumStockForOrder (target: number, itemsPerPayoutOrb: boolean, currency?: PayoutCurrency) {
  if (!positive(target)) return
  if (currency === 'chaos' && orderForStock(1, target, itemsPerPayoutOrb, undefined, currency)) return 1

  const itemsPerOrb = itemsPerPayoutOrb ? target : 1 / target
  const firstPayout = Math.ceil(1 / itemsPerOrb)
  const minimum = Math.ceil(firstPayout * itemsPerOrb)
  if (!Number.isSafeInteger(minimum)) return

  // Use the same tolerance as the listing calculator near whole-number boundaries.
  if (orderForStock(minimum - 1, target, itemsPerPayoutOrb, undefined, currency)) return minimum - 1
  if (orderForStock(minimum, target, itemsPerPayoutOrb, undefined, currency)) return minimum
}

export function stepOrderPayout (
  stock: number, target: number, itemsPerPayoutOrb: boolean, currentOrbs: number, step: number, currency?: PayoutCurrency
) {
  const stepped = orderForStock(stock, target, itemsPerPayoutOrb, currentOrbs + step, currency)
  if (stepped || step >= 0) return stepped

  const itemsPerOrb = itemsPerPayoutOrb ? target : 1 / target
  const minimumOrbs = Math.ceil(1 / itemsPerOrb)
  const minimum = orderForStock(stock, target, itemsPerPayoutOrb, minimumOrbs - 1, currency) ??
    orderForStock(stock, target, itemsPerPayoutOrb, minimumOrbs, currency)
  if (minimum && minimum.orbs < currentOrbs) return minimum
}

function floorOrderAmount (value: number) {
  // Correct floating-point results just below an integer.
  return Math.floor(value + value * Number.EPSILON)
}

export function formatTradeVolume (value: number): string {
  if (value >= 1e9) return `${Math.floor(value / 1e9)}b`
  if (value >= 1e6) return `${Math.floor(value / 1e6)}m`
  if (value >= 1e3) return `${Math.floor(value / 1e3)}k`
  return String(value)
}

interface PairRate {
  value: number
  timestamp: number
  volume: number
  pairID: number
  lowConfidence: boolean
}

interface ItemRates {
  chaos?: PairRate
  divine?: PairRate
}

export function readWatchRates (payload: unknown): Map<string, ItemRates> {
  const items = (payload as { items?: unknown } | null)?.items
  if (!Array.isArray(items)) throw new Error('Invalid exchange response')

  const rates = new Map<string, ItemRates>()
  for (const item of items) {
    if (typeof item?.name !== 'string') continue
    rates.set(item.name, { chaos: readPair(item.chaos), divine: readPair(item.divine) })
  }
  return rates
}

function readPair (rate: Partial<PairRate> | undefined): PairRate | undefined {
  if (!rate || !positive(rate.value) || !positive(rate.timestamp) ||
      !positive(rate.pairID) || !positive(rate.volume)) return

  return {
    value: rate.value,
    timestamp: rate.timestamp,
    volume: rate.volume,
    pairID: rate.pairID,
    lowConfidence: rate.lowConfidence !== false
  }
}

function positive (value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value) && value > 0
}

type Comparison = {
  verdict: 'chaos' | 'divine' | 'tie'
  divineInChaos: number
  difference: number
  percent: number
  mixedHours: boolean
} | {
  verdict: 'unknown'
  reason: 'missing' | 'thin' | 'stale'
}

const HOUR_MS = 60 * 60 * 1000
const ITEM_MAX_AGE_MS = 6 * HOUR_MS
const CONVERSION_MAX_AGE_MS = 3 * HOUR_MS

function isRecent (rate: PairRate, now: number, maxAge: number) {
  // The exchange timestamp marks the beginning of a completed hour.
  const hourEnd = rate.timestamp * 1000 + HOUR_MS
  return hourEnd <= now && now - hourEnd <= maxAge
}

export function convertExchangeRate (
  rate: PairRate | undefined, divineOrb: PairRate | undefined, currency: 'chaos' | 'divine', now: number
) {
  if (!rate || !divineOrb || rate.pairID === divineOrb.pairID || rate.lowConfidence || divineOrb.lowConfidence ||
      !isRecent(rate, now, ITEM_MAX_AGE_MS) || !isRecent(divineOrb, now, CONVERSION_MAX_AGE_MS)) return

  return currency === 'chaos' ? rate.value / divineOrb.value : rate.value * divineOrb.value
}

export function estimateStackInDivines (
  stock: number | undefined, chaos: PairRate | undefined, divine: PairRate | undefined,
  divineOrb: PairRate | undefined, now: number
) {
  if (!stock) return

  const chaosInDivines = convertExchangeRate(chaos, divineOrb, 'chaos', now)
  const directDivines = divine && !divine.lowConfidence && isRecent(divine, now, ITEM_MAX_AGE_MS)
    ? divine.value : undefined
  const total = stock * Math.max(chaosInDivines ?? 0, directDivines ?? 0)
  if (Number.isFinite(total) && total > 0.1) return total
}

export function compareRates (
  chaos: PairRate | undefined, divine: PairRate | undefined,
  divineOrb: PairRate | undefined, now: number
): Comparison {
  if (!chaos || !divine || !divineOrb ||
      new Set([chaos.pairID, divine.pairID, divineOrb.pairID]).size !== 3) {
    return { verdict: 'unknown', reason: 'missing' }
  }

  const rates = [chaos, divine, divineOrb]
  if (rates.some(rate => rate.lowConfidence)) return { verdict: 'unknown', reason: 'thin' }
  if (!isRecent(chaos, now, ITEM_MAX_AGE_MS) || !isRecent(divine, now, ITEM_MAX_AGE_MS) ||
      !isRecent(divineOrb, now, CONVERSION_MAX_AGE_MS)) return { verdict: 'unknown', reason: 'stale' }

  const divineInChaos = divine.value * divineOrb.value
  const difference = Math.abs(divineInChaos - chaos.value)
  const percent = difference / Math.min(divineInChaos, chaos.value) * 100
  const verdict = percent <= 1 ? 'tie' : divineInChaos > chaos.value ? 'divine' : 'chaos'
  const mixedHours = rates.some(rate => rate.timestamp !== chaos.timestamp)
  return { verdict, divineInChaos, difference, percent, mixedHours }
}

export function searchExchangeItems (catalog: ExchangeItem[], query: string): ExchangeItem[] {
  const normalized = query.trim().toLowerCase()
  if (normalized.length < 2) return []

  const words = normalized.split(/\s+/)
  return catalog.flatMap((item) => {
    const name = item.name.toLowerCase()
    if (name === normalized) return [{ item, score: -2 }]
    if (name.startsWith(normalized)) return [{ item, score: -1 }]
    const itemWords = name.split(/\s+/)
    const distances = words.map(word => Math.min(...itemWords.map(candidate =>
      candidate.startsWith(word) ? 0 : distance(candidate, word)
    )))
    if (distances.some((value, i) => value > Math.min(2, Math.floor(words[i].length / 4)))) return []
    return [{ item, score: distances.reduce((sum, value) => sum + value, 0) }]
  }).sort((a, b) => a.score - b.score || a.item.name.localeCompare(b.item.name))
    .slice(0, 6).map(({ item }) => item)
}
