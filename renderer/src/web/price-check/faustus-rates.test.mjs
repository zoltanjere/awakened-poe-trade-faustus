import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareRates, convertExchangeRate, estimateStackInDivines, formatExchangeRate, formatOrbTotal, formatTradeVolume, listingRateInput, minimumStockForOrder, orderForStock, readWatchRates, searchExchangeItems, stackPayoutCurrency, stepOrderPayout } from './faustus-rates.ts'

const hour = 1796727600
const now = (hour + 4500) * 1000
const quote = (value, pairID = 10, extra = {}) => ({
  value, timestamp: hour, pairID, volume: 100, lowConfidence: false, ...extra
})

test('compares direct pairs on a common Chaos basis', () => {
  const result = compareRates(quote(290), quote(1.4, 11), quote(210, 12), now)
  assert.equal(result.verdict, 'divine')
  assert.equal(result.difference, 4)
})

test('shows bulk rates as reciprocals and compares Divine proceeds in Chaos', () => {
  const chaos = 1 / 17
  const divine = 1 / (13 * 240)
  const result = compareRates(quote(chaos), quote(divine, 11), quote(240, 12), now)
  assert.equal(formatExchangeRate(chaos, 'en-US'), '≈1/17')
  assert.equal(formatExchangeRate(divine, 'en-US'), '≈1/3,120')
  assert.equal(formatExchangeRate(result.divineInChaos, 'en-US'), '≈1/13')
})

test('rounds non-integral ratios sensibly and keeps regular orb amounts readable', () => {
  assert.equal(formatExchangeRate(1 / 15.4, 'en-US'), '≈1/15.4')
  assert.equal(formatExchangeRate(1 / 15.4, 'en-US', '~'), '~1/15.4')
  assert.equal(formatExchangeRate(0.477, 'en-US'), '0.5')
  assert.equal(formatExchangeRate(1.4043, 'en-US'), '1.4')
})

test('uses the better unrounded stack payout to choose a common currency', () => {
  const chaosSale = 1986.99 / 385 / 242.8
  const divineSale = 2194.22 / 385 / 242.8
  assert.equal(stackPayoutCurrency(385, chaosSale, divineSale), 'divine')
  assert.equal(stackPayoutCurrency(18, chaosSale, divineSale), 'chaos')
  assert.equal(stackPayoutCurrency(1, 0.99, 0.98), 'chaos')
  assert.equal(stackPayoutCurrency(1, 1, 0.5), 'divine')
  assert.equal(stackPayoutCurrency(1, undefined, undefined), 'chaos')
})

test('formats stack amounts and conversion results with at most one decimal', () => {
  assert.equal(formatOrbTotal(2194.22, 'en-US'), '2,194.2')
  assert.equal(formatOrbTotal(0.99, 'en-US'), '1')
  assert.equal(formatOrbTotal(9.04, 'en-US'), '9')
  assert.equal(formatOrbTotal(0.02, 'en-US', '~'), '~1/50')
})

test('estimates the checked stack from the better recent Faustus route', () => {
  const chaos = quote(1 / 13.4)
  const divine = quote(1 / 2819, 11)
  const divineInChaos = quote(244.1, 12)
  const estimate = estimateStackInDivines(38993, chaos, divine, divineInChaos, now)
  assert.equal(formatOrbTotal(estimate, 'en-US'), '13.8')
  assert.equal(estimateStackInDivines(38993, chaos, divine, undefined, now), estimate)
  const preferredChaos = quote(7)
  assert.equal(estimateStackInDivines(30, preferredChaos, divine, divineInChaos, now), 30 * (7 / 244.1))
  assert.equal(estimateStackInDivines(38993, chaos, { ...divine, lowConfidence: true }, divineInChaos, now), 38993 * ((1 / 13.4) / 244.1))
  assert.equal(estimateStackInDivines(38993, undefined, { ...divine, timestamp: hour - 7 * 3600 }, undefined, now), undefined)
})

test('shows a stack value only above the unrounded 0.1 Divine threshold', () => {
  assert.equal(estimateStackInDivines(1, undefined, quote(0.1), undefined, now), undefined)
  assert.equal(estimateStackInDivines(1, undefined, quote(0.11), undefined, now), 0.11)
  assert.equal(estimateStackInDivines(undefined, undefined, quote(5), undefined, now), undefined)
})

