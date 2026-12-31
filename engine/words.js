// Turning bytes into words. DOS letters are missing from the browser's own decoder.
const DOS = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00A0'

const DECODERS = new Map()
const decoder = (name) => {
  if (!DECODERS.has(name)) DECODERS.set(name, new TextDecoder(name))
  return DECODERS.get(name)
}

export const ENCODINGS = ['utf8', 'ascii', 'latin1', 'utf16', 'dos', 'shift_jis']

export function decode(bytes, as = 'utf8', little = true) {
  if (as === 'utf8') return decoder('utf-8').decode(bytes)
  if (as === 'latin1' || as === 'ascii') return decoder('windows-1252').decode(bytes)
  if (as === 'utf16') return decoder(little ? 'utf-16le' : 'utf-16be').decode(bytes)
  if (as === 'dos') {
    let out = ''
    for (const b of bytes) out += b < 128 ? String.fromCharCode(b) : DOS[b - 128]
    return out
  }
  if (as === 'shift_jis') return decoder('shift_jis').decode(bytes)
  throw new Error(`“${as}” is not a way to store words that I know. Use one of ${ENCODINGS.join(', ')}.`)
}

/** Control characters are shown as a dot, so a strange file can't mess up a terminal or a page. */
export const clean = (text) => String(text).replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '·')

/** 1,204 bytes, 24.8 KB, 1.2 MB */
export const bytesText = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n >= 1e4 ? `${(n / 1e3).toFixed(1)} KB` : `${n.toLocaleString('en')} bytes`)
