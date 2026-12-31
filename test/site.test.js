import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, existsSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { build } from '../scripts/build-site.js'
import { findings, outline, unknownFile } from '../site/view.js'

const dist = mkdtempSync(path.join(tmpdir(), 'whatsinside-site-'))
after(() => rmSync(dist, { recursive: true, force: true }))
await build(dist)
const files = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(folder, e.name)) : [path.join(folder, e.name)]))
const pages = files(dist).filter((f) => f.endsWith('.html'))

test('every link inside the site leads somewhere', () => {
  for (const page of pages) {
    const html = readFileSync(page, 'utf8')
    for (const [, to] of html.matchAll(/(?:href|src)="([^"#]*)/g)) {
      if (!to || /^(https?:|data:)/.test(to)) continue
      let target = to.startsWith('/whatsinside/') ? path.join(dist, to.slice(13)) : path.join(path.dirname(page), to)
      if (existsSync(target) && statSync(target).isDirectory()) target = path.join(target, 'index.html')
      assert.ok(existsSync(target), `${path.relative(dist, page)} links to ${to}`)
    }
  }
})

test('no page may go online, run foreign code or hold code of its own', () => {
  for (const page of pages) {
    const html = readFileSync(page, 'utf8')
    assert.match(html, /connect-src 'none'/)
    assert.ok(!/<script(?![^>]*(?:src=|ld\+json))/.test(html), page)
    assert.ok(!/ on[a-z]+="/.test(html), page)
  }
})

test('every page has its own title and description, and the sitemap knows it', () => {
  const real = pages.filter((p) => !p.endsWith('404.html'))
  const titles = real.map((p) => /<title>([^<]*)/.exec(readFileSync(p, 'utf8'))[1])
  assert.equal(new Set(titles).size, titles.length)
  const map = readFileSync(path.join(dist, 'sitemap.xml'), 'utf8')
  assert.equal((map.match(/<loc>/g) || []).length, real.length)
})

test('words from a file can’t become a part of the page', () => {
  const evil = '<img src=x onerror=alert(1)>"\'&'
  const html = findings([
    { type: 'fact', label: evil, value: evil }, { type: 'table', title: evil, columns: [evil], rows: [[evil]], total: 1 }, { type: 'words', title: evil, text: evil },
    { type: 'picture', title: evil, width: 1, height: 1 }, { type: 'sound', title: evil }, { type: 'file', name: evil, about: evil, bytes: new Uint8Array(1) },
  ]) + outline([{ label: evil, value: evil, note: evil, sort: 'words', from: 0, to: 1 }]) + unknownFile({ name: evil, size: 9, known: null, text: '', feel: '', words: [{ at: 0, words: evil }], inside: [], every: null })
  assert.ok(!html.includes('<img src=x'))
  assert.ok(!html.includes('alert(1)>"'))
})
