import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readWealthyExileQuotes } from './faustus-references.ts'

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
