// What can be said about a file that has no reader yet: how it feels, the words in it,
// and other files hiding inside.
import { common, HIDDEN } from './common.js'
import { decode } from './words.js'

/** How mixed the bytes are, from 0 (all the same) to 8 (like dice). Packed and secret data is close to 8. */
export function mix(bytes) {
  const count = new Uint32Array(256)
  for (const b of bytes) count[b]++
  let sum = 0
  for (const n of count) if (n) sum -= (n / bytes.length) * Math.log2(n / bytes.length)
  return sum
}

const printable = (b) => b === 9 || (b >= 32 && b < 127)

/** Runs of readable letters, one or two bytes for each. */
export function findWords(bytes, { shortest = 5, most = 400 } = {}) {
  const found = []
  for (let i = 0; i < bytes.length && found.length < most;) {
    let end = i
    while (end < bytes.length && printable(bytes[end])) end++
    if (end - i >= shortest) { found.push({ at: i, words: decode(bytes.subarray(i, end), 'latin1') }); i = end; continue }
    end = i
    while (end + 1 < bytes.length && printable(bytes[end]) && bytes[end + 1] === 0) end += 2
    if ((end - i) / 2 >= shortest) { found.push({ at: i, words: decode(bytes.subarray(i, end), 'utf16') }); i = end; continue }
    i++
  }
  return found
}

export function isText(bytes) {
  const part = bytes.subarray(0, 8192)
  if (!part.length) return false
  if (part[0] === 0xff && part[1] === 0xfe) return 'utf16'
  let odd = 0
  for (const b of part) if (b === 0) return false; else if (b < 32 && b !== 9 && b !== 10 && b !== 13 && b !== 12 && b !== 27) odd++
  if (odd / part.length > 0.02) return false
  const text = decode(part.subarray(0, part.length - 3), 'utf8')
  return (text.match(/\uFFFD/g) || []).length / text.length > 0.01 ? 'latin1' : 'utf8'
}

/** Lists that repeat every so many bytes show up when a file is compared with itself, shifted. */
export function rhythm(bytes) {
  const part = bytes.subarray(0, 32768)
  if (part.length < 256) return null
  let best = null
  const same = (shift) => { let n = 0; for (let i = shift; i < part.length; i++) if (part[i] === part[i - shift]) n++; return n / (part.length - shift) }
  const scores = []
  for (let shift = 1; shift <= Math.min(512, part.length >> 2); shift++) scores.push(same(shift))
  const middle = [...scores].sort((a, b) => a - b)[scores.length >> 1]
  scores.forEach((score, i) => { if (i > 2 && score > middle * 1.6 && score > middle + 0.08 && (!best || score > best.score * 1.02)) best = { every: i + 1, score } })
  return best && best.every
}

export function guess(bytes, name = '', size = bytes.length) {
  const known = common(bytes)
  const text = isText(bytes)
  const mixed = bytes.length ? mix(bytes.subarray(0, 1 << 20)) : 0
  const inside = []
  for (const [label, ext, want] of HIDDEN) {
    const top = Math.min(bytes.length, 32 << 20) - want.length
    for (let i = bytes.indexOf(want[0], 1); i > 0 && i <= top && inside.length < 200; i = bytes.indexOf(want[0], i + 1)) {
      if (want.every((b, k) => bytes[i + k] === b)) inside.push({ at: i, label, ext })
    }
  }
  inside.sort((a, b) => a.at - b.at)
  const feel = !bytes.length ? 'The file is empty.'
    : text ? 'It is plain text, so any text editor opens it.'
      : bytes.length > 2048 && mixed > 7.9 ? 'The bytes look like dice rolls. The file is packed, a picture or sound, or it is locked with a password.'
        : mixed < 1 ? 'Nearly all bytes are the same, so there is very little in it.'
          : 'The bytes have a pattern, so somebody who knows this kind of file can read it.'
  return { name, size, known, text: text && decode(bytes.subarray(0, 100_000), text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), feel, mix: Math.round(mixed * 100) / 100, words: text ? [] : findWords(bytes.subarray(0, 8 << 20)), inside, every: text ? null : rhythm(bytes) }
}
