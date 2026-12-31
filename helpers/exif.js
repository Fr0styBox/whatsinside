// Exif is the note that cameras and phones put into a picture: what took it, when and where.
// It is written like a tiny TIFF file, so its places are counted from its own start.

const SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8]
const NAMES = {
  0x010e: 'Description', 0x010f: 'Camera maker', 0x0110: 'Camera', 0x0112: 'Turned', 0x011a: 'Dots across', 0x011b: 'Dots down', 0x0128: 'Dots counted in', 0x0131: 'Program', 0x0132: 'Changed', 0x013b: 'Artist', 0x0213: 'Colour position', 0x8298: 'Copyright', 0x8769: 'Camera settings', 0x8825: 'Place',
  0x829a: 'Exposure', 0x829d: 'Aperture', 0x8822: 'Program of the camera', 0x8827: 'ISO', 0x9000: 'Exif version', 0x9003: 'Taken', 0x9004: 'Stored', 0x9010: 'Time zone', 0x9011: 'Time zone when taken', 0x9201: 'Shutter speed', 0x9202: 'Aperture value', 0x9209: 'Flash', 0x920a: 'Zoom in mm', 0x927c: 'Secret notes of the maker', 0x9286: 'Comment',
  0xa001: 'Colours', 0xa002: 'Width', 0xa003: 'Height', 0xa405: 'Zoom, as on an old film camera', 0xa430: 'Owner', 0xa431: 'Number of the camera', 0xa433: 'Lens maker', 0xa434: 'Lens', 0xa435: 'Number of the lens',
}
const PLACE = { 0: 'Version', 1: 'North or south', 2: 'Latitude', 3: 'East or west', 4: 'Longitude', 5: 'Above or below the sea', 6: 'Height', 7: 'Time', 16: 'Direction counted from', 17: 'Direction', 29: 'Day' }

/** Reads Exif from where f stands. `length` is how many bytes belong to it. */
export function readExif(f, length, show) {
  const start = f.pos
  const found = {}
  const before = f.isLittle
  f.group('Order of bytes', () => (f.next('MM') ? f.big() : f.little()).text('Order', 2, 'II means the small end first (Intel), MM the big end first (Motorola).'))
  f.u16('Always 42')

  const list = (at, title, names) => {
    if (at + 2 > length) return
    f.at(start + at, () => f.group(title, () => {
      const count = f.u16('Number of notes')
      f.repeat('Note', count, (_, node) => {
        const id = f.u16('What it is')
        const type = f.pick('Kind of value', 2, { 1: 'byte', 2: 'words', 3: 'short number', 4: 'number', 5: 'fraction', 7: 'anything', 9: 'number', 10: 'fraction' })
        const n = f.u32('How many')
        const size = (SIZE[type] || 1) * n
        const label = names[id] || `Note ${id.toString(16)}`
        node.value = label
        const get = () => {
          if (type === 2) return f.text(label, n, undefined, { as: 'utf8' })
          if (type === 3 || type === 4) { const all = f.numbers(label, n, SIZE[type]); return n === 1 ? all[0] : all }
          if (type === 5 || type === 10) { const all = f.numbers(label, n * 2, 4, 'Fractions, written as two numbers each.'); const out = Array.from({ length: n }, (_, i) => all[i * 2] / all[i * 2 + 1]); return n === 1 ? out[0] : out }
          return f.bytes(label, size)
        }
        const next = f.pos + 4
        let value
        if (size <= 4) value = get()
        else {
          const where = f.u32('Where the value is')
          if (where + size <= length) value = f.at(start + where, get)
        }
        if (f.pos < next) f.skip(next - f.pos)
        if (value !== undefined) found[names === PLACE ? `place ${id}` : id] = value
      })
      f.u32('Next list', 'Zero if there is none.')
    }))
  }
  list(f.u32('Where the first list is'), 'Notes', NAMES)
  if (typeof found[0x8769] === 'number') list(found[0x8769], 'Camera settings', NAMES)
  if (typeof found[0x8825] === 'number') list(found[0x8825], 'Place', PLACE)
  f.isLittle = before

  const maker = String(found[0x010f] || ''), model = String(found[0x0110] || '')
  show.fact('Taken with', model.toLowerCase().startsWith(maker.toLowerCase().split(' ')[0]) ? model : `${maker} ${model}`.trim())
  show.fact('Taken on', String(found[0x9003] || '').replace(/^(\d{4}):(\d\d):/, '$1-$2-'))
  show.fact('Lens', found[0xa434])
  // Some programs write two numbers where one belongs. The first one counts.
  const one = (id) => [found[id]].flat()[0]
  const [exposure, opening, light, zoom] = [one(0x829a), one(0x829d), one(0x8827), one(0x920a)]
  show.fact('Settings', [exposure > 0 && (exposure < 1 ? `1/${Math.round(1 / exposure)} s` : `${exposure} s`), opening && `f/${Number(opening.toFixed(1))}`, light && `ISO ${light}`, zoom && `${Number(zoom.toFixed(1))} mm`].filter(Boolean).join(', '))
  show.fact('Program', found[0x0131])
  show.fact('Artist', found[0x013b])
  show.fact('Copyright', found[0x8298])
  show.fact('Description', found[0x010e])
  const degrees = (list, side) => Array.isArray(list) && list.length === 3 && list.every(Number.isFinite) ? (list[0] + list[1] / 60 + list[2] / 3600) * (/[SW]/.test(side) ? -1 : 1) : null
  const north = degrees(found['place 2'], found['place 1']), east = degrees(found['place 4'], found['place 3'])
  if (north !== null && east !== null) show.fact('Careful, it says where it was taken', `${north.toFixed(5)}, ${east.toFixed(5)}`)
  return found
}
