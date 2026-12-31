// The reader every kind of file uses. It hands out numbers, words and bytes, and
// remembers what each byte was for, so the page can colour and explain all of them.
import { unpack } from './unpack.js'
import { decode } from './words.js'

export const LIMITS = { nodes: 40_000, steps: 4_000_000, rows: 2_000, pixels: 24_000_000, value: 400, layers: 40 }

/** Something is wrong with the file. The message is shown to the person who opened it. */
export class Trouble extends Error {}

const hex = (n) => '0x' + n.toString(16).toUpperCase()
const isText = (x) => typeof x === 'string'

export class Reader {
  constructor(data, report, layer = 0) {
    this.data = data
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength)
    this.report = report
    this.layer = layer
    this.pos = 0
    this.isLittle = true
    this.list = report.tree
  }

  /** How long the file is, and how much of it has not been read yet. */
  get size() { return this.data.length }
  get left() { return this.data.length - this.pos }
  get ended() { return this.pos >= this.data.length }

  /** Which end of a number comes first. Little is what PCs use, big is what old Macs, Java and networks use. */
  little() { this.isLittle = true; return this }
  big() { this.isLittle = false; return this }

  /** Stop reading and tell the person why. What was read so far stays on the page. */
  stop(why) { throw new Trouble(why) }

  // ---- looking without reading -------------------------------------------------

  /** The next `length` bytes, or the ones from `from`, without marking them as explained. */
  peek(length, from = this.pos) { return this.data.subarray(from, from + length) }

  /** Do the next bytes match? Takes words ('RIFF') or an array of numbers ([0xFF, 0xD8]). */
  next(what, from = this.pos) {
    for (let i = 0; i < what.length; i++) {
      if (this.data[from + i] !== (isText(what) ? what.charCodeAt(i) : what[i])) return false
    }
    return true
  }

  // ---- the bookkeeping -----------------------------------------------------------

  take(length, label) {
    if ((this.report.steps += this.report.step) > LIMITS.steps) this.stop('There is so much in this file that the reader was stopped.')
    if (!Number.isSafeInteger(length) || length < 0) this.stop(`“${label}” has an impossible length (${length}).`)
    if (this.pos < 0 || this.pos + length > this.data.length) {
      const have = Math.max(0, this.data.length - this.pos)
      this.stop(`The file ends too early. “${label}” needs ${length.toLocaleString('en')} bytes at ${hex(this.pos)}, but ${have ? `only ${have.toLocaleString('en')} are left` : 'nothing is left'}.`)
    }
    const from = this.pos
    this.pos += length
    return from
  }

  mark(label, from, to, sort, value, note) {
    const node = { label, from, to, sort }
    if (value !== undefined) node.value = isText(value) && value.length > LIMITS.value ? value.slice(0, LIMITS.value) + '…' : value
    if (note) node.note = note
    if (this.layer) node.layer = this.layer
    this.report.cover(this.layer, from, to, sort)
    if (this.report.nodes < LIMITS.nodes) {
      this.report.nodes++
      this.list.push(node)
    } else if (this.list.length || this.list === this.report.tree) this.report.full = true
    return node
  }

  number(label, length, get, note, show) {
    const from = this.take(length, label)
    const n = get(from)
    this.mark(label, from, from + length, 'number', show ? show(n) : typeof n === 'bigint' ? (Number.isSafeInteger(Number(n)) ? Number(n) : String(n)) : n, note)
    return n
  }

  // ---- numbers ---------------------------------------------------------------------

  u8(label, note) { return this.number(label, 1, (at) => this.data[at], note) }
  i8(label, note) { return this.number(label, 1, (at) => this.view.getInt8(at), note) }
  u16(label, note) { return this.number(label, 2, (at) => this.view.getUint16(at, this.isLittle), note) }
  i16(label, note) { return this.number(label, 2, (at) => this.view.getInt16(at, this.isLittle), note) }
  u24(label, note) { return this.number(label, 3, (at) => this.plain(at, 3), note) }
  u32(label, note) { return this.number(label, 4, (at) => this.view.getUint32(at, this.isLittle), note) }
  i32(label, note) { return this.number(label, 4, (at) => this.view.getInt32(at, this.isLittle), note) }
  // Eight bytes can hold more than a normal number can count exactly. { exact: true } gives a BigInt back, for seeds and the like.
  u64(label, note, { exact } = {}) { const n = this.number(label, 8, (at) => this.view.getBigUint64(at, this.isLittle), note); return exact ? n : Number(n) }
  i64(label, note, { exact } = {}) { const n = this.number(label, 8, (at) => this.view.getBigInt64(at, this.isLittle), note); return exact ? n : Number(n) }
  f32(label, note) { return this.number(label, 4, (at) => this.view.getFloat32(at, this.isLittle), note, tidy) }
  f64(label, note) { return this.number(label, 8, (at) => this.view.getFloat64(at, this.isLittle), note, tidy) }

  plain(at, length) {
    let n = 0
    for (let i = 0; i < length; i++) n = n * 256 + this.data[this.isLittle ? at + length - 1 - i : at + i]
    return n
  }

  /** A number that stands for something: pick('Colour', 1, { 0: 'red', 1: 'blue' }). Gives the number back. */
  pick(label, length, names, note) {
    return this.number(label, length, (at) => this.plain(at, length), note, (n) => (names[n] === undefined ? `${n > 255 ? hex(n) : n} (no name for it here)` : `${n > 255 ? hex(n) : n} = ${names[n]}`))
  }

  /** A number whose bits are little switches: flags('Marks', 1, { 1: 'hidden', 2: 'locked' }). Gives the names that are on. */
  flags(label, length, names, note) {
    const from = this.take(length, label)
    const n = this.plain(from, length)
    const on = Object.keys(names).filter((bit) => Math.floor(n / Number(bit)) % 2 === 1).map((bit) => names[bit])
    this.mark(label, from, from + length, 'number', `${hex(n)}${on.length ? ' = ' + on.join(', ') : ' = none'}`, note)
    return on
  }

  /** A moment in time. `how` says how it is stored, see DATES below. Gives a Date, or null when it is empty. */
  date(label, how, note) {
    const kind = DATES[how]
    if (!kind) throw new Error(`date() doesn't know “${how}”. It knows ${Object.keys(DATES).join(', ')}.`)
    const from = this.take(kind.length, label)
    const ms = kind.read(this.view, from, this.isLittle)
    const date = ms === null || !Number.isFinite(ms) || Math.abs(ms) > 8.64e15 ? null : new Date(ms)
    this.mark(label, from, from + kind.length, 'number', date ? when(date) : 'not set', note)
    return date
  }

  // ---- words and bytes ----------------------------------------------------------------

  /** Words with a fixed length. Empty space at the end is dropped. `as` is 'utf8', 'latin1', 'utf16', 'dos' or 'shift_jis'. */
  text(label, length, note, { as = 'utf8' } = {}) {
    const from = this.take(length, label)
    const words = decode(this.data.subarray(from, from + length), as, this.isLittle).replace(/[\0\s]+$/, '').replace(/\0[^]*$/, '')
    this.mark(label, from, from + length, 'words', words, note)
    return words
  }

  /** Words that run until a zero. */
  textz(label, note, { as = 'utf8', max = 1 << 20 } = {}) {
    const wide = as === 'utf16' ? 2 : 1
    const top = Math.min(this.data.length, this.pos + max * wide)
    let end = this.pos
    while (end + wide <= top && (this.data[end] || (wide === 2 && this.data[end + 1]))) end += wide
    if (end + wide > this.data.length) this.stop(`The file ends too early. “${label}” at ${hex(this.pos)} never ends.`)
    const from = this.take(end - this.pos + wide, label)
    const words = decode(this.data.subarray(from, end), as, this.isLittle)
    this.mark(label, from, this.pos, 'words', words, note)
    return words
  }

  /** The signature: bytes that have to be there. Takes words or an array of numbers. */
  expect(label, what, note) {
    if (!this.next(what)) {
      const got = [...this.peek(what.length)].map((b) => b.toString(16).padStart(2, '0')).join(' ')
      this.stop(`“${label}” at ${hex(this.pos)} should be ${isText(what) ? `“${what}”` : what.map((b) => b.toString(16).padStart(2, '0')).join(' ')}, but it is ${got || 'missing'}.`)
    }
    const from = this.take(what.length, label)
    this.mark(label, from, this.pos, isText(what) ? 'words' : 'number', isText(what) ? what : what.map((b) => b.toString(16).padStart(2, '0')).join(' '), note)
  }

  /** Bytes that belong together, such as a picture or packed data. Gives them back. */
  bytes(label, length, note) {
    const from = this.take(length, label)
    this.mark(label, from, this.pos, 'inside', `${length.toLocaleString('en')} bytes`, note)
    return this.data.subarray(from, this.pos)
  }

  /** Bytes that are there on purpose but mean nothing, such as padding. */
  skip(length, why = 'Empty space') {
    if (!length) return
    if (typeof length !== 'number') throw new Error(`skip() wants the number first: f.skip(4, 'Empty')`)
    const from = this.take(length, why)
    this.mark(why, from, this.pos, 'gap', `${length.toLocaleString('en')} bytes`)
  }

  /** Bytes that nobody has worked out yet. They stay black, as an invitation. */
  unknown(length, note) {
    if (!length) return this.peek(0)
    const from = this.take(length, 'Not worked out yet')
    this.mark('Not worked out yet', from, this.pos, 'unknown', `${length.toLocaleString('en')} bytes`, note)
    return this.data.subarray(from, this.pos)
  }

  // ---- shape -----------------------------------------------------------------------------

  /** Put what `read` reads under one heading. group('Header', () => { … }) or group('Header', 'a note', () => { … }) */
  group(label, note, read) {
    [note, read] = noteFirst('group', note, read)
    if ((this.report.steps += this.report.step) > LIMITS.steps) this.stop('There is so much in this file that the reader was stopped.')
    const node = { label, from: this.pos, to: this.pos, sort: 'group', kids: [] }
    if (note) node.note = note
    if (this.layer) node.layer = this.layer
    const outside = this.list
    if (this.report.nodes < LIMITS.nodes) {
      this.report.nodes++
      outside.push(node)
    }
    this.list = node.kids
    try {
      return read(node)
    } finally {
      this.list = outside
      node.to = Math.max(node.from, this.pos)
      if (node.to === node.from && node.kids.length) {
        const own = node.kids.filter((kid) => (kid.layer || 0) === this.layer)
        if (own.length) {
          node.from = Math.min(...own.slice(0, 500).map((kid) => kid.from))
          node.to = Math.max(...own.slice(0, 500).map((kid) => kid.to))
        }
      }
    }
  }

  /** For long, dull lists: whatever `read` reads is kept as one line, not thousands. If it gives back words or a number, they show on that line. */
  quiet(label, note, read) {
    [note, read] = noteFirst('quiet', note, read)
    const from = this.pos
    const { list, report } = this
    const { nodes, step } = report
    this.list = []
    report.nodes = LIMITS.nodes
    report.step = 0.1 // reading without writing it down is quick, so more of it is allowed
    let value
    try {
      value = read()
    } finally {
      this.list = list
      report.nodes = nodes
      report.step = step
      this.mark(label, from, this.pos, 'inside', isText(value) || typeof value === 'number' ? value : undefined, note)
    }
    return value
  }

  /** The same thing several times. Gives back a list of what `read` returned. */
  repeat(label, count, read) {
    if (!Number.isSafeInteger(count) || count < 0) this.stop(`The file says it holds ${count} of “${label}”, which can't be.`)
    const all = []
    for (let i = 0; i < count; i++) all.push(this.group(`${label} ${i + 1}`, (node) => read(i, node)))
    return all
  }

  /** A plain row of numbers, shown as one line. numbers('Lengths', 12, 2) reads 12 numbers of 2 bytes, numbers('Place', 2, 'f64') two with a fraction. */
  numbers(label, count, length = 4, note) {
    const [wide, how] = ROWS[length] || [length]
    if (typeof wide !== 'number') throw new Error(`numbers() doesn't know “${length}”. It takes a number of bytes, or ${Object.keys(ROWS).join(', ')}.`)
    const from = this.take(count * wide, label)
    const all = Array.from({ length: count }, (_, i) => (how ? this.view[how](from + i * wide, this.isLittle) : this.plain(from + i * wide, wide)))
    this.mark(label, from, this.pos, 'number', all.slice(0, 24).map((n) => (how ? tidy(n) : n)).join(', ') + (count > 24 ? ', …' : ''), note)
    return all
  }

  /** Go somewhere else in the file, read there, and come back. */
  at(where, read) {
    if (!Number.isSafeInteger(where) || where < 0 || where > this.data.length) this.stop(`The file points to a place outside itself (${where}).`)
    const back = this.pos
    this.pos = where
    try { return read() } finally { this.pos = back }
  }

  /** Unpack bytes: 'deflate', 'zlib' or 'gzip'. Gives the unpacked bytes. */
  unpack(how, bytes, options) {
    try { return unpack(how, bytes, options) } catch (error) { this.stop(`Something packed inside could not be unpacked: ${error.message}`) }
  }

  /** Read bytes that were unpacked. They get a map of their own, next to the one of the file. */
  open(label, bytes, read) {
    if (this.report.layers.length > LIMITS.layers) this.stop('Too many packed parts inside each other.')
    const layer = this.report.addLayer(label, bytes)
    const inner = new Reader(bytes, this.report, layer)
    inner.isLittle = this.isLittle
    const node = { label, from: 0, to: bytes.length, sort: 'group', kids: [], layer }
    this.list.push(node)
    inner.list = node.kids
    return read(inner)
  }
}

