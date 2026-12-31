import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deflateRawSync, deflateSync, gzipSync, crc32 as nodeCrc } from 'node:zlib'
import { unpack, crc32 } from '../engine/unpack.js'
import { Reader } from '../engine/reader.js'
import { look, safeName } from '../engine/look.js'
import { fit, parseBytes, Peek } from '../engine/match.js'
import { guess } from '../engine/guess.js'
import { decode } from '../engine/words.js'
import { wrap, unwrap } from '../engine/sample.js'
import { template } from '../engine/template.js'
import { check } from '../engine/check.js'
import { loadAll } from '../lib/shelf.js'

const bytes = (...parts) => Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)))
const read = (data, how) => look({ read: how }, data)

test('unpacks what zlib packs, at every strength', () => {
  const samples = [new Uint8Array(0), bytes('a'), Uint8Array.from({ length: 70_000 }, (_, i) => (i * 7 + (i >> 5) * 13) & 63), Uint8Array.from({ length: 9_000 }, (_, i) => (Math.imul(i, 2654435761) >>> 13) & 255)]
  for (const data of samples) {
    for (const level of [0, 1, 9]) {
      assert.deepEqual(unpack('deflate', deflateRawSync(data, { level })), data)
      assert.deepEqual(unpack('zlib', deflateSync(data, { level })), data)
      assert.deepEqual(unpack('gzip', gzipSync(data, { level })), data)
    }
    if (nodeCrc) assert.equal(crc32(data), nodeCrc(data))
  }
})

test('a small file that unpacks to something enormous is stopped', () => {
  const bomb = gzipSync(new Uint8Array(30_000_000))
  assert.throws(() => unpack('gzip', bomb, { max: 1_000_000 }), /grows past/)
  assert.equal(new Peek(bomb).unpacked('gzip').u8(5), 0)
})

test('numbers, both ways round', () => {
  const seen = []
  const report = read(Uint8Array.from([1, 2, 1, 2, 255, 0xfe, 0xff, 0, 0, 128, 63, 1, 2, 3]), (f) => {
    seen.push(f.u16('a'), f.big().u16('b'), f.i8('c'), f.little().i16('d'), f.f32('e'), f.big().u24('f'))
  })
  assert.deepEqual(seen, [513, 258, -1, -2, 1, 66051])
  assert.equal(report.problem, null)
  assert.equal(report.explained, 1)
})

test('rows of numbers, also below zero and with a fraction', () => {
  const data = new Uint8Array(new Float64Array([1.5, -2]).buffer)
  assert.deepEqual(read(data, (f) => assert.deepEqual(f.numbers('Row', 2, 'f64'), [1.5, -2])).tree[0].value, '1.5, -2')
  read(Uint8Array.of(0xff, 0xfe, 1, 0), (f) => { assert.deepEqual(f.numbers('Row', 1, 'i16'), [-257]); assert.deepEqual(f.numbers('Row', 1, 2), [1]) })
})

test('big numbers stay exact when asked', () => {
  const data = new Uint8Array(16)
  new DataView(data.buffer).setBigInt64(0, -4172144997902289642n)
  read(data, (f) => {
    assert.equal(f.big().at(0, () => f.i64('seed', '', { exact: true })), -4172144997902289642n)
    assert.equal(typeof f.i64('seed'), 'number')
  })
})

test('dates', () => {
  const data = new Uint8Array(20)
  const view = new DataView(data.buffer)
  view.setUint32(0, 1_000_000_000, true)
  view.setBigUint64(4, 133_000_000_000_000_000n, true)
  view.setUint16(12, (10 << 11) | (30 << 5) | 5, true)
  view.setUint16(14, ((2024 - 1980) << 9) | (2 << 5) | 29, true)
  read(data, (f) => {
    assert.equal(f.date('unix', 'unix').toISOString(), '2001-09-09T01:46:40.000Z')
    assert.equal(f.date('windows', 'windows').getUTCFullYear(), 2022)
    assert.equal(f.date('dos', 'dos').toISOString(), '2024-02-29T10:30:10.000Z')
    assert.equal(f.date('nothing', 'unix'), null)
  })
})

