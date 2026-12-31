const PAGE = { 2: 'signposts of an index', 5: 'signposts of a table', 10: 'an index', 13: 'rows of a table' }

/** A number of one to nine bytes. Seven bits in each, the top bit says that another byte follows. */
function varint(bytes, at) {
  let n = 0
  for (let i = 0; i < 8; i++) {
    n = n * 128 + (bytes[at + i] & 127)
    if (!(bytes[at + i] & 128)) return [n, i + 1]
  }
  return [n * 256 + (bytes[at + 8] ?? 0), 9]
}

/** One row: first the kinds of all values, then the values. */
function row(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  let [head, at] = varint(bytes, 0)
  const kinds = []
  while (at < head && at < bytes.length) { const [kind, n] = varint(bytes, at); kinds.push(kind); at += n }
  at = head
  return kinds.map((kind) => {
    const length = kind >= 12 ? (kind - 12 - (kind % 2)) / 2 : [0, 1, 2, 3, 4, 6, 8, 8, 0, 0][kind] || 0
    const from = at
    at += length
    if (kind === 0) return null
    if (kind === 8 || kind === 9) return kind - 8
    if (at > bytes.length) return '(cut off)'
    if (kind === 7) return view.getFloat64(from)
    if (kind === 6) return String(view.getBigInt64(from))
    if (kind < 6) { let n = view.getInt8(from); for (let i = 1; i < length; i++) n = n * 256 + bytes[from + i]; return n }
    return kind % 2 ? new TextDecoder().decode(bytes.subarray(from, at)) : `(${length} bytes)`
  })
}

