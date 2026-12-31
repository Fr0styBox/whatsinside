// Microsoft's "file system in a file", used by .msg, .doc, .xls, .ppt, .msi and Thumbs.db.
// openCfb(f) reads the frame and gives you every stream (a file inside) with its path.

/** @returns {{ path: string, name: string, bytes: Uint8Array, isFolder: boolean, changed: Date | null }[]} */
export function openCfb(f) {
  f.little()
  const head = f.group('Header', 'Says how big the blocks are and where the lists start.', () => {
    f.expect('Signature', [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], 'Spells “docfile0” with a little imagination: D0 CF 11 E0.')
    f.bytes('Program number', 16, 'Always zero.')
    f.u16('Small version')
    const version = f.u16('Version', '3 has blocks of 512 bytes, 4 has blocks of 4096.')
    f.u16('Byte order', 'FE FF means the small end of a number comes first.')
    const big = 1 << f.u16('Block size', 'As a power of two: 9 means 512 bytes.')
    const small = 1 << f.u16('Small block size', '6 means 64 bytes. Short streams share these small blocks.')
    if (big < 128 || big > 65536 || small > big) f.stop('The block sizes in this file make no sense.')
    f.skip(6, 'Reserved')
    f.u32('Directory blocks')
    f.u32('Block lists')
    const directory = f.u32('First directory block')
    f.u32('Change counter')
    const limit = f.u32('Small stream limit', 'Streams shorter than this live in small blocks.')
    const smallList = f.u32('First block of the small list')
    f.u32('Blocks in the small list')
    const more = f.u32('First extra list block')
    f.u32('Extra list blocks')
    const lists = f.numbers('Where the block lists are', 109)
    return { version, big, small, directory, limit, smallList, more, lists }
  })
  const place = (n) => (n + 1) * head.big
  const blocks = Math.ceil(f.size / head.big)
  const FREE = 0xfffffffa // everything from here up means "end" or "empty"

  let more = head.more
  for (let i = 0; more < FREE && i < 1000; i++) {
    f.at(place(more), () => f.group('Extra block list', () => {
      head.lists.push(...f.numbers('Where more block lists are', head.big / 4 - 1))
      more = f.u32('Next extra list')
    }))
  }
  const next = []
  head.lists.filter((n) => n < FREE).slice(0, 4000).forEach((n) => f.at(place(n), () => f.group('Block list', 'For every block, the number of the block that follows it.', () => {
    next.push(...f.numbers('Next blocks', head.big / 4))
  })))

  const chain = (first, list) => {
    const out = []
    for (let n = first; n < FREE && out.length <= blocks * 64; n = list[n] ?? 0xffffffff) out.push(n)
    if (out.length > blocks * 64) f.stop('The blocks of this file point at each other in a circle.')
    return out
  }
  const join = (parts, length) => {
    const out = new Uint8Array(Math.min(length, parts.reduce((n, p) => n + p.length, 0)))
    let at = 0
    for (const part of parts) {
      if (at >= out.length) break
      out.set(part.subarray(0, out.length - at), at)
      at += part.length
    }
    return out
  }

  const entries = []
  for (const n of chain(head.directory, next)) {
    f.at(place(n), () => {
      for (let i = 0; i < head.big / 128 && f.left >= 128; i++) {
        f.group('Directory entry', (node) => {
          const raw = f.peek(64)
          const nameLength = f.peek(2, f.pos + 64)
          const letters = Math.max(0, (nameLength[0] | (nameLength[1] << 8)) - 2)
          const name = f.text('Name', 64, undefined, { as: 'utf16' }).slice(0, letters / 2)
          f.u16('Name length', 'In bytes, with the zero at the end.')
          const type = f.pick('Type', 1, { 0: 'empty', 1: 'folder', 2: 'stream', 5: 'the root' })
          f.pick('Colour', 1, { 0: 'red', 1: 'black' }, 'The names are kept in a red-black tree, so they are found quickly.')
          const left = f.u32('Entry to the left')
          const right = f.u32('Entry to the right')
          const child = f.u32('First entry inside')
          f.bytes('Class number', 16, 'Which program made a folder.')
          f.u32('User flags')
          f.date('Made', 'windows')
          const changed = f.date('Changed', 'windows')
          const start = f.u32('First block')
          const length = f.u32('Length')
          f.u32('Length, high half')
          node.value = raw[0] < 32 ? name.slice(1) || 'empty' : name || 'empty'
          entries.push({ name, type, left, right, child, start, length, changed })
        })
      }
    })
  }
  const root = entries[0]
  if (!root || root.type !== 5) f.stop('This file has no table of contents.')

  const smallNext = []
  for (const n of chain(head.smallList, next)) f.at(place(n), () => f.group('Small block list', () => smallNext.push(...f.numbers('Next small blocks', head.big / 4))))
  const read = (first, length, label) => join(chain(first, next).map((n) => f.at(place(n), () => f.bytes(label, Math.min(head.big, f.left)))), length)
  const shared = root.start < FREE ? read(root.start, root.length, 'Small blocks') : new Uint8Array(0)

  const out = []
  const seen = new Set()
  const walk = (index, folder) => {
    if (index >= entries.length || seen.has(index)) return
    seen.add(index)
    const e = entries[index]
    walk(e.left, folder)
    const path = folder + e.name
    if (e.type === 1) {
      out.push({ path, name: e.name, isFolder: true, bytes: new Uint8Array(0), changed: e.changed })
      walk(e.child, path + '/')
    }
    if (e.type === 2) {
      const bytes = e.length >= head.limit
        ? read(e.start, e.length, `Part of ${printable(e.name)}`)
        : join(chain(e.start, smallNext).map((n) => shared.subarray(n * head.small, (n + 1) * head.small)), e.length)
      out.push({ path, name: e.name, isFolder: false, bytes, changed: e.changed })
    }
    walk(e.right, folder)
  }
  walk(root.child, '')
  return out
}

const printable = (name) => name.replace(/[\u0000-\u001f]/g, '')
