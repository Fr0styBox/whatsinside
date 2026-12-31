// Writes what was found into a folder. Nothing that is there already is overwritten.
import { mkdir, open } from 'node:fs/promises'
import { deflateSync } from 'node:zlib'
import path from 'node:path'
import { safeName } from '../engine/look.js'
import { crc32 } from '../engine/unpack.js'
import { wav } from '../engine/wav.js'

export function png({ width, height, pixels }) {
  const lines = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) Buffer.from(pixels.buffer, pixels.byteOffset + y * width * 4, width * 4).copy(lines, y * (width * 4 + 1) + 1)
  const part = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length, 0)
    body.copy(out, 4)
    out.writeUInt32BE(crc32(body), body.length + 4)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width, 0)
  head.writeUInt32BE(height, 4)
  head.set([8, 6], 8)
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(lines)), part('IEND', Buffer.alloc(0))])
}

export async function save(report, folder) {
  await mkdir(folder, { recursive: true })
  const written = []
  const put = async (name, bytes) => {
    const { name: stem, ext } = path.parse(safeName(name))
    for (let i = 1; i < 10_000; i++) {
      const file = path.join(folder, i === 1 ? stem + ext : `${stem} (${i})${ext}`)
      try {
        const handle = await open(file, 'wx')
        await handle.writeFile(bytes)
        await handle.close()
        written.push(file)
        return
      } catch (error) { if (error.code !== 'EEXIST') throw error }
    }
  }
  for (const s of report.shows) {
    if (s.type === 'file') await put(s.name, s.bytes)
    if (s.type === 'picture') await put(`${s.title.split(':')[0]}.png`, png(s))
    if (s.type === 'sound') await put(`${s.title}.wav`, wav(s))
    if (s.type === 'words' && s.text.length > 200) await put(`${s.title}.txt`, s.text)
  }
  return written
}