/** The names of the columns, taken out of the CREATE TABLE sentence. */
function columns(sql) {
  const inside = sql.slice(sql.indexOf('(') + 1, sql.lastIndexOf(')'))
  const parts = []
  let deep = 0, word = '', quote = ''
  for (const c of inside) {
    if (quote) { if (c === quote) quote = '' } else if ('"\'`'.includes(c)) quote = c
    else if (c === '(') deep++
    else if (c === ')') deep--
    if (c === ',' && !deep && !quote) { parts.push(word); word = '' } else word += c
  }
  return [...parts, word].map((p) => p.trim()).filter((p) => p && !/^(constraint|primary\s+key|unique|check|foreign\s+key)\b/i.test(p)).map((p) => ({ name: (/^(?:"([^"]+)"|`([^`]+)`|\[([^\]]+)\]|(\S+))/.exec(p) || []).slice(1).find(Boolean) || p, id: /\binteger\s+primary\s+key\b/i.test(p) }))
}

export default {
  name: 'SQLite database',
  names: ['*.db', '*.sqlite', '*.sqlite3', '*.db3', '*.s3db'],
  starts: '53 51 4C 69 74 65 20 66 6F 72 6D 61 74 20 33 00',
  shelf: 'Data',
  story: 'A whole database in one file. Nearly every app on your phone keeps its data this way, and so do browsers, for history, bookmarks and cookies. It is probably the most used database in the world, and most people have never heard of it.',
  tip: 'DB Browser for SQLite opens it for looking around and changing things. Make a copy first, and close the app it belongs to.',
  sources: ['https://www.sqlite.org/fileformat2.html'],
  by: 'matrixlolz',

  read(f, show) {
    f.big()
    const { size, reserved } = f.group('Header', () => {
      f.text('Signature', 16)
      const size = f.u16('Page size', '1 means 65536.')
      f.pick('Written with', 1, { 1: 'a rollback journal', 2: 'a write-ahead log (WAL)' })
      f.pick('Read with', 1, { 1: 'a rollback journal', 2: 'a write-ahead log (WAL)' })
      const reserved = f.u8('Bytes kept free on each page')
      f.bytes('Limits for the filling of pages', 3)
      f.u32('Change counter')
      f.u32('Pages')
      f.u32('First empty page')
      f.u32('Number of empty pages', 'Deleted rows can still be read there.')
      f.u32('Counter for changes of the tables')
      f.u32('Version of the table list')
      f.u32('Cache size')
      f.u32('Largest root page')
      f.pick('Letters stored as', 4, { 1: 'UTF-8', 2: 'UTF-16, small end first', 3: 'UTF-16, big end first' })
      f.u32('Version of the program', 'Set by the app that made the file.')
      f.u32('Tidies up by itself')
      f.u32('Number of the program')
      f.skip(20, 'Reserved')
      f.u32('Change counter, once more')
      const version = f.u32('Version of SQLite')
      if (version) show.fact('Last written by', `SQLite ${Math.floor(version / 1e6)}.${Math.floor(version / 1e3) % 1e3}.${version % 1e3}`)
      return { size: size === 1 ? 65536 : size, reserved }
    })
    if (size < 512) f.stop('The page size makes no sense.')
    const room = size - reserved
    const pages = Math.floor(f.size / size)
    const seen = new Set()

    /** Reads `length` bytes. What doesn't fit on the page (`most` bytes) goes on on other pages. */
    const content = (length, most) => {
      const least = Math.floor(((room - 12) * 32) / 255) - 23
      const rest = least + ((length - least) % (room - 4))
      const here = length <= most ? length : rest <= most ? rest : least
      const first = f.bytes('Values', here)
      if (here === length) return first
      const all = new Uint8Array(Math.min(length, f.size))
      all.set(first)
      let at = here, next = f.u32('Goes on on page')
      while (next && at < all.length && next <= pages && !seen.has(next)) {
        seen.add(next)
        f.at((next - 1) * size, () => f.group('Rest of a long row', () => {
          next = f.u32('Goes on on page')
          const part = f.bytes('Values', Math.min(room - 4, all.length - at))
          all.set(part, at)
          at += part.length
          f.skip(Math.min(room - 4 - part.length, f.left))
        }))
      }
      return all
    }

    /** Walks through a table and hands every row to `each`. Long rows go on on other pages. */
    const walk = (number, each) => {
      if (number < 1 || number > pages || seen.has(number)) return
      seen.add(number)
      const start = (number - 1) * size
      const more = []
      f.at(start + (number === 1 ? 100 : 0), () => f.group('Page', (node) => {
        const kind = f.pick('Holds', 1, PAGE)
        node.value = `${number}: ${PAGE[kind] || 'something else'}`
        if (!PAGE[kind]) return
        f.u16('First hole')
        const cells = f.u16('Entries')
        const from = f.u16('Where the entries start', 'They are filled in from the end of the page.') || 65536
        f.u8('Small gaps')
        const last = kind < 8 ? f.u32('Last page below') : 0
        const places = f.numbers('Where each entry is', cells, 2)
        if (start + from > f.pos && start + from <= f.size) f.skip(start + from - f.pos, 'Free space, sometimes with old rows in it')
        const page = f.peek(size, start)
        for (const place of places) {
          if (place >= size) continue
          if (kind === 5) f.at(start + place, () => { more.push(f.u32('Page below')); f.bytes('Highest row number there', varint(page, place + 4)[1]) })
          else if (kind === 13) {
            const [length, a] = varint(page, place), [id, b] = varint(page, place + a)
            f.at(start + place, () => f.group('Row', (n) => {
              n.value = id
              f.bytes('Length and row number', a + b)
              const bytes = content(length, room - 35)
              each(id, bytes)
            }))
          }
          else f.at(start + place, () => {
            if (kind === 2) more.push(f.u32('Page below'))
            const [length, a] = varint(page, f.pos - start)
            f.bytes('Length', a)
            content(length, Math.floor(((room - 12) * 64) / 255) - 23)
          })
        }
        if (last) more.push(last)
      }))
      more.forEach((page) => walk(page, each))
    }

    const tables = []
    walk(1, (_, bytes) => { const [type, name, of, root, sql] = row(bytes); tables.push({ type, name, of, root, sql: sql || '' }) })
    const real = tables.filter((t) => t.type === 'table')
    show.fact('Tables', real.map((t) => t.name).join(', ') || 'none', { first: true })
    const LIMIT = 200
    for (const table of real) {
      const names = columns(table.sql)
      const rows = []
      let count = 0
      if (!/without\s+rowid/i.test(table.sql)) walk(table.root, (id, bytes) => {
        if (count++ < LIMIT) { const values = row(bytes); rows.push(names.map((c, i) => (c.id && values[i] === null ? id : values[i] ?? ''))) }
      })
      if (table.name.startsWith('sqlite_')) continue
      show.table(`${table.name} (${count.toLocaleString('en')} ${count === 1 ? 'row' : 'rows'}${count > LIMIT ? `, the first ${LIMIT} are shown` : ''})`, names.map((c) => c.name), rows)
    }
    for (const index of tables.filter((t) => t.type === 'index' && t.root)) walk(index.root, () => {})
    show.words('How the tables were made', tables.map((t) => t.sql).filter(Boolean).join(';\n\n'))
  },

  samples: [
    {
      name: 'bookshelf.db',
      about: 'Made for this page with Python. The books don’t exist.',
      expect: ['Tables: books, notes', '3 | Knots, and How to Undo Them | 2003 | 12.25 | 1', 'notes (3 rows)', 'Page 40 has the best picture. Page 40 has the best picture. Page 40'],
      data: `gz:
H4sIAAAAAAACA+1VQWsTQRSet5NmG0H0IqlC7aMqTTCkBb30oDTGgNJQ1K6oB5HZ7Et26GamzE5s4ikFQXruyUv/gn/BX6AHj54sPfXiX5CdJIei6EEtPeSD
GZj53vt48OZ9s/m4KS1hW5uusHiLeQyArSEyxmbGa4LceE0A7M+YYdXXe+cZY5wdMXgD19kRO3Xc5fnifBGeSRVRPxy8stImFGq9lebqTxq1oIEPN+43nuOE
Qq3Q0SV3LAeeXywWYde3IkxIaUup2/g4O6jdazbQXWEpS0SpLBpqkyHVonQsJqNyxUWhpb4t73IYyZKTdTFu807IuissySgTpQ4Z3DayK8wAt2hQwVHBmWAm
jaqXJBUckDBZeCWLbREaEkkFFw2JaNHVFlFb9BKLK+WsNznoM/gGH2Ef+myKU8HlXJ4te2y2hk3ZiW2seynhCxLGP77J86zu+YV1pW1aQaEifKB30Gp8qiKN
QUxd/8taaeh0Frw8W/Vgtm5EmKJuo40JN7SxMW6S8L/OzUOeLXl+IYgJm1p1MJAR+Z/Wro7qcLMJIYPv8A7CaV/+Pa5xDuu5GnZk2+LhcB8jrQ6H7y3umMx5
pUJpq29fejnYu+M9Eh3C2ysYi9R1MqTU4rZs2Z6hKv4dm9nxBeCFG01SNntOtUhUz7n5P2BwDJ/hAxxM+3WWcJEvnRzcBV6H3/gCv8JX4ddW4F3iy/CT27j/
/P89uSl71tkf3Cp3dwAKAAA=`,
    },
  ],
}
