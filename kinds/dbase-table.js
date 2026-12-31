const TYPES = { C: 'words', N: 'number', F: 'number', D: 'date', L: 'yes or no', M: 'memo, kept in a second file', I: 'whole number', B: 'number', Y: 'money', T: 'date and time', '@': 'date and time', '+': 'counter', O: 'number', G: 'object', P: 'picture' }

export default {
  name: 'dBase table',
  names: ['*.dbf'],
  shelf: 'Data',
  story: 'A table with rows and columns from dBase, the database program that ran half the world’s offices in the 1980s. FoxPro and Clipper used it too, and every map in shapefile format still carries one for its names and numbers.',
  tip: 'LibreOffice Calc and older Excel versions open it as a spreadsheet.',
  sources: ['https://www.dbf2002.com/dbf-file-format.html', 'https://en.wikipedia.org/wiki/.dbf'],
  by: 'matrixlolz',

  spot(f) {
    if (![0x02, 0x03, 0x04, 0x05, 0x30, 0x31, 0x32, 0x43, 0x63, 0x83, 0x8b, 0xcb, 0xf5, 0xfb].includes(f.u8(0))) return false
    const header = f.u16(8)
    return f.u8(2) >= 1 && f.u8(2) <= 12 && f.u8(3) >= 1 && f.u8(3) <= 31 && header >= 65 && header <= f.size && /[CNFDLMIBYT@+OGP]/.test(String.fromCharCode(f.u8(43))) && f.u16(10) > 1
  },

  read(f, show) {
    const { count, header, width } = f.group('Header', () => {
      f.pick('Version', 1, { 2: 'FoxBase', 3: 'dBase III or later, no memos', 4: 'dBase IV', 5: 'dBase V', 48: 'Visual FoxPro', 49: 'Visual FoxPro with counters', 131: 'dBase III with memos', 139: 'dBase IV with memos', 245: 'FoxPro with memos' })
      const year = f.u8('Year of the last change', 'Counted from 1900.')
      const month = f.u8('Month')
      const day = f.u8('Day')
      const count = f.u32('Rows')
      const header = f.u16('Length of the header', 'The first row starts here.')
      const width = f.u16('Length of a row', 'With one extra letter that marks deleted rows.')
      f.skip(20, 'Reserved, mostly zero')
      const full = 1900 + year + (year < 80 ? 100 : 0)
      show.fact('Last changed', `${full}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
      return { count, header, width }
    })

    const columns = []
    while (f.pos + 32 <= header && !f.next([0x0d])) {
      f.group('Column', (node) => {
        const name = f.text('Name', 11, undefined, { as: 'dos' })
        const type = f.text('Type', 1, 'C is words, N a number, D a date, L yes or no.')
        f.skip(4, 'Memory address, left over from the program')
        const length = f.u8('Length')
        const decimals = f.u8('Digits after the point')
        f.skip(14, 'Reserved')
        node.value = name
        columns.push({ name, type, length, decimals })
      })
    }
    if (f.next([0x0d])) f.u8('End of the columns', 'Always 13.')
    if (f.pos < header) f.skip(header - f.pos, 'Rest of the header')

    const rows = []
    let gone = 0
    for (let i = 0; i < count && f.left >= width; i++) {
      f.group('Row', (node) => {
        const deleted = f.pick('Mark', 1, { 32: 'in use', 42: 'deleted' }, 'Deleted rows stay in the file until somebody tidies up.') === 42
        const row = columns.map(({ name, type, length }) => {
          if (type === 'I') return f.i32(name)
          if (type === 'B' && length === 8) return f.f64(name)
          if (type === 'Y') return f.i64(name) / 10000
          if ('T@+OGP'.includes(type)) return f.bytes(name, length) && '(not shown)'
          const text = f.text(name, length, undefined, { as: 'dos' }).trim()
          if (type === 'D' && /^\d{8}$/.test(text)) return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6)}`
          if (type === 'L') return { Y: 'yes', T: 'yes', N: 'no', F: 'no' }[text.toUpperCase()] || ''
          return (type === 'N' || type === 'F') && text !== '' && Number.isFinite(Number(text)) ? Number(text) : text
        })
        const used = columns.reduce((n, c) => n + c.length, 1)
        if (used < width) f.unknown(width - used)
        node.value = row[0]
        if (deleted) gone++
        rows.push(deleted ? [...row, 'deleted'] : row)
      })
    }
    if (f.next([0x1a])) f.u8('End of the file', 'Always 26, the old sign for “stop here”.')

    show.fact('Rows', gone ? `${count}, ${gone} of them marked as deleted, but still in the file` : count, { first: true })
    show.table('Rows', [...columns.map((c) => c.name), ...(gone ? ['Mark'] : [])], rows)
    show.table('Columns', ['Name', 'Holds', 'Length'], columns.map((c) => [c.name, TYPES[c.type] || c.type, c.length]))
    if (rows.length < count) f.stop(`The file should hold ${count} rows, but it ends after ${rows.length}.`)
  },

  samples: [
    {
      name: 'birds.dbf',
      about: 'Made by hand for this page.',
      expect: ['Rows: 5, 1 of them marked as deleted, but still in the file', 'Kingfisher | 2026-04-12 | 2 | 0.04 | no', 'Unicorn | 2026-04-14 | 1 | 99 | no | deleted'],
      data: `gz:
H4sIAAAAAAACA2OuYxFlZWBgOMigwoANOHkGuUCZziBCAE0+2NXVD8oEq+NAk3f2D/ULgTDB6ljQ5L09ffyDkeTZmNDM9/Rzh8r7gAhGNP28Ct6ZeelpmcUZ
qUUKYGBkYGRmYGJoBGIqKBjoGZi4KTjlJCZnJ2UWpSigqDFWUFAwB6kxNAhRcC9KrVTISC3Kz8NQY6igYKhnbuSmFZqXmZxfBFWAUGMCVmNpqWdg4KYQlJ+U
iVABU2NkoKCgYAJ2j1GIFACRjPj0dgEAAA==`,
    },
  ],
}
