export default {
  name: 'gzip packed file',
  names: ['*.gz', '*.tgz', '*.svgz'],
  starts: '1F 8B 08',
  shelf: 'Archives',
  story: 'One single file, squeezed to make it smaller. Web servers and Linux use gzip all the time. Unlike a zip, it holds just one file, so a folder is first glued together as a .tar and then squeezed: that is a .tar.gz or .tgz.',
  tip: 'Save the unpacked file below. On a computer, 7-Zip, Keka or the command gunzip do the same.',
  sources: ['https://www.rfc-editor.org/rfc/rfc1952'],
  by: 'matrixlolz',

  read(f, show) {
    const start = f.pos
    let name = f.name.replace(/\.tgz$/i, '.tar').replace(/\.svgz$/i, '.svg').replace(/\.gz$/i, '')
    f.group('Header', () => {
      f.expect('Signature', [0x1f, 0x8b])
      f.pick('Way of packing', 1, { 8: 'deflate' })
      const has = f.flags('What follows', 1, { 1: 'text', 2: 'header checksum', 4: 'extra data', 8: 'name', 16: 'comment' })
      const changed = f.date('Changed', 'unix', 'When the file inside was last changed.')
      f.u8('Effort', '2 means packed as small as possible, 4 means as fast as possible.')
      f.pick('Packed on', 1, { 0: 'Windows or DOS', 3: 'Unix or Linux', 7: 'old Mac', 10: 'Windows (NTFS)', 11: 'Windows (NTFS)', 19: 'macOS', 255: 'unknown' })
      if (has.includes('extra data')) f.bytes('Extra data', f.u16('Length of the extra data'))
      if (has.includes('name')) name = f.textz('Name', 'What the file was called before packing.', { as: 'latin1' })
      if (has.includes('comment')) show.fact('Comment', f.textz('Comment', undefined, { as: 'latin1' }))
      if (has.includes('header checksum')) f.u16('Header checksum')
      show.fact('Changed', changed)
    })

    const data = f.unpack('gzip', f.peek(f.size, start))
    if (f.left < 8) f.stop('The end of the file is missing.')
    f.bytes('Packed data', f.left - 8, `Unpacks to ${data.length.toLocaleString('en')} bytes.`)
    f.u32('Checksum', 'Worked out from the unpacked file, to notice damage.')
    f.u32('Unpacked size', 'In bytes. For files over 4 GB it starts again at zero.')

    show.fact('Unpacked size', `${data.length.toLocaleString('en')} bytes, ${(data.length / f.size).toFixed(1)} times as big as the packed file`, { first: true })
    show.file(name || 'unpacked', data, 'The file inside')
  },

  samples: [
    {
      name: 'shopping.txt.gz',
      about: 'Made for this page with Python.',
      expect: ['Changed: 2026-08-06 07:06:40', 'shopping.txt (144 bytes)'],
      data: `base64:
H4sICIAydGoC/3Nob3BwaW5nLnR4dABzTU8v5nLLyS8t4nJUyEnNzc/TUcgvUigpz+dyTsxLyUktVkgD8TNSFZITs1O5XGmsHgDZW20DkAAAAA==`,
    },
  ],
}
