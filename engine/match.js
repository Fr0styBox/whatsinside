import { unpack } from './unpack.js'

// Working out which kind of file this is, by its first bytes and by its name.

/** '50 41 ?? 4B' becomes [0x50, 0x41, null, 0x4B]. Words work too: 'PACK' in quotes inside the text is not needed. */
export function parseBytes(text) {
  const parts = String(text).trim().split(/\s+/)
  if (!parts.every((p) => /^([0-9a-fA-F]{2}|\?\?)$/.test(p))) throw new Error(`“${text}” should be pairs like 50 41 43 4B, with ?? for “anything”.`)
  return parts.map((p) => (p === '??' ? null : parseInt(p, 16)))
}

/** A kind can say how its files start as 'PACK bytes', as { at: 257, bytes: '75 73' }, or as a list of these. */
export const startsOf = (kind) => [kind.starts ?? []].flat().map((s) => (typeof s === 'string' ? { at: 0, bytes: parseBytes(s) } : { at: s.at, bytes: parseBytes(s.bytes) }))

const wild = (pattern) => new RegExp('^' + pattern.toLowerCase().split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$')
export const nameFits = (kind, name) => (kind.names || []).some((p) => wild(p).test(name.toLowerCase().split(/[\\/]/).at(-1)))

/**
 * How well a file fits a kind. 0 is “not this one”.
 * A kind can bring its own test, spot(f), for files whose start alone says too little.
 */
export function fit(kind, bytes, name = '') {
  const starts = startsOf(kind)
  let points = 0
  if (starts.length) {
    const best = Math.max(...starts.map(({ at, bytes: want }) => (want.every((b, i) => b === null || bytes[at + i] === b) && at + want.length <= bytes.length ? want.filter((b) => b !== null).length : 0)))
    if (!best) return 0
    points += best * 2
  }
  if (kind.spot) {
    let ok = false
    try { ok = !!kind.spot(new Peek(bytes)) } catch { ok = false }
    if (!ok) return 0
    points += 5
  }
  if (nameFits(kind, name)) points += 3
  return points
}

/** What spot() gets: a way to look at the bytes, with nothing to break. */
export class Peek {
  constructor(bytes) { this.data = bytes; this.size = bytes.length }
  has(words, at = 0) { for (let i = 0; i < words.length; i++) if (this.data[at + i] !== words.charCodeAt(i)) return false; return true }
  u8(at) { return this.data[at] ?? 0 }
  u16(at) { return this.u8(at) | (this.u8(at + 1) << 8) }
  u32(at) { return (this.u16(at) + this.u16(at + 2) * 65536) }
  u16big(at) { return this.u8(at) * 256 + this.u8(at + 1) }
  u32big(at) { return this.u16big(at) * 65536 + this.u16big(at + 2) }
  /** The first bytes of what is packed in here ('gzip', 'zlib' or 'deflate', starting at `from`), to look at in the same way. */
  unpacked(how = 'gzip', length = 256, from = 0) {
    try { return new Peek(unpack(how, this.data.subarray(from), { max: length, startOnly: true })) } catch { return new Peek(new Uint8Array(0)) }
  }
  /** Where these words are for the first time, or -1. Looks through the first megabyte. */
  find(words, from = 0) {
    const end = Math.min(this.size, 1 << 20) - words.length
    for (let i = from; i <= end; i++) if (this.has(words, i)) return i
    return -1
  }
}

/** All kinds that fit, best first. */
export const rank = (kinds, bytes, name) => kinds.map((kind) => ({ kind, points: fit(kind, bytes, name) })).filter((x) => x.points > 0).sort((a, b) => b.points - a.points)