test('words in several alphabets', () => {
  assert.equal(decode(Uint8Array.from([0x81, 0x6e]), 'dos'), 'ün')
  assert.equal(decode(Uint8Array.from([0xe9]), 'latin1'), 'é')
  assert.equal(decode(Uint8Array.from([0x41, 0, 0x3d, 0xd8, 0x00, 0xde]), 'utf16'), 'A😀')
  assert.equal(decode(Uint8Array.from([0, 0x41]), 'utf16', false), 'A')
  assert.equal(decode(Uint8Array.from([0x83, 0x4a]), 'shift_jis'), 'カ')
})

test('a file that ends too early is explained in plain words, and keeps what was read', () => {
  const report = read(bytes('AB', 9, 0, 0, 0), (f, show) => { show.fact('Start', f.text('Start', 2)); f.bytes('Picture', f.u32('Length')) })
  assert.match(report.problem, /“Picture” needs 9 bytes at 0x6, but nothing is left/)
  assert.equal(report.bug, null)
  assert.equal(report.shows[0].value, 'AB')
  assert.equal(report.explained, 1)
})

test('unknown bytes are not counted as explained', () => {
  const report = read(new Uint8Array(100), (f) => { f.bytes('a', 25); f.unknown(50); f.skip(5) })
  assert.equal(report.explained, 0.3)
  assert.deepEqual(report.layers[0].gaps, [[25, 75], [80, 100]])
})

test('loops and wild numbers in a file are stopped', () => {
  const circle = read(new Uint8Array(8), (f) => { for (;;) f.at(0, () => f.u8('round and round')) })
  assert.match(circle.problem, /so much in this file/)
  assert.match(read(new Uint8Array(8), (f) => { for (;;) f.group('empty', () => {}) }).problem, /so much in this file/)
  // Quiet reading is quick, so it may take ten times as many steps.
  assert.equal(read(new Uint8Array(1), (f) => f.quiet('dots', () => { for (let i = 0; i < 6e6; i++) f.at(0, () => f.u8('dot')) })).problem, null)
  assert.match(read(new Uint8Array(8), (f) => { new Uint8Array(-5); f.u8('x') }).problem, /makes no sense/)
  assert.match(read(new Uint8Array(8), (f) => f.at(99, () => f.u8('x'))).problem, /outside itself/)
  assert.match(read(new Uint8Array(8), (f, show) => show.picture('x', { width: 1e6, height: 1e6, pixels: new Uint8Array(4) })).problem, /can't be drawn/)
})

test('a mistake in a reader is not blamed on the file', () => {
  const report = read(new Uint8Array(8), (f) => { f.nothing.here() })
  assert.match(report.bug, /TypeError/)
  assert.match(report.problem, /mistake in the reader/)
})

test('swapped arguments are explained', () => {
  assert.match(read(new Uint8Array(8), (f) => f.skip('Empty', 4)).bug, /number first/)
  assert.match(read(new Uint8Array(8), (f) => f.group('Header', () => {}, 'a note')).bug, /note goes before/)
  assert.match(read(new Uint8Array(8), (f) => f.numbers('Row', 2, 'f16')).bug, /doesn't know “f16”/)
})

test('the most useful facts can go to the top', () => {
  const { shows } = read(new Uint8Array(1), (f, show) => { show.fact('b', 1); show.words('c', 'x'); show.fact('a', 1, { first: true }); show.fact('empty', '', { first: true }); show.fact('a2', 1, { first: true }) })
  assert.deepEqual(shows.map((s) => s.label || s.title), ['a', 'a2', 'b', 'c'])
})

test('names of files inside can’t climb out of the folder', () => {
  assert.equal(safeName('../../etc/passwd'), 'passwd')
  assert.equal(safeName('C:\\Windows\\evil.exe'), 'evil.exe')
  assert.equal(safeName('..'), 'unnamed')
  assert.equal(safeName('a\u202Egnp.exe'), 'a_gnp.exe')
})

test('recognising files', () => {
  assert.deepEqual(parseBytes('50 ?? 0a'), [0x50, null, 10])
  assert.throws(() => parseBytes('PK'), /pairs like/)
  const kind = { names: ['*.pak'], starts: ['50 41 43 4B', { at: 2, bytes: '99' }] }
  assert.ok(fit(kind, bytes('PACK')) > 0)
  assert.ok(fit(kind, bytes(0, 0, 0x99)) > 0)
  assert.equal(fit(kind, bytes('PA')), 0)
  assert.equal(fit({ ...kind, spot: () => false }, bytes('PACK'), 'a.pak'), 0)
  assert.ok(fit(kind, bytes('PACK'), 'A.PAK') > fit(kind, bytes('PACK'), 'a.txt'))
})

test('something can be said about unknown files', () => {
  assert.equal(guess(bytes('Hello there, this is text.\n')).text, 'Hello there, this is text.\n')
  assert.equal(guess(Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0, 1])).known.name, 'PDF document')
  const records = Uint8Array.from({ length: 4000 }, (_, i) => (i % 20 < 12 ? 65 + (i % 20) : (Math.imul(i, 48271) >>> 7) & 255))
  assert.equal(guess(records).every, 20)
  const hidden = new Uint8Array(500).fill(7)
  hidden.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 300)
  assert.deepEqual(guess(hidden).inside, [{ at: 300, label: 'PNG picture', ext: 'png' }])
  assert.equal(guess(new Uint8Array(0)).feel, 'The file is empty.')
})