test('finds the minimum stock for a whole-number payout in either rate format', () => {
  for (const [target, itemsPerOrb, expected] of [
    [1516, true, 1516], [41.3, true, 42], [0.2, false, 5], [1.4, false, 2], [2, false, 1]
  ]) {
    const minimum = minimumStockForOrder(target, itemsPerOrb)
    assert.equal(minimum, expected)
    assert.equal(orderForStock(minimum - 1, target, itemsPerOrb), undefined)
    assert.ok(orderForStock(minimum, target, itemsPerOrb))
  }
  assert.equal(minimumStockForOrder(0, true), undefined)
  assert.equal(minimumStockForOrder(1e-100, false), undefined)
})

test('makes an order directly from the target number of items per payout orb', () => {
  assert.deepEqual(orderForStock(124, 40, true), { items: 120, orbs: 3, left: 4 })
  assert.deepEqual(orderForStock(198, 41.3, true), { items: 165, orbs: 4, left: 33 })
  assert.deepEqual(orderForStock(128324, 11.4, true), { items: 128318, orbs: 11256, left: 6 })
})

test('allows whole-item orders when a Chaos quote rounds down to a whole payout', () => {
  assert.deepEqual(orderForStock(1, 3.1, false, undefined, 'chaos'), { items: 1, orbs: 3, left: 0 })
  assert.equal(minimumStockForOrder(3.1, false, 'chaos'), 1)
  assert.deepEqual(orderForStock(2, 3.1, false, undefined, 'chaos'), { items: 2, orbs: 6, left: 0 })
  assert.deepEqual(orderForStock(2, 3.1, false, 6, 'chaos'), { items: 2, orbs: 6, left: 0 })
  assert.deepEqual(stepOrderPayout(2, 3.1, false, 6, -10, 'chaos'), { items: 1, orbs: 3, left: 1 })
  assert.equal(minimumStockForOrder(1.4, false, 'divine'), 2)
})

test('allows an explicit whole-orb payout above the stock-based suggestion', () => {
  assert.deepEqual(orderForStock(30501, 2929, true, 9), { items: 26361, orbs: 9, left: 4140 })
  assert.deepEqual(orderForStock(30501, 2929, true, 10), { items: 29290, orbs: 10, left: 1211 })
  assert.deepEqual(orderForStock(30501, 2929, true), { items: 29290, orbs: 10, left: 1211 })
  assert.deepEqual(orderForStock(30501, 2929, true, 11), { items: 32219, orbs: 11, left: -1718 })
  assert.deepEqual(orderForStock(30501, 2929, true, 12), { items: 35148, orbs: 12, left: -4647 })
  assert.equal(orderForStock(30501, 2929, true, 0), undefined)
  assert.equal(orderForStock(30501, 2929, true, 9.5), undefined)
  assert.deepEqual(orderForStock(5, 2, false, 8), { items: 4, orbs: 8, left: 1 })
  assert.deepEqual(orderForStock(5, 2, false, 12), { items: 6, orbs: 12, left: -1 })
  assert.equal(orderForStock(5, 2, false, 1), undefined)
})

test('steps payout in either direction and stops at the smallest valid whole-orb order', () => {
  assert.deepEqual(stepOrderPayout(124, 40, true, 3, 10), { items: 520, orbs: 13, left: -396 })
  assert.deepEqual(stepOrderPayout(124, 40, true, 13, 100), { items: 4520, orbs: 113, left: -4396 })
  assert.deepEqual(stepOrderPayout(124, 40, true, 113, -100), { items: 520, orbs: 13, left: -396 })
  assert.deepEqual(stepOrderPayout(124, 40, true, 3, -10), { items: 40, orbs: 1, left: 84 })
  assert.deepEqual(stepOrderPayout(5, 2, false, 10, -100), { items: 1, orbs: 2, left: 4 })
  assert.equal(stepOrderPayout(5, 2, false, 2, -10), undefined)
})

test('supports Chaos per item and does not lose whole orbs due to floating-point rounding', () => {
  assert.deepEqual(orderForStock(5, 1.8, false), { items: 5, orbs: 9, left: 0 })
  assert.deepEqual(orderForStock(2, 1.5, false), { items: 2, orbs: 3, left: 0 })
  assert.deepEqual(orderForStock(36, 11.999, true), { items: 35, orbs: 3, left: 1 })
})

test('prefills a target in the units shown in the market comparison', () => {
  assert.deepEqual(listingRateInput(1 / 41.3), { amount: 41.3, itemsPerOrb: true })
  assert.deepEqual(listingRateInput(1 / 38.8), { amount: 38.8, itemsPerOrb: true })
  assert.deepEqual(listingRateInput(1.845), { amount: 1.8, itemsPerOrb: false })
})

