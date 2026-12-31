import { test } from 'node:test'
import assert from 'node:assert/strict'
import { wanted } from '../lib/wanted.js'
import { loadAll } from '../lib/shelf.js'
import { check } from '../engine/check.js'
import { markdown } from '../scripts/markdown.js'

const waiting = await wanted(), kinds = await loadAll()

for (const { id, start, about } of waiting) {
  test(`wanted/${id}.md is a good start`, async () => {
    const { default: kind } = await import(`data:text/javascript,${encodeURIComponent(start.replace(/'\.\.\/helpers\//g, `'${new URL('../helpers/', import.meta.url)}`))}`)
    const { fix, reports: [first] } = check(id, kind, start, kinds)
    assert.ok(first, 'it needs a sample')
    assert.equal(first.report.bug, null)
    assert.equal(first.report.problem, null)
    // Everything that is left to do is work for the person who takes it. Nothing else may be wrong.
    const left = /^(“story” still|“tip” still|“by” is|Sample “.*” should show|Sample “.*”: nothing is shown|Sample “.*”: only )/
    assert.deepEqual(fix.filter((x) => !left.test(x)), [])
    assert.ok(fix.length > 3)
    assert.match(about, /^## How the file is built$/m)
  })
}

test('the descriptions become safe HTML', () => {
  assert.equal(markdown('a <b> `<i>` **c** [d](https://example.com/)'), '<p>a &#60;b&#62; <code>&#60;i&#62;</code> <b>c</b> <a href="https://example.com/" target="_blank" rel="noopener">d</a></p>')
  assert.equal(markdown('[x](javascript:alert(1))'), '<p>[x](javascript:alert(1))</p>')
  assert.equal(markdown('| a | b |\n|---|---|\n| 1 | `2` |'), '<div class="wide"><table><thead><tr><th>a</th><th>b</th></tr></thead><tbody><tr><td>1</td><td><code>2</code></td></tr></tbody></table></div>')
})
