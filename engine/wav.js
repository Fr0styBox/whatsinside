/** Turns samples from -1 to 1 into a WAV file, which everything can play. */
export function wav({ rate, samples }) {
  const out = new Uint8Array(44 + samples.length * 2)
  const view = new DataView(out.buffer)
  const words = (at, text) => { for (let i = 0; i < text.length; i++) out[at + i] = text.charCodeAt(i) }
  words(0, 'RIFF'); view.setUint32(4, out.length - 8, true); words(8, 'WAVEfmt ')
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true)
  words(36, 'data'); view.setUint32(40, samples.length * 2, true)
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true))
  return out
}
