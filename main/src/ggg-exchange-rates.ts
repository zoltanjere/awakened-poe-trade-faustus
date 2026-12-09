const CHAOS = 'Metadata/Items/Currency/CurrencyRerollRare'
const DIVINE = 'Metadata/Items/Currency/CurrencyModValues'

export type GggItemNames = Record<string, { name?: string }>

export function readGggExchangeQuotes (markets: unknown[], items: GggItemNames, league: string) {
  const chaosRates = new Map<string, number>()
  const divineRates = new Map<string, number>()

  for (const row of markets) {
    if (!row || typeof row !== 'object') continue
    const { league: marketLeague, market_pair: pair, volume_traded: volume } = row as {
      league?: string
      market_pair?: unknown
      volume_traded?: Record<string, unknown>
    }
    if (marketLeague !== league || !Array.isArray(pair) || pair.length !== 2 ||
      !pair.every(id => typeof id === 'string') || pair[0] === pair[1] || !volume) continue

    for (const [currency, rates] of [[CHAOS, chaosRates], [DIVINE, divineRates]] as const) {
      const index = pair.indexOf(currency)
      if (index < 0) continue
      const item = pair[1 - index] as string
      const payout = volume[currency]
      const stock = volume[item]
      if (positiveVolume(payout) && positiveVolume(stock)) rates.set(item, payout / stock)
    }
  }

  if (!chaosRates.size && !divineRates.size) return []
  chaosRates.set(CHAOS, 1)
  const divineInChaos = chaosRates.get(DIVINE)
  const quotes = new Map<string, { name: string, chaos: number, viaDivine: boolean }>()
  const seen = new Set<string>()
  for (const id of new Set([...chaosRates.keys(), ...divineRates.keys()])) {
    const name = id === CHAOS ? 'Chaos Orb' : id === DIVINE ? 'Divine Orb' : items[id]?.name
    if (!name) continue
    const direct = chaosRates.get(id)
    const divine = divineRates.get(id)
    const chaos = direct ?? (divine && divineInChaos ? divine * divineInChaos : undefined)
    if (chaos === undefined) continue
    if (seen.has(name)) {
      quotes.delete(name)
      continue
    }
    seen.add(name)
    quotes.set(name, { name, chaos, viaDivine: direct === undefined })
  }
  return [...quotes.values()]
}

function positiveVolume (value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}
