const NAMES = { 0: 'nothing', 1: 'whole number', 2: 'number', 3: 'date', 4: 'data', 5: 'words', 6: 'words', 8: 'link to another value', 10: 'list', 12: 'set', 13: 'names with values' }

/** Writes a value the way people read it, with two spaces for every level. */
function tell(value, space = '') {
  if (Array.isArray(value)) return value.length ? value.map((v) => `\n${space}- ${tell(v, space + '  ').trimStart()}`).join('') : '(empty list)'
  if (value instanceof Date) return value.toISOString().replace('T', ' ').slice(0, 19)
  if (value instanceof Uint8Array) return `(${value.length} bytes of data)`
  if (value && typeof value === 'object') {
    const keys = Object.keys(value)
    return keys.length ? keys.map((k) => { const text = tell(value[k], space + '  '); return `\n${space}${k}: ${text}` }).join('') : '(empty)'
  }
  return String(value)
}

export default {
  name: 'Apple property list (binary)',
  names: ['*.plist', '*.strings', '*.webloc', '*.webarchive', '*.mobileprovision', '*.nib'],
  starts: '62 70 6C 69 73 74 30 30',
  shelf: 'Mac',
  story: 'Macs and iPhones keep nearly all settings in property lists: names with values, inside each other. This is the packed kind, which looks like gibberish in a text editor. A .webloc (a saved web address) and the .strings files inside apps are the same thing.',
  tip: 'On a Mac, “plutil -p file.plist” prints it, and “plutil -convert xml1 file.plist” turns it into text you can edit.',
  sources: ['https://opensource.apple.com/source/CF/CF-1153.18/CFBinaryPList.c.auto.html', 'https://medium.com/@karaiskc/understanding-apples-binary-property-list-format-281e6da00dbd'],
  by: 'matrixlolz',

  read(f, show) {
    f.big()
    f.expect('Signature', 'bplist')
    f.text('Version', 2)
    if (f.size < 40) f.stop('The file is too short.')
    const end = f.at(f.size - 32, () => f.group('Trailer', 'The last 32 bytes say where to start.', () => {
      f.skip(5, 'Empty')
      f.u8('Sorted')
      const place = f.u8('Bytes for each place in the table')
      const link = f.u8('Bytes for each link', 'Values point to each other with numbers this long.')
      return { place, link, count: f.u64('Number of values'), top: f.u64('The outermost value'), table: f.u64('Where the table is') }
    }))
    if (end.place < 1 || end.place > 8 || end.link < 1 || end.link > 8 || end.count * end.place > f.size) f.stop('The end of the file makes no sense.')
    const where = f.at(end.table, () => f.numbers('Table of values', end.count, end.place, 'Where each value starts.'))

    const done = new Map()
    const open = new Set()
    const length = (low) => {
      if (low !== 15) return low
      return Number(f[{ 0: 'u8', 1: 'u16', 2: 'u32', 3: 'u64' }[f.u8('Kind of length') & 15] || 'u64']('Length'))
    }
    const value = (n) => {
      if (done.has(n)) return done.get(n)
      if (where[n] === undefined) f.stop(`The file points to value ${n}, which doesn't exist.`)
      if (open.has(n)) return '(the list it is in)'
      open.add(n)
      const out = f.at(where[n], () => f.group('Value', (node) => {
        const mark = f.u8('Kind and length', 'The first half of the byte is the kind, the second half the length.')
        const kind = mark >> 4, low = mark & 15
        node.label = `Value ${n}: ${NAMES[kind] || 'unknown'}`
        if (kind === 0) return { 8: false, 9: true }[low] ?? null
        if (kind === 1) return low > 3 ? f.numbers('Number', 2, 8).at(-1) : f[low === 3 ? 'i64' : ['u8', 'u16', 'u32'][low]]('Number')
        if (kind === 2) return low === 2 ? f.f32('Number') : f.f64('Number')
        if (kind === 3) return f.date('Date', 'apple')
        if (kind === 4) return f.bytes('Data', length(low))
        if (kind === 5) return f.text('Words', length(low), undefined, { as: 'ascii' })
        if (kind === 6) return f.text('Words', length(low) * 2, undefined, { as: 'utf16' })
        if (kind === 8) return f.numbers('Link', 1, low + 1)[0]
        if (kind === 10 || kind === 12) return f.numbers('Values', length(low), end.link).map(value)
        if (kind === 13) {
          const count = length(low)
          const names = f.numbers('Names', count, end.link), values = f.numbers('Values', count, end.link)
          const all = Object.create(null)
          names.forEach((name, i) => { all[String(value(name))] = value(values[i]) })
          return all
        }
        return f.stop(`A value has a kind nobody has seen before (${kind}).`)
      }))
      open.delete(n)
      done.set(n, out)
      return out
    }
    const top = value(end.top)
    show.fact('Values', end.count)
    if (top && typeof top === 'object' && !Array.isArray(top) && !(top instanceof Date) && !(top instanceof Uint8Array)) {
      if (typeof top.URL === 'string') show.fact('Web address', top.URL, { first: true })
      if (top.$archiver) show.fact('Packed by', `${top.$archiver}, so the interesting part is under $objects`)
    }
    show.words('Contents', tell(top).trim())
  },

  samples: [
    {
      name: 'com.example.tidepool.plist',
      about: 'Made for this page with Python.',
      expect: ['Player: Sam', 'Last played: 2026-07-09 21:14:00', '- spider crab – big'],
      data: `base64:
YnBsaXN0MDDYAQIDBAUGBwgJDQ4PEBESE1tDcmFicyBmb3VuZFNLZXlbTGFzdCBwbGF5ZWRVTGV2ZWxWUGxheWVyVVNvdW5kVlZvbHVtZVZXaW5kb3ejCgsM
WnNob3JlIGNyYWJbaGVybWl0IGNyYWJvEBEAcwBwAGkAZABlAHIAIABjAHIAYQBiACAgEwAgAGIAaQBnTAABAgMEBQYHCAkKCzNByAAjTAAAABADU1NhbQkj
P+gAAAAAAADUFBUWFxgZGhtWaGVpZ2h0VXdpZHRoUXhReRECvBEEABB4EFAIGSUpNTtCSE9WWmVxlqOsrrKzvMXM0tTW2dzeAAAAAAAAAQEAAAAAAAAAHAAA
AAAAAAAAAAAAAAAAAOA=`,
    },
    {
      name: 'Tide tables.webloc',
      about: 'Made for this page with Python.',
      expect: ['Web address: https://example.com/tides', 'Values: 3'],
      data: `base64:
YnBsaXN0MDDRAQJTVVJMXxAZaHR0cHM6Ly9leGFtcGxlLmNvbS90aWRlcwgLDwAAAAAAAAEBAAAAAAAAAAMAAAAAAAAAAAAAAAAAAAAr`,
    },
  ],
}
