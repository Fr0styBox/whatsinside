const CODES = {
  Iloc: 'Place of the icon', bwsp: 'Window size and sidebar', icvp: 'How icons are shown', icvo: 'How icons are shown (old)', lsvp: 'How the list is shown', lsvP: 'How the list is shown', lsvC: 'Columns of the list',
  icvt: 'Size of the words under icons', lsvt: 'Size of the words in the list', BKGD: 'Background', cmmt: 'Comment', dilc: 'Place on the desktop', dscl: 'Opened as a folder in the list', extn: 'File ending', fwi0: 'Window place (old)', fwsw: 'Width of the sidebar', fwvh: 'Height of the window', GRP0: 'Group',
  lg1S: 'Size of everything in it', ph1S: 'Space it takes on the disk', logS: 'Size of everything in it', phyS: 'Space it takes on the disk', lssp: 'Where the list was scrolled to', modD: 'Changed', moDD: 'Changed', pict: 'Background picture', vSrn: 'Version', vstl: 'View', ptbL: 'Folder it was in before the bin', ptbN: 'Name it had before the bin', pBBk: 'Background picture', ICVO: 'Icon view', LSVO: 'List view',
}
const VIEWS = { icnv: 'icons', clmv: 'columns', Nlsv: 'list', glyv: 'gallery', Flwv: 'cover flow' }

