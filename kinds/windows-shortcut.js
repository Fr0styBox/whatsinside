const DRIVE = { 0: 'unknown', 1: 'no such drive', 2: 'a USB stick or floppy disk', 3: 'a hard disk', 4: 'a network drive', 5: 'a CD or DVD', 6: 'memory' }
const EXTRA = { 0xa0000001: 'Path with variables', 0xa0000002: 'Look of the console window', 0xa0000003: 'Computer it was made on', 0xa0000004: 'Language of the console', 0xa0000005: 'Special folder', 0xa0000006: 'Installer', 0xa0000007: 'Icon path with variables', 0xa0000008: 'Compatibility', 0xa0000009: 'Properties', 0xa000000b: 'Known folder', 0xa000000c: 'Place in the shell' }

export default {
  name: 'Windows shortcut',
  names: ['*.lnk'],
  starts: '4C 00 00 00 01 14 02 00 00 00 00 00 C0 00 00 00 00 00 00 46',
  shelf: 'Windows',
  story: 'The little arrow icons on a Windows desktop. A shortcut is not the program or the document itself, only a note that says where it is. If somebody sends you just the shortcut, you don’t have their file. Shortcuts are also a favourite trick for sneaking commands onto a computer, so it is good to look before you click.',
  tip: 'Look at “Points to” and “Runs with”. A document has no reason to start powershell, cmd or mshta.',
  sources: ['https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-shllink/'],
  by: 'matrixlolz',

  read(f, show) {
    const has = f.group('Header', () => {
      f.u32('Length of the header')
      f.bytes('Class number', 16, 'The same in every shortcut.')
      const has = f.flags('What follows', 4, { 0x1: 'item list', 0x2: 'location', 0x4: 'description', 0x8: 'relative path', 0x10: 'start folder', 0x20: 'arguments', 0x40: 'icon', 0x80: 'two bytes for each letter', 0x200: 'path with variables', 0x1000: 'separate window', 0x2000: 'run as administrator', 0x4000: 'icon path with variables', 0x80000: 'no tracking' })
      f.flags('The target is', 4, { 0x1: 'read-only', 0x2: 'hidden', 0x4: 'a system file', 0x10: 'a folder', 0x20: 'changed since the last backup', 0x80: 'normal', 0x800: 'squeezed', 0x4000: 'encrypted' })
      show.fact('Target made', f.date('Target made', 'windows'))
      f.date('Target last opened', 'windows')
      show.fact('Target changed', f.date('Target changed', 'windows'))
      const size = f.u32('Size of the target')
      if (size) show.fact('Size of the target', `${size.toLocaleString('en')} bytes`)
      f.i32('Which icon', 'A program can hold several icons.')
      const opens = f.pick('Window', 4, { 1: 'normal', 3: 'as big as the screen', 7: 'small, down in the bar' })
      if (opens === 7) show.fact('Opens', 'as a small window in the bar, where you don’t see it')
      const key = f.u8('Key'), extra = f.flags('Keys to hold', 1, { 1: 'Shift', 2: 'Ctrl', 4: 'Alt' })
      if (key) show.fact('Keyboard shortcut', [...extra, key >= 0x70 && key <= 0x87 ? `F${key - 0x6f}` : String.fromCharCode(key)].join(' + '))
      f.skip(10, 'Reserved')
      return new Set(has)
    })

    if (has.has('item list')) f.group('Item list', 'The way to the target, folder by folder, the way the desktop sees it.', () => {
      const end = f.pos + 2 + f.u16('Length')
      while (f.pos < end) {
        const length = f.u16('Length of the step')
        if (length < 2) break
        f.bytes('Step', length - 2)
      }
    })

    let path = ''
    if (has.has('location')) f.group('Location', () => {
      const start = f.pos
      const length = f.u32('Length')
      const header = f.u32('Length of its header')
      const parts = f.flags('What is known', 4, { 1: 'a drive', 2: 'a network share' })
      const drive = f.u32('Where the drive is described')
      const local = f.u32('Where the path is')
      const network = f.u32('Where the share is described')
      const rest = f.u32('Where the end of the path is')
      const wide = header >= 0x24 ? [f.u32('Where the long path is'), f.u32('Where the end of the long path is')] : []
      if (parts.includes('a drive')) {
        f.at(start + drive, () => f.group('Drive', () => {
          const from = f.pos
          f.u32('Length')
          show.fact('Target is on', DRIVE[f.pick('Kind of drive', 4, DRIVE)])
          const serial = f.u32('Serial number')
          const label = f.u32('Where the label is')
          show.fact('Drive number', serial.toString(16).toUpperCase().padStart(8, '0').replace(/(....)/, '$1-'))
          if (label === 0x14) f.at(from + f.u32('Where the long label is'), () => show.fact('Drive name', f.textz('Label', undefined, { as: 'utf16' })))
          else f.at(from + label, () => show.fact('Drive name', f.textz('Label', undefined, { as: 'latin1' })))
        }))
        path = f.at(start + local, () => f.textz('Path', undefined, { as: 'latin1' }))
      }
      if (parts.includes('a network share')) f.at(start + network, () => f.group('Network share', () => {
        const from = f.pos
        f.u32('Length')
        f.flags('What is known', 4, { 1: 'a drive letter', 2: 'the kind of network' })
        const name = f.u32('Where the name is')
        f.u32('Where the drive letter is')
        f.u32('Kind of network')
        path = f.at(from + name, () => f.textz('Name', undefined, { as: 'latin1' })) + '\\'
      }))
      path += f.at(start + rest, () => f.textz('End of the path', undefined, { as: 'latin1' }))
      if (wide[0]) path = f.at(start + wide[0], () => f.textz('Long path', undefined, { as: 'utf16' })) + (wide[1] ? f.at(start + wide[1], () => f.textz('End of the long path', undefined, { as: 'utf16' })) : '')
      f.pos = start + length
    })

    const as = has.has('two bytes for each letter') ? 'utf16' : 'latin1'
    const words = {}
    for (const part of ['description', 'relative path', 'start folder', 'arguments', 'icon']) {
      if (has.has(part)) words[part] = f.group(part[0].toUpperCase() + part.slice(1), () => f.text('Words', f.u16('Length', 'In letters.') * (as === 'utf16' ? 2 : 1), undefined, { as }))
    }

    while (f.left >= 4) {
      const length = f.peek(4).reduceRight((n, b) => n * 256 + b, 0)
      if (length < 4) { f.u32('End'); break }
      f.group('Extra', (node) => {
        const end = f.pos + f.u32('Length')
        const kind = f.u32('Kind')
        node.value = EXTRA[kind] || 'Something else'
        if (kind === 0xa0000003) {
          f.u32('Length of the rest')
          f.u32('Version')
          show.fact('Made on the computer', f.text('Name of the computer', 16, undefined, { as: 'latin1' }))
          f.bytes('Number of the disk and the file', 32)
          f.bytes('The same, from when the target was new', 32, 'The end of it is often the network card number of the computer.')
        } else if (kind === 0xa0000001 || kind === 0xa0000007) {
          f.text('Path', 260, undefined, { as: 'latin1' })
          const long = f.text('Path, long letters', 520, undefined, { as: 'utf16' })
          if (kind === 0xa0000001) path ||= long
        } else if (kind === 0xa0000005) { f.u32('Folder number'); f.u32('Place in the item list') }
        else if (kind === 0xa0000004) f.u32('Code page')
        if (f.pos < end) f.bytes(EXTRA[kind] || 'Contents', end - f.pos)
      })
    }

    show.fact('Points to', path || words['relative path'] || 'a place that is only written in the item list', { first: true })
    show.fact('Runs with', words.arguments)
    show.fact('Starts in', words['start folder'])
    show.fact('Description', words.description)
    show.fact('Relative path', words['relative path'])
    show.fact('Icon from', words.icon)
    if (has.has('run as administrator')) show.fact('Careful', 'It asks to run as administrator.')
    if (/powershell|mshta|cmd(\.exe)?$|wscript|cscript|rundll32|regsvr32/i.test(path)) show.fact('Careful', 'It starts a tool that can run commands. Only click it when you know who made it.')
  },

  samples: [
    {
      name: 'Tide Pool.lnk',
      about: 'Made by hand for this page. The game doesn’t exist.',
      expect: ['Points to: C:\\Games\\Tide Pool\\tidepool.exe', 'Runs with: --window --level 3', 'Drive number: 5C3A-19F0', 'Made on the computer: sams-laptop'],
      data: `gz:
H4sIAAAAAAACA42RTy8DURTFf1PUf6qqVUVfLEmnDbvZSUM3REMXFm9hdF5kkhlvYop+DysLiVj5GJY2EkuLLqytfAPMdGIlqbO4991zzz3Ju3cPMHIpIjzF
kd0vQESv15e7x72ewfNtcHjTM1iv3cd1MBELjR9JM80vquQoN98PXsWH5WYe3sbYqNXuilTrluQvHAHLiVGUNxP+EMgDQ8Bn0ZIZoLG9v3NE3ZIN21ehbLmO
Ek2tPdlxHRVo7Zmqq6DANoI2Nh4+gjNsfBQCm1M0l3Ti/kVch6xhYiKT2EjUIZIWLk482USj8ZB0Ei5IGBNFF0WWOtbA+SwVKlzjco6D5hoRMx6KKxQegi1K
//KSv38wcWmjOekv7P44WWJo+2HFs4OODvrXSg0Nj6RHx8YnJqemZ2Yzc9n53EK+sFhcKi2vrJbFoH7k8Q2NHA64LgIAAA==`,
    },
  ],
}
