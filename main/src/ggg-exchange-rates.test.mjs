import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readGggExchangeQuotes } from './ggg-exchange-rates.ts'

const chaos = 'Metadata/Items/Currency/CurrencyRerollRare'
const divine = 'Metadata/Items/Currency/CurrencyModValues'
const items = {
  fossil: { name: 'Hollow Fossil' },
  lifeforce: { name: 'Vivid Crystallised Lifeforce' }
}

function market (pair, volumes, league = 'Covens') {
  return { league, market_pair: pair, volume_traded: Object.fromEntries(pair.map((id, i) => [id, volumes[i]])) }
}

test('reads direct Chaos prices from completed trade volumes and converts Divine-only pairs', () => {
  const markets = [
    market([divine, chaos], [1000, 241300]),
    market(['fossil', chaos], [10, 3005]),
    market([divine, 'fossil'], [30, 10]),
    market(['lifeforce', divine], [9652, 4]),
    market(['lifeforce', chaos], [100, 0]),
    market(['lifeforce', chaos], [100, 300], 'Standard')
  ]
  const quotes = new Map(readGggExchangeQuotes(markets, items, 'Covens').map(quote => [quote.name, quote]))
  assert.deepEqual(quotes.get('Divine Orb'), { name: 'Divine Orb', chaos: 241.3, viaDivine: false })
  assert.deepEqual(quotes.get('Hollow Fossil'), { name: 'Hollow Fossil', chaos: 300.5, viaDivine: false })
  assert.ok(Math.abs(quotes.get('Vivid Crystallised Lifeforce').chaos - 0.1) < 1e-12)
  assert.equal(quotes.get('Vivid Crystallised Lifeforce').viaDivine, true)
  assert.equal(readGggExchangeQuotes(markets, items, 'Other').length, 0)
})

test('omits ambiguous names, unknown IDs and missing conversions', () => {
  const markets = [
    null, { league: 'Covens' },
    market([chaos, 'fossil'], [500, 10]),
    market([chaos, 'variant'], [200, 10]),
    market([divine, 'lifeforce'], [1, 2000]),
    market([chaos, 'unknown'], [3, 5])
  ]
  const names = { ...items, variant: { name: 'Hollow Fossil' } }
  assert.deepEqual(readGggExchangeQuotes(markets, names, 'Covens'), [
    { name: 'Chaos Orb', chaos: 1, viaDivine: false }
  ])
})