/** Numbers for numbers() that can be below zero or have a fraction. */
const ROWS = { i8: [1, 'getInt8'], i16: [2, 'getInt16'], i32: [4, 'getInt32'], f32: [4, 'getFloat32'], f64: [8, 'getFloat64'] }

const noteFirst = (what, note, read) => {
  if (typeof note !== 'function') return [note, read]
  if (read !== undefined) throw new Error(`In ${what}() the note goes before the function: f.${what}('Name', 'a note', () => { … })`)
  return [undefined, note]
}

const tidy = (n) => (Number.isFinite(n) ? Number(n.toPrecision(7)) : String(n))

/** A date the way people read it. The time zone is the one the file means, mostly UTC. */
export const when = (date) => {
  const [day, time] = date.toISOString().split('T')
  return `${day} ${time.slice(0, 8)}`
}

const big = (view, at, little) => view.getBigUint64(at, little)
export const DATES = {
  unix: { length: 4, about: 'seconds since 1970', read: (v, at, le) => v.getUint32(at, le) * 1000 || null },
  unix64: { length: 8, about: 'seconds since 1970, long', read: (v, at, le) => Number(big(v, at, le)) * 1000 || null },
  unixms: { length: 8, about: 'thousandths of a second since 1970', read: (v, at, le) => Number(big(v, at, le)) || null },
  windows: { length: 8, about: 'ten-millionths of a second since 1601', read: (v, at, le) => { const n = big(v, at, le); return n ? Number(n / 10000n) - 11644473600000 : null } },
  dos: {
    length: 4, about: 'time and date squeezed into two pairs of bytes', read: (v, at, le) => {
      const time = v.getUint16(at, le), day = v.getUint16(at + 2, le)
      return day ? Date.UTC(1980 + (day >> 9), ((day >> 5) & 15) - 1, day & 31, time >> 11, (time >> 5) & 63, (time & 31) * 2) : null
    },
  },
  mac: { length: 4, about: 'seconds since 1904', read: (v, at, le) => { const n = v.getUint32(at, le); return n ? (n - 2082844800) * 1000 : null } },
  apple: { length: 8, about: 'seconds since 2001, with a fraction', read: (v, at, le) => v.getFloat64(at, le) * 1000 + 978307200000 },
  ole: { length: 8, about: 'days since 1899, with a fraction', read: (v, at, le) => { const n = v.getFloat64(at, le); return n ? (n - 25569) * 86400000 : null } },
}
