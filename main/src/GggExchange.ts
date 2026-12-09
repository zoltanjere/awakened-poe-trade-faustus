import { net } from 'electron'
import { readGggExchangeQuotes } from './ggg-exchange-rates.js'
import type { GggItemNames } from './ggg-exchange-rates.js'

const HOUR = 3600
const RETRY_INTERVAL = 300
const EXCHANGE_URL = 'https://web.poecdn.com/api/currency-exchange'
const ITEM_NAMES_URL = 'https://repoe-fork.github.io/base_items.min.json'

interface Snapshot {
  timestamp: number
  markets: unknown[]
}

let latest: Snapshot | undefined
let pendingSnapshot: Promise<Snapshot | undefined> | undefined
let retryAt = 0

let itemNames: Promise<GggItemNames> | undefined

export async function gggExchangeQuotes (league: string) {
  const [snapshot, names] = await Promise.all([exchangeSnapshot(), exchangeItemNames()])
  if (!snapshot) return
  const quotes = readGggExchangeQuotes(snapshot.markets, names, league)
  return { timestamp: snapshot.timestamp, quotes }
}

function exchangeSnapshot () {
  const now = Math.floor(Date.now() / 1000)
  const completedHour = Math.floor(now / HOUR) * HOUR - HOUR
  const fallback = latest?.timestamp === completedHour - HOUR ? latest : undefined
  if (latest?.timestamp === completedHour) return Promise.resolve(latest)
  if (pendingSnapshot) return pendingSnapshot
  if (now < retryAt) return Promise.resolve(fallback)

  retryAt = now + RETRY_INTERVAL
  pendingSnapshot = (async () => {
    latest = await fetchSnapshot(completedHour) ?? fallback ?? await fetchSnapshot(completedHour - HOUR)
    return latest
  })().finally(() => { pendingSnapshot = undefined })
  return pendingSnapshot
}

async function fetchSnapshot (timestamp: number): Promise<Snapshot | undefined> {
  const data = await fetchJson(`${EXCHANGE_URL}/${timestamp}`) as {
    next_change_id?: number
    markets?: unknown[]
  } | undefined
  if (data?.next_change_id !== undefined && data.next_change_id > timestamp &&
    Array.isArray(data.markets) && data.markets.length) {
    return { timestamp, markets: data.markets }
  }
}

function exchangeItemNames () {
  itemNames ??= fetchJson(ITEM_NAMES_URL).then(result => {
    if (result && typeof result === 'object' && !Array.isArray(result)) return result as GggItemNames
    itemNames = undefined
    return {}
  })
  return itemNames
}

async function fetchJson (url: string): Promise<unknown> {
  try {
    const response = await net.fetch(url, {
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(6000)
    })
    if (response.ok) return await response.json()
  } catch {
    // The footer can omit this reference when the public feed is unavailable.
  }
}
