// Unpacking, written out here so that it works the same everywhere and stops at a limit.
// A small packed file can unpack to something enormous, so nothing grows past `max`.
const ENOUGH = new Error('enough')
export const MAX = 64 * 1024 * 1024

const LENGTH = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258]
const LENGTH_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0]
const DISTANCE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577]
const DISTANCE_BITS = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13]
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]

function table(lengths) {
  const count = new Uint16Array(16), symbol = new Uint16Array(lengths.length), start = new Uint16Array(16)
  for (const n of lengths) count[n]++
  count[0] = 0
  let room = 1
  for (let i = 1; i < 16; i++) {
    room = room * 2 - count[i]
    if (room < 0) throw new Error('its code table is broken')
    start[i] = i === 1 ? 0 : start[i - 1] + count[i - 1]
  }
  lengths.forEach((n, i) => { if (n) symbol[start[n]++] = i })
  return { count, symbol }
}

const FIXED = [
  table([...Array(144).fill(8), ...Array(112).fill(9), ...Array(24).fill(7), ...Array(8).fill(8)]),
  table(Array(30).fill(5)),
]

/** Raw deflate, the packing used by zip, gzip and png. Gives { data, used }. */
export function inflate(input, { max = MAX, from = 0, startOnly = false } = {}) {
  const top = startOnly ? max + 65_536 : max
  let out = new Uint8Array(Math.min(top, Math.max(1024, input.length * 4)))
  let size = 0, at = from, held = 0, bits = 0

  const need = (n) => {
    if (startOnly && size >= max) throw ENOUGH
    if (size + n > top) throw new Error(`it grows past ${Math.round(max / 1048576)} MB, so it was stopped`)
    if (size + n > out.length) {
      const bigger = new Uint8Array(Math.min(top, Math.max(out.length * 2, size + n)))
      bigger.set(out.subarray(0, size))
      out = bigger
    }
  }
  const take = (n) => {
    while (bits < n) {
      if (at >= input.length) throw new Error('it ends too early')
      held |= input[at++] << bits
      bits += 8
    }
    const value = held & ((1 << n) - 1)
    held >>>= n
    bits -= n
    return value
  }
  const symbolOf = ({ count, symbol }) => {
    let code = 0, first = 0, index = 0
    for (let i = 1; i < 16; i++) {
      code |= take(1)
      if (code - count[i] < first) return symbol[index + (code - first)]
      index += count[i]
      first = (first + count[i]) << 1
      code <<= 1
    }
    throw new Error('it holds a code that means nothing')
  }

  const run = () => {
    for (let last = 0; !last;) {
      last = take(1)
      const how = take(2)
      if (how === 0) {
        held = bits = 0
        const length = input[at] | (input[at + 1] << 8), check = input[at + 2] | (input[at + 3] << 8)
        if (length !== (~check & 0xffff) || at + 4 + length > input.length) throw new Error('a stored part is broken')
        at += 4
        need(length)
        out.set(input.subarray(at, at + length), size)
        at += length
        size += length
        continue
      }
      if (how === 3) throw new Error('it uses a way of packing that does not exist')
      let words, distances
      if (how === 1) [words, distances] = FIXED
      else {
        const nWords = take(5) + 257, nDistances = take(5) + 1, nCodes = take(4) + 4
        const codes = Array(19).fill(0)
        for (let i = 0; i < nCodes; i++) codes[ORDER[i]] = take(3)
        const codeTable = table(codes), lengths = []
        while (lengths.length < nWords + nDistances) {
          const s = symbolOf(codeTable)
          if (s < 16) lengths.push(s)
          else {
            if (s === 16 && !lengths.length) throw new Error('its code table is broken')
            const value = s === 16 ? lengths.at(-1) : 0
            for (let n = s === 16 ? 3 + take(2) : s === 17 ? 3 + take(3) : 11 + take(7); n > 0; n--) lengths.push(value)
          }
        }
        if (lengths.length > nWords + nDistances) throw new Error('its code table is broken')
        words = table(lengths.slice(0, nWords))
        distances = table(lengths.slice(nWords))
      }
      for (;;) {
        const s = symbolOf(words)
        if (s === 256) break
        if (s < 256) { need(1); out[size++] = s; continue }
        if (s > 285) throw new Error('it holds a length that means nothing')
        const length = LENGTH[s - 257] + take(LENGTH_BITS[s - 257])
        const d = symbolOf(distances)
        if (d > 29) throw new Error('it holds a distance that means nothing')
        const back = DISTANCE[d] + take(DISTANCE_BITS[d])
        if (back > size) throw new Error('it points to before its own start')
        need(length)
        for (let i = 0; i < length; i++, size++) out[size] = out[size - back]
      }
    }
  }
  try { run() } catch (error) { if (error !== ENOUGH) throw error }
  return { data: out.slice(0, size), used: at - from }
}

function gzipHead(b) {
  if (b[0] !== 0x1f || b[1] !== 0x8b || b[2] !== 8) throw new Error('it is not gzip')
  let at = 10
  if (b[3] & 4) at += 2 + (b[at] | (b[at + 1] << 8))
  for (const bit of [8, 16]) if (b[3] & bit) { while (at < b.length && b[at]) at++; at++ }
  if (b[3] & 2) at += 2
  return at
}

export function unpack(how, bytes, options = {}) {
  if (how === 'deflate') return inflate(bytes, options).data
  if (how === 'zlib') {
    if ((bytes[0] & 15) !== 8 || ((bytes[0] << 8) | bytes[1]) % 31) throw new Error('it does not start like zlib')
    return inflate(bytes, { ...options, from: 2 }).data
  }
  if (how === 'gzip') return inflate(bytes, { ...options, from: gzipHead(bytes) }).data
  throw new Error(`“${how}” is not a way of packing that I know. I know deflate, zlib and gzip.`)
}

let crcTable
/** The checksum used by zip, gzip and png. */
export function crc32(bytes, crc = 0) {
  crcTable ??= Uint32Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
    return n
  })
  crc = ~crc
  for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 255] ^ (crc >>> 8)
  return ~crc >>> 0
}
