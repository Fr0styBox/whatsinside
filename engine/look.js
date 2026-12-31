// Looks into one file with one kind of reader and gives back a report that can be
// sent from a worker to the page, or printed.
import { Reader, Trouble, LIMITS, when } from './reader.js'

/** Which bytes are explained, kept as a short list of stretches. */
class Cover {
  constructor(size) { this.size = size; this.parts = [] }
  add(from, to) {
    if (to <= from) return
    const last = this.parts.at(-1)
    if (last && from <= last[1] && from >= last[0]) { if (to > last[1]) last[1] = to } else this.parts.push([from, to])
    if (this.parts.length > 60_000) this.parts = this.merged()
  }
  merged() {
    const out = []
    for (const [from, to] of [...this.parts].sort((a, b) => a[0] - b[0])) {
      const last = out.at(-1)
      if (last && from <= last[1]) last[1] = Math.max(last[1], to)
      else out.push([from, to])
    }
    return out
  }
  get sum() { return this.merged().reduce((n, [from, to]) => n + to - from, 0) }
}

/** One number for each sort of byte, for painting the X-ray. 0 is "nobody knows yet". */
export const SORTS = ['unknown', 'words', 'number', 'inside', 'gap']

class Report {
  constructor(bytes, paint) {
    this.paint = paint
    this.tree = []
    this.nodes = 0
    this.steps = 0
    this.step = 1
    this.layers = []
    this.shows = []
    this.addLayer('The file', bytes)
  }
  addLayer(label, bytes) {
    const paint = this.paint && bytes.length <= 64 << 20 ? new Uint8Array(bytes.length) : undefined
    this.layers.push({ label, bytes, cover: new Cover(bytes.length), paint })
    return this.layers.length - 1
  }
  cover(layer, from, to, sort) {
    if (sort === 'unknown') return
    this.layers[layer].cover.add(from, to)
    this.layers[layer].paint?.fill(SORTS.indexOf(sort), from, to)
  }
}

const cell = (x) => (x instanceof Date ? when(x) : x === null || x === undefined ? '' : typeof x === 'number' || typeof x === 'boolean' ? x : String(x))

/** What a kind can put on the page. */
function shower(report) {
  const put = (what) => { report.shows.push(what) }
  let first = 0
  return {
    /** One line: fact('Points to', 'C:\\Games\\doom.exe'). With { first: true } it goes above everything that is there already. */
    fact(label, value, { first: top } = {}) {
      if (value === '' || value === null || value === undefined) return
      const what = { type: 'fact', label, value: cell(value) }
      if (top) report.shows.splice(first++, 0, what)
      else put(what)
    },
    /** A table: table('Files', ['Name', 'Size'], [['a.txt', 12]]) */
    table(title, columns, rows) {
      put({ type: 'table', title, columns, rows: rows.slice(0, LIMITS.rows).map((row) => row.map(cell)), total: rows.length })
    },
    /** Longer words: words('Message', 'Hello …') */
    words(title, text) { if (text) put({ type: 'words', title, text: String(text).slice(0, 200_000).replace(/\r\n?/g, '\n') }) },
    /** A picture: picture('Icon', { width, height, pixels }), with four bytes (red, green, blue, solid) for each dot. */
    picture(title, { width, height, pixels }) {
      if (!(width > 0 && height > 0) || width * height > LIMITS.pixels) throw new Trouble(`The picture is said to be ${width} × ${height}, which can't be drawn.`)
      if (pixels.length < width * height * 4) throw new Error(`picture() needs ${width * height * 4} bytes of pixels, but got ${pixels.length}.`)
      put({ type: 'picture', title, width, height, pixels: Uint8ClampedArray.from(pixels.subarray(0, width * height * 4)) })
    },
    /** A sound: sound('Sample 1', { rate, samples }), with samples from -1 to 1. */
    sound(title, { rate, samples }) {
      if (!(rate >= 100 && rate <= 384_000)) throw new Trouble(`The sound is said to have ${rate} steps a second, which can't be played.`)
      put({ type: 'sound', title, rate, samples: Float32Array.from(samples) })
    },
    /** Something that can be saved, or opened here in turn: file('photo.jpg', bytes) */
    file(name, bytes, about) { put({ type: 'file', name: safeName(name), bytes: bytes.slice(), about: about || '' }) },
  }
}

/** A file inside a file may carry a name like ../../evil. Only the last part is kept, without odd characters. */
export const safeName = (name) => {
  const last = String(name).split(/[\\/]/).at(-1).replace(/[\u0000-\u001f<>:"|?*\u202a-\u202e]/g, '_').replace(/^\.+$/, '').slice(0, 150)
  return last || 'unnamed'
}

export function look(kind, bytes, { name = '', size = bytes.length, paint = false } = {}) {
  const report = new Report(bytes, paint)
  let problem = null, bug = null
  const f = new Reader(bytes, report)
  f.name = name
  f.whole = size
  try {
    kind.read(f, shower(report))
  } catch (error) {
    if (error instanceof Trouble) problem = error.message
    else if (error instanceof RangeError) problem = /call stack/.test(error.message) ? 'Things in this file are inside each other so deeply that the reader gave up.' : 'A size in this file makes no sense, so the reader stopped there.'
    else {
      bug = `${error.name}: ${error.message}`
      problem = 'This reader got confused by the file. That is a mistake in the reader, not in the file.'
    }
  }
  if (size > bytes.length && !problem) problem = `Only the first ${Math.round(bytes.length / 1048576)} MB were read, because the file is very big.`
  let known = 0, all = 0
  const layers = report.layers.map(({ label, bytes: data, cover, paint: painted }, i) => {
    const sum = cover.sum
    known += sum
    all += data.length
    return { label, size: data.length, explained: data.length ? sum / data.length : 1, gaps: gaps(cover.merged(), data.length), bytes: i ? data : undefined, paint: painted }
  })
  return { name, size, problem, bug, shows: report.shows, tree: report.tree, layers, explained: all ? known / all : 1, cut: !!report.full }
}

function gaps(parts, size) {
  const out = []
  let at = 0
  for (const [from, to] of parts) {
    if (from > at) out.push([at, from])
    at = Math.max(at, to)
  }
  if (at < size) out.push([at, size])
  return out
}