test('samples survive the way into text and back', () => {
  const data = Uint8Array.from({ length: 3000 }, (_, i) => i & 15)
  assert.deepEqual(unwrap(wrap(data)), data)
  assert.match(wrap(data, gzipSync(data)), /^gz:/)
  assert.deepEqual(unwrap(wrap(data, gzipSync(data))), data)
  assert.deepEqual(unwrap('hex: 41 42 // two letters\n 43'), bytes('ABC'))
  assert.throws(() => unwrap('hello'), /has to start with/)
})

test('a fresh template already runs, and the check says what is left to write', async () => {
  const data = bytes('SCOR', 3, 0, 'Ada')
  const source = template({ name: 'Scores', by: 'someone', file: 'my.scores', bytes: data, data: wrap(data) })
  const { default: kind } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  const { fix, reports } = check('my-scores', kind, source, await loadAll())
  assert.equal(reports[0].report.bug, null)
  assert.ok(fix.some((x) => /only 44.4% of the bytes/.test(x)), fix.join('\n'))
  assert.ok(fix.every((x) => !/not recognised|taken for/.test(x)), fix.join('\n'))
})

test('the check finds what a reader must not do', async () => {
  const good = (await loadAll()).find((k) => k.id === 'gzip')
  const { id, ...kind } = good
  const say = (source, changes = {}) => check('gzip', { ...kind, ...changes }, source).fix.join('\n')
  assert.match(say('fetch("https://example.com")'), /can’t use fetch/)
  assert.match(say('const x = `${document.title}`'), /can’t use document/)
  assert.match(say('import x from "https://example.com/x.js"'), /can only import from/)
  assert.match(say('await import("x")'), /can’t load other code/)
  assert.match(say('a["constructor"]("x")'), /constructor/)
  assert.equal(say('// a document in a window\nconst a = /document/.test("window")'), '')
  assert.match(say('', { read: (f) => { const n = f.size - 40; f.bytes('x', 4); [][n < 0 ? 'x' : 'length'].toFixed() } }), /damaged copy|mistake/)
  assert.match(say('', { story: 'Short.' }), /very short/)
  assert.match(say('', { nmae: 1 }), /typing mistake/)
})

test('the example in the guide works', async () => {
  const guide = readFileSync(new URL('../docs/READERS.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
  const source = /## A whole reader\n\n```js\n([^]*?)\n```/.exec(guide)[1]
  const { default: kind } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  const { fix, reports } = check('space-potato', kind, source, await loadAll())
  assert.deepEqual(fix, ['“by” is your name on GitHub.'])
  assert.equal(reports[0].report.explained, 1)
})

test('the guide names everything a reader can use, and nothing else', () => {
  const guide = readFileSync(new URL('../docs/READERS.md', import.meta.url), 'utf8')
  const real = new Set([...Object.getOwnPropertyNames(Reader.prototype), 'pos', 'name', 'isLittle'])
  const inside = new Set(['constructor', 'take', 'mark', 'number', 'plain', 'isLittle', 'ended'])
  for (const [, name] of guide.matchAll(/`f\.([a-zA-Z0-9]+)/g)) assert.ok(real.has(name), `f.${name} is in the guide but doesn't exist`)
  for (const name of real) if (!inside.has(name)) assert.match(guide, new RegExp(`f\\.${name}\\b`), `f.${name} is missing in the guide`)
})