test('requires a valid target and enough stock for a whole payout', () => {
  assert.equal(orderForStock(39, 40, true), undefined)
  assert.equal(orderForStock(128324, 0, true), undefined)
  assert.equal(orderForStock(0, 11.4, true), undefined)
})

test('shows a Chaos quote converted to Divines even without a direct Divine quote', () => {
  assert.equal(convertExchangeRate(quote(306.9), quote(248.6, 12), 'chaos', now), 306.9 / 248.6)
  assert.equal(convertExchangeRate(quote(1.8), quote(248.6, 12), 'divine', now), 1.8 * 248.6)
  assert.equal(convertExchangeRate(quote(306.9), quote(248.6, 12, { lowConfidence: true }), 'chaos', now), undefined)
})

test('abbreviates traded volume without rounding up to the next unit', () => {
  assert.equal(formatTradeVolume(999), '999')
  assert.equal(formatTradeVolume(800000), '800k')
  assert.equal(formatTradeVolume(999999), '999k')
  assert.equal(formatTradeVolume(16802602), '16m')
  assert.equal(formatTradeVolume(2100000000), '2b')
})

test('reports Chaos and near ties', () => {
  assert.equal(compareRates(quote(320), quote(1.4, 11), quote(210, 12), now).verdict, 'chaos')
  assert.equal(compareRates(quote(292), quote(1.4, 11), quote(210, 12), now).verdict, 'tie')
})

test('requires a separate direct pair in each currency', () => {
  assert.equal(compareRates(quote(290), undefined, quote(210, 12), now).reason, 'missing')
  assert.equal(compareRates(quote(290), quote(1.4), quote(210, 12), now).reason, 'missing')
})

test('compares the Glyphic Fossil Faustus quotes from different recent hours', () => {
  const result = compareRates(
    quote(48.5040650406504, 12437, { volume: 123 }),
    quote(0.4772727272727273, 12445, { timestamp: hour - 7200, volume: 44 }),
    quote(241.98608100948803, 139),
    (hour + 6600) * 1000
  )
  assert.equal(result.verdict, 'divine')
  assert.equal(result.mixedHours, true)
  assert.equal(Number(result.difference.toFixed(1)), 67)
})

test('marks same-hour comparisons without the timing caveat', () => {
  assert.equal(compareRates(quote(290), quote(1.4, 11), quote(210, 12), now).mixedHours, false)
})

test('uses the end of the trade hour when measuring age', () => {
  const result = compareRates(
    quote(290), quote(1.4, 11, { timestamp: hour - 18000 }), quote(210, 12),
    (hour + 7199) * 1000
  )
  assert.equal(result.verdict, 'divine')
  assert.equal(compareRates(
    quote(290), quote(1.4, 11, { timestamp: hour - 18000 }), quote(210, 12),
    (hour + 7201) * 1000
  ).reason, 'stale')
})

test('withholds a verdict for an old conversion, future timestamp or low confidence', () => {
  assert.equal(compareRates(
    quote(290), quote(1.4, 11), quote(210, 12, { timestamp: hour - 10800 }), now
  ).reason, 'stale')
  assert.equal(compareRates(quote(290), quote(1.4, 11, { timestamp: hour + 7200 }), quote(210, 12), now).reason, 'stale')
  assert.equal(compareRates(quote(290), quote(1.4, 11, { lowConfidence: true }), quote(210, 12), now).reason, 'thin')
})

test('uses direct values only and drops placeholder records', () => {
  const rates = readWatchRates({ items: [
    { name: 'Devouring Fragment', divine: { value: 0, pairID: null, timestamp: 0 },
      chaos: { ...quote(290), divineValue: 1.4 } }
  ] })
  assert.equal(rates.get('Devouring Fragment').chaos.value, 290)
  assert.equal(rates.get('Devouring Fragment').divine, undefined)
  assert.throws(() => readWatchRates({ items: null }))
})

test('finds an exchangeable fragment with typos, partial words and reversed word order', () => {
  const catalog = [
    { name: 'Decaying Fragment', refName: 'Decaying Fragment' },
    { name: 'Devouring Fragment', refName: 'Devouring Fragment' },
    { name: 'Devouring Orb', refName: 'Devouring Orb' }
  ]
  assert.equal(searchExchangeItems(catalog, 'frgment devour')[0].name, 'Devouring Fragment')
  assert.equal(searchExchangeItems(catalog, 'fragment devouring')[0].name, 'Devouring Fragment')
  assert.deepEqual(searchExchangeItems(catalog, 'random unrelated'), [])
})
