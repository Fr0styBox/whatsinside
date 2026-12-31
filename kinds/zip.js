// Lots of files are secretly zips. The names inside give them away.
const REALLY = [
  [/^word\//, 'a Word document (.docx)'], [/^xl\//, 'an Excel table (.xlsx)'], [/^ppt\//, 'a PowerPoint show (.pptx)'], [/^AndroidManifest\.xml$/, 'an Android app (.apk)'], [/^Payload\/[^/]+\.app\//, 'an iPhone app (.ipa)'],
  [/^META-INF\/container\.xml$/, 'an e-book (.epub)'], [/^content\.xml$/, 'a LibreOffice document'], [/^META-INF\/MANIFEST\.MF$/, 'a Java program (.jar)'], [/^project\.json$/, 'a Scratch project (.sb3)'], [/^document\.json$/, 'a Sketch drawing'],
  [/^fabric\.mod\.json$|^META-INF\/mods\.toml$/, 'a Minecraft mod'], [/^3D\/3dmodel\.model$/, 'a 3D print (.3mf)'], [/^visio\//, 'a Visio drawing (.vsdx)'], [/^extension\.vsixmanifest$/, 'an extension for Visual Studio (.vsix)'], [/^doc\.kml$/, 'a Google Earth place (.kmz)'],
]
const WAYS = { 0: 'not packed', 1: 'shrink', 6: 'implode', 8: 'deflate', 9: 'deflate64', 12: 'bzip2', 14: 'LZMA', 93: 'Zstandard', 95: 'xz', 98: 'PPMd', 99: 'locked with AES' }
const MARKS = { 1: 'locked with a password', 8: 'sizes come after the data', 2048: 'names in UTF-8' }

export default {
  name: 'ZIP archive',
  names: ['*.zip', '*.jar', '*.docx', '*.xlsx', '*.pptx', '*.epub', '*.apk', '*.cbz', '*.odt', '*.ods', '*.kmz', '*.vsix', '*.sb3', '*.3mf', '*.xpi', '*.whl', '*.nupkg'],
  starts: ['50 4B 03 04', '50 4B 05 06'],
  shelf: 'Archives',
  story: 'A folder squeezed into one file. Many other files are really zips under another name: Word documents, e-books, Android apps, comic books and Minecraft mods. The table of contents is at the very end, which is why a download that stopped halfway can’t be opened.',
  tip: 'If your computer refuses a .docx or .epub, make a copy, rename the copy to .zip, and look inside.',
  sources: ['https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT'],
  by: 'matrixlolz',

  read(f, show) {
    let end = f.size - 22
    const lowest = Math.max(0, f.size - 22 - 65_535)
    while (end >= lowest && !f.next([0x50, 0x4b, 0x05, 0x06], end)) end--
    if (end < lowest) f.stop('The table of contents at the end is missing. The file is probably cut off, for example by a download that stopped too early.')

    const { count, table } = f.at(end, () => f.group('End of the archive', 'Programs start reading here.', () => {
      f.expect('Signature', [0x50, 0x4b, 5, 6], 'PK, for Phil Katz, who invented the format.')
      f.u16('Number of this disk', 'From the days when a zip could span several floppy disks.')
      f.u16('Disk with the table of contents')
      f.u16('Files on this disk')
      const count = f.u16('Files')
      f.u32('Length of the table of contents')
      const table = f.u32('Where the table of contents is')
      const length = f.u16('Length of the comment')
      show.fact('Comment', length ? f.text('Comment', Math.min(length, f.left)) : '')
      return { count, table }
    }))
    if (table === 0xffffffff || count === 0xffff) f.stop('This is a very big zip (the ZIP64 kind), which this reader can’t open yet.')

    const files = f.at(table, () => f.repeat('Entry in the table of contents', count, (_, node) => {
      f.expect('Signature', [0x50, 0x4b, 1, 2])
      f.u8('Made by version')
      f.pick('Made on', 1, { 0: 'Windows or DOS', 3: 'Unix or Linux', 10: 'Windows', 19: 'macOS' })
      f.u16('Version needed', '20 means 2.0.')
      const marks = f.flags('Marks', 2, MARKS)
      const way = f.pick('Way of packing', 2, WAYS)
      const changed = f.date('Changed', 'dos', 'In the time zone of the computer that made the zip. Zip can’t count odd seconds.')
      f.u32('Checksum')
      const packed = f.u32('Packed size')
      const size = f.u32('Real size')
      const [name, extra, comment] = [f.u16('Length of the name'), f.u16('Length of the extra data'), f.u16('Length of the comment')]
      f.u16('Disk it starts on')
      f.u16('Inside marks')
      f.u32('Outside marks', 'Rights and whether it is a folder.')
      const where = f.u32('Where the file is')
      const path = f.text('Name', name, undefined, { as: marks.includes('names in UTF-8') ? 'utf8' : 'dos' })
      if (extra) f.bytes('Extra data', extra)
      if (comment) f.text('Comment', comment)
      node.value = path
      return { path, way, changed, packed, size, where, locked: marks.includes('locked with a password') }
    }))

    let room = 40_000_000
    for (const file of files) {
      f.at(file.where, () => f.group('File', (node) => {
        node.value = file.path
        f.expect('Signature', [0x50, 0x4b, 3, 4])
        f.u16('Version needed')
        f.flags('Marks', 2, MARKS)
        f.pick('Way of packing', 2, WAYS)
        f.date('Changed', 'dos')
        f.u32('Checksum')
        f.u32('Packed size')
        f.u32('Real size')
        const name = f.u16('Length of the name'), extra = f.u16('Length of the extra data')
        f.text('Name', name)
        if (extra) f.bytes('Extra data', extra)
        const packed = f.bytes('Contents', file.packed, WAYS[file.way])
        if (f.next([0x50, 0x4b, 7, 8])) f.bytes('Checksum and sizes, once more', Math.min(16, f.left))
        if (!file.locked && file.size > 0 && file.size <= room && (file.way === 0 || file.way === 8)) {
          room -= file.size
          show.file(file.path, file.way ? f.unpack('deflate', packed) : packed, file.path.includes('/') ? `from ${file.path.replace(/[^/]*$/, '')}` : '')
        }
      }))
    }

    const really = REALLY.find(([want]) => files.some((x) => want.test(x.path)))
    show.fact('Really', really?.[1], { first: true })
    show.fact('Files', files.filter((x) => !x.path.endsWith('/')).length, { first: true })
    if (files.some((x) => x.locked)) show.fact('Locked', 'Some files need a password. Their names can be read without it, as you see.')
    show.table('Files', ['Name', 'Size', 'Packed to', 'Changed'], files.map((x) => [x.path, x.size, x.size ? `${Math.round((x.packed / x.size) * 100)}%` : '', x.changed]))
  },

  samples: [
    {
      name: 'recipes.zip',
      about: 'Made for this page with Python.',
      expect: ['Comment: Two recipes', 'recipes/pancakes.txt | 288', 'lemonade.txt (22 bytes)'],
      data: `gz:
H4sIAAAAAAACAwvwZmYRYQCBo8kLYxiQAAcDA0NRanJmQWqxfgBUFQdYleWZSClNBgYGBUYGBhEkVQWJecmJ2anFeiUVJcWnT+rrXgo8cfbMyWuBHr7++tcC
PUI0TpzxPhdwwj9Yw++M5sXHRdIHsxgCUBxQwjavT4yBgQGEkY3OSc3Nz0tMSQUZ7QNiF+solCeWpBbpKBSXpicW6XGhmvM58pKyDAMDAwhzg81JTFHIBWt3
LUstqizJyMxLV8hILUpVyCxWyE1MSVUoLQAZwsgkwow7PGCggZEBJXRgurCHD0KXGo7QQrcXPRgQJjTiCBR0E9ADAGHCSdTgCPBmZQNJsDCwMHxmYGDgYwRp
CCnPV4BaAwAsuhvsIgIAAA==`,
    },
    {
      name: 'letter.docx',
      about: 'Made for this page with Python. Too empty for Word, but enough to be recognised.',
      expect: ['Really: a Word document (.docx)', 'document.xml (65 bytes)'],
      data: `gz:
H4sIAAAAAAACAwvwZmYRYWBg4GA4mrww5riMuA0XmMfAIMzAwBDtnJ9XkppXEh9SWZBaHKtXkZuzmXOljofute3MDAEoWnf3MIuaMzAwODIwMAgyMDCU5xel
6KfkJ5fmpuaVgDVqbvc66a931ves9sbNmtu1Nn72OHvyZLiH9qnzoSfOaJ/z8Qz1COE4r+8V6HH6jOfWi+yajBMLfBkCvBmZRJhxOxEGGhgZsDsY3QB0hyIM
sMbm7ABvVjaQNBMDE0MDAwPDQrBiAIFu2iY3AQAA`,
    },
  ],
}