export default {
  name: 'Mac folder note (.DS_Store)',
  names: ['.DS_Store', '*DS_Store'],
  starts: '00 00 00 01 42 75 64 31',
  shelf: 'Mac',
  story: 'The Finder on a Mac leaves this hidden file in every folder you open. It remembers how the folder looked: where each icon was, how big the window was, and which view you liked. It also holds the names of files in the folder, even ones that are gone by now. That is why it should not end up on a website or in a zip for strangers.',
  tip: 'You can delete it without any harm. The Mac makes a new one the next time the folder is opened.',
  sources: ['https://metacpan.org/dist/Mac-Finder-DSStore/view/DSStoreFormat.pod', 'https://0day.work/parsing-the-ds_store-file-format/'],
  by: 'matrixlolz',

  read(f, show) {
    f.big()
    const { rootAt, rootSize } = f.group('Header', () => {
      f.u32('Always 1')
      f.expect('Signature', 'Bud1', 'Short for “buddy”, the way the file shares out its space.')
      const rootAt = f.u32('Where the table of blocks is', 'Counted from the fifth byte of the file.')
      const rootSize = f.u32('Length of that table')
      f.u32('Where the table is, once more')
      f.unknown(16)
      return { rootAt, rootSize }
    })

    const folders = {}
    let blocks
    f.at(rootAt + 4, () => f.group('Table of blocks', () => {
      const count = f.u32('Number of blocks')
      f.skip(4, 'Zero')
      const rows = Math.ceil(count / 256) * 256
      blocks = f.numbers('Where the blocks are', rows, 4, 'Place and size in one number: the last five bits say how big the block is.')
      f.repeat('Folder in this file', f.u32('Number of names'), () => {
        const name = f.text('Name', f.u8('Length of the name'))
        folders[name] = f.u32('Block')
      })
      const free = []
      f.quiet('Free space', 'Lists of empty places, sorted by size.', () => {
        for (let i = 0; i < 32 && f.left >= 4; i++) free.push(...f.numbers('Free', f.u32('Count')).map((at) => [at + 4, 2 ** i]))
      })
      const end = rootAt + 4 + rootSize
      if (f.pos < end && end <= f.size) f.skip(end - f.pos, 'Left empty')
      for (const [at, size] of free) if (at < f.size && size >= 32) f.at(at, () => f.skip(Math.min(size, f.left), 'Empty block, sometimes with old notes in it'))
    }))

    const find = (n) => {
      if (blocks[n] === undefined) f.stop(`The file points to block ${n}, which doesn't exist.`)
      return { at: (blocks[n] & ~31) + 4, size: 2 ** (blocks[n] & 31) }
    }
    if (folders.DSDB === undefined) f.stop('The list of names is missing.')
    const top = f.at(find(folders.DSDB).at, () => f.group('Start of the list of names', () => {
      const top = f.u32('First page')
      f.u32('Levels')
      f.u32('Number of notes')
      f.u32('Number of pages')
      f.u32('Page size')
      return top
    }))

    const files = new Map()
    const seen = new Set()
    const note = () => f.group('Note', (node) => {
      const name = f.text('About', f.u32('Length of the name') * 2, 'The file or folder this note is about. A single dot is the folder itself.', { as: 'utf16' })
      const code = f.text('What', 4, 'A short code. Iloc is the place of the icon, vSrn a version.')
      const type = f.text('Kind of value', 4)
      const what = CODES[code] || code
      node.value = `${name}: ${what}`
      if (!files.has(name)) files.set(name, {})
      const about = files.get(name)
      if (type === 'bool') about[code] = f.u8(what)
      else if (type === 'long' || type === 'shor') about[code] = f.u32(what)
      else if (type === 'comp') about[code] = f.u64(what)
      else if (type === 'dutc') { const n = f.u64(what, 'In 65536ths of a second since 1904.'); about[code] = new Date((Number(n) / 65536 - 2082844800) * 1000) }
      else if (type === 'type') about[code] = f.text(what, 4)
      else if (type === 'ustr') about[code] = f.text(what, f.u32('Length') * 2, undefined, { as: 'utf16' })
      else if (type === 'blob') {
        const length = f.u32('Length')
        if (code === 'Iloc' && length === 16) {
          about.place = f.group(what, () => [f.u32('From the left'), f.u32('From the top')])
          f.skip(8, 'Rest of the place, always the same')
        } else if ((code === 'modD' || code === 'moDD') && length === 8) {
          f.little()
          about[code] = f.date(what, 'apple')
          f.big()
        } else {
          const bytes = f.bytes(what, length, String.fromCharCode(...f.peek(8)) === 'bplist00' ? 'A property list. Save it below and open it here to see what is in it.' : undefined)
          if (String.fromCharCode(...bytes.subarray(0, 8)) === 'bplist00') show.file(`${name === '.' ? 'folder' : name}-${code}.plist`, bytes, what)
        }
      } else f.stop(`A note has a kind of value nobody has seen before (${type}).`)
    })
    const page = (n) => {
      if (seen.has(n)) f.stop('The pages of this file point at each other in a circle.')
      seen.add(n)
      const { at, size } = find(n)
      f.at(at, () => f.group('Page of notes', () => {
        const last = f.u32('Last page below this one', 'Zero means there is nothing below.')
        const count = f.u32('Notes on this page')
        for (let i = 0; i < count; i++) {
          if (last) page(f.u32('Page before this note'))
          note()
        }
        if (last) page(last)
        if (f.pos < at + size && at + size <= f.size) f.skip(at + size - f.pos, 'Empty rest of the page, or old notes')
      }))
    }
    page(top)

    const names = [...files.keys()].filter((name) => name !== '.')
    show.fact('Names in it', names.length)
    const own = files.get('.') || {}
    show.fact('The folder was shown as', VIEWS[own.vstl])
    show.table('Files and folders', ['Name', 'Icon from the left', 'From the top', 'Size', 'Comment'], names.map((name) => {
      const a = files.get(name)
      return [name, a.place?.[0], a.place?.[1], a.lg1S ?? a.logS, a.cmmt]
    }))
  },

  samples: [
    {
      name: 'DS_Store',
      about: 'Made for this page with the ds_store package for Python.',
      expect: ['The folder was shown as: icons', 'Budget 2026.xlsx | 250 | 90', 'Ask Ada about the plum tree'],
      data: `gz:
H4sIAAAAAAACA+3ZzYvTQBzG8W+6FSruQo4rgsxFvSwlW2S9dste9uShB0EFSZr0BdOk5GW7Ugo9rf+fZ/8SL0onU6xFT16UfT5QnnQy+c1MekiYAt6gjs+h
w8+Pfwx8BvOIRsvl9qQHPiIiIvLfO3KP9+3z/hmYE90SkXvHa18NrwbNS/6fOwF9l5smPdfectne6+vvHfddbpr0XHvLZdtlx6Xv0rjsu9w06SbptXaTd9lx
6Ub2jMu+fmAREREREREREbm3mv/2u9GyXERpHgGTaJHOyioIvnito/a74TRfDmdxEoXF+zezLM6Xg7zO4vLhB/90tTrvBWemFwTrM7N6tT1+eRGs152Tx89f
NPV323U8OBi42W/s3gyLLM2zidtZ3LaUVVp9WiSzUXYDHDMgIWTEFMOCKTkVOeV1mo/clLdbfhnw9rtl6/sMqImZkFBh6BHQ44Iut6SU3B5c/+3g+lOuie3I
JYYxOQWGiikJhgkhhT2f0aXilurXet7d39YbzedVXVYF8IRLSj5iuCQmxBASkVPble1qLEipmduWgoQEeMprUmIMGSFz2y9nbCsYO15q709i+4yZ2e+/XZG9
w1/3ViQiIiIiIiIiIiIiIiIiIv+CHziItk4EQAAA`,
    },
  ],
}
