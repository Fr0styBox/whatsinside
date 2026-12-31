// Every reader has to pass the same check that newcomers see.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadAll } from '../lib/shelf.js'
import { checkInWorker } from '../lib/check.js'

const all = await loadAll()

for (const { id } of all) {
  test(`reader: ${id}`, async () => {
    const { fix } = await checkInWorker(id)
    assert.equal(fix.join('\n'), '')
  })
}

test('names on the shelf are different', () => {
  const names = all.map((k) => k.name.toLowerCase())
  assert.equal(new Set(names).size, names.length)
})
