// Samples live inside the reader's own file, as text: hex for tiny ones that were
// typed by hand, base64 for the rest, and gz: for base64 of a squeezed file.
import { unpack } from './unpack.js'

export function unwrap(text) {
  const [, how, body] = /^(hex|gz|base64):([^]*)$/.exec(text.trim()) || []
  if (!how) throw new Error('data has to start with hex:, base64: or gz:')
  if (how === 'hex') {
    const pairs = body.replace(/\/\/.*$/gm, '').replace(/\s+/g, '')
    if (pairs.length % 2 || /[^0-9a-f]/i.test(pairs)) throw new Error('hex data has to be pairs of 0-9 and A-F')
    return Uint8Array.from(pairs.match(/../g) || [], (p) => parseInt(p, 16))
  }
  let raw
  try { raw = atob(body.replace(/\s+/g, '')) } catch { throw new Error('this is not proper base64') }
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0))
  return how === 'gz' ? unpack('gzip', bytes, { max: 8 << 20 }) : bytes
}

/** The other way round. `squeezed` is the same file after gzip, if somebody has it. */
export function wrap(bytes, squeezed) {
  const small = squeezed && squeezed.length < bytes.length * 0.9
  let raw = ''
  for (const b of small ? squeezed : bytes) raw += String.fromCharCode(b)
  return (small ? 'gz:' : 'base64:') + '\n' + (btoa(raw).match(/.{1,120}/g) || []).join('\n')
}
