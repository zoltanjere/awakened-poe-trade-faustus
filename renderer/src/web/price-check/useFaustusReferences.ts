import { shallowReactive } from 'vue'
import { Host } from '@/web/background/IPC'
import { EXCHANGE_CHECK_INTERVAL } from './useFaustus'
import { readWealthyExileQuotes } from './faustus-references'

interface GggQuote {
  name: string
  chaos: number
  viaDivine: boolean
}

interface GggSnapshot {
  timestamp: number
  quotes: Map<string, GggQuote>
}

interface CachedQuote<T> {
  checkedAt: number
  pending: boolean
  value?: T
}

const wealthyExile = shallowReactive(new Map<string, CachedQuote<ReturnType<typeof readWealthyExileQuotes>>>())
const gggExchange = shallowReactive(new Map<string, CachedQuote<GggSnapshot>>())
const categoryKey = (league: string, category: string) => JSON.stringify([league, category])

export function wealthyExilePrice (league: string, category: string, name: string) {
  return wealthyExile.get(categoryKey(league, category))?.value?.get(name)
}

export function gggExchangePrice (league: string, name: string) {
  const snapshot = gggExchange.get(league)?.value
  const quote = snapshot?.quotes.get(name)
  if (snapshot && quote) return { ...quote, timestamp: snapshot.timestamp }
}

export function refreshFaustusReferences (league: string, category: string | undefined, manual: boolean) {
  if (category) {
    void refresh(wealthyExile, categoryKey(league, category), manual, { source: 'wealthy', league, category },
      html => readWealthyExileQuotes(html, league))
  }
  void refresh(gggExchange, league, manual, { source: 'ggg', league }, body => {
    const snapshot = JSON.parse(body) as { timestamp: number, quotes: GggQuote[] }
    return { timestamp: snapshot.timestamp, quotes: new Map(snapshot.quotes.map(quote => [quote.name, quote])) }
  })
}

async function refresh<T> (
  cache: Map<string, CachedQuote<T>>, key: string, manual: boolean,
  params: Record<string, string>, parse: (body: string) => T
) {
  const previous = cache.get(key)
  const checkedAt = Date.now()
  if (previous?.pending || (!manual && previous && checkedAt - previous.checkedAt < EXCHANGE_CHECK_INTERVAL)) return

  cache.set(key, { checkedAt, pending: true, value: previous?.value })
  try {
    const query = new URLSearchParams(params)
    const response = await Host.proxy(`faustus-reference?${query}`, { signal: AbortSignal.timeout(15000) })
    if (!response.ok) throw new Error('Reference source unavailable')
    cache.set(key, { checkedAt, pending: false, value: parse(await response.text()) })
  } catch {
    cache.set(key, { checkedAt, pending: false })
  }
}
