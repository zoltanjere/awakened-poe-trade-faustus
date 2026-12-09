import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readExilesBaseQuotes, readWealthyExileQuotes } from './faustus-references.ts'

const name = 'Hollow Fossil'
const league = 'Covens'

function wealthyPage (selectedLeague, rows) {
  const tree = ['$', '$L1', null, { value: selectedLeague, children: ['$', '$L2', null, {
    value: [{ name: 'Divine Orb', league, value: 250 }],
    children: ['$', '$L3', null, { value: rows }]
  }] }]
  const data = `a:${JSON.stringify(tree)}\n`
  return [data.slice(0, 29), data.slice(29)]
    .map(chunk => `<script>self.__next_f.push(${JSON.stringify([1, chunk])})</script>`)
    .join('')
}

test('reads the exact Wealthy Exile item and selected league, preserving the Chaos value', () => {
  const rows = [
    { name: 'Another Hollow Fossil', value: 9, category: 'Fossils' },
    { name, value: 293.5, standardValue: 111, category: 'Fossils' }
  ]
  const html = wealthyPage(league, rows)
  assert.equal(readWealthyExileQuotes(html, league).get(name), 293.5)
  assert.equal(readWealthyExileQuotes(html, 'Standard').size, 0)
  assert.equal(readWealthyExileQuotes(html, league).get('Missing Fossil'), undefined)
  assert.equal(readWealthyExileQuotes(wealthyPage(league, [{ name, value: 0, category: 'Fossils' }]), league).size, 0)
})

test('reads Exiles Base Chaos quotes and skips historical values or a different league', () => {
  const props = {
    game: 'poe1',
    league: { name: league },
    base: { slug: 'chaos-orb' },
    rows: [
      { item: { name, slug: 'hollow-fossil' }, price: 302.5 },
      { item: { name: 'Stale Fossil', slug: 'stale-fossil' }, price: null, lastPrice: 21 }
    ]
  }
  const html = `<script data-page="app" type="application/json">${JSON.stringify({ props })}</script>`
  assert.deepEqual([...readExilesBaseQuotes(html, league)], [[name, { chaos: 302.5, slug: 'hollow-fossil' }]])
  assert.equal(readExilesBaseQuotes(html, 'Standard').size, 0)
  assert.equal(readExilesBaseQuotes('<html></html>', league).size, 0)
})
