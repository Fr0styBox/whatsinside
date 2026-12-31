const TAGS = ['End', 'Byte', 'Short', 'Int', 'Long', 'Float', 'Double', 'Byte list', 'Words', 'List', 'Group', 'Int list', 'Long list']
const MODES = { 0: 'survival', 1: 'creative', 2: 'adventure', 3: 'spectator' }
const HARD = { 0: 'peaceful', 1: 'easy', 2: 'normal', 3: 'hard' }

function value(f, tag, label, deep) {
  if (deep > 200) f.stop('Groups are inside each other too deeply.')
  switch (tag) {
    case 1: return f.i8(label)
    case 2: return f.i16(label)
    case 3: return f.i32(label)
    case 4: { const n = f.i64(label, undefined, { exact: true }); return Number.isSafeInteger(Number(n)) ? Number(n) : n }
    case 5: return f.f32(label)
    case 6: return f.f64(label)
    case 7: return f.bytes(label, f.u32(`Length of ${label}`))
    case 8: return f.text(label, f.u16(`Length of ${label}`))
    case 9: return f.group(label, () => {
      const inner = f.pick('List of', 1, TAGS)
      const count = f.i32('How many', 'In a list, only the first entry says what kind they all are.')
      if (count > 0 && inner === 0) f.stop('A list says it is full of nothing.')
      const out = []
      for (let i = 0; i < count; i++) out.push(value(f, inner, `${i + 1}`, deep + 1))
      return out
    })
    case 10: return f.group(label, () => {
      const out = Object.create(null)
      for (;;) {
        const inner = f.pick('Kind', 1, TAGS, 'Every value says first what it is.')
        if (inner === 0) return out
        const name = f.text('Name', f.u16('Length of the name'))
        out[name] = value(f, inner, name || '(no name)', deep + 1)
      }
    })
    case 11: return f.numbers(label, f.u32(`Length of ${label}`), 4)
    case 12: return f.bytes(label, f.u32(`Length of ${label}`) * 8)
    default: return f.stop(`There is a kind of value here that Minecraft doesn't have (${tag}).`)
  }
}

function tell(v, space = '') {
  if (v instanceof Uint8Array) return `(${v.length} bytes)`
  if (Array.isArray(v)) return v.length === 0 ? '(empty)' : typeof v[0] !== 'object' ? v.slice(0, 64).join(', ') + (v.length > 64 ? ', …' : '') : v.slice(0, 500).map((x) => `\n${space}- ${tell(x, space + '  ').trimStart()}`).join('')
  if (v && typeof v === 'object') return Object.keys(v).map((k) => `\n${space}${k}: ${tell(v[k], space + '  ')}`).join('') || '(empty)'
  return String(v)
}

export default {
  name: 'Minecraft data file (NBT)',
  names: ['level.dat', 'level.dat_old', '*.nbt', '*.dat', '*.schem', '*.schematic', '*.litematic'],
  shelf: 'Games',
  story: 'Minecraft: Java Edition keeps nearly everything in this format: level.dat holds the name, the seed and the rules of a world, the files in playerdata hold what every player carries, and .nbt files hold buildings. It is a tree of names and values, squeezed with gzip.',
  tip: 'To change something, make a copy of the world first and use an NBT editor. Nothing is changed here.',
  sources: ['https://minecraft.wiki/w/NBT_format', 'https://minecraft.wiki/w/Java_Edition_level_format'],
  by: 'matrixlolz',

  // It starts with a group (10) that has a short name, and in it comes one of the twelve kinds.
  spot(f) {
    if (f.u8(0) === 0x1f && f.u8(1) === 0x8b) f = f.unpacked('gzip')
    return f.u8(0) === 10 && f.u8(1) === 0 && f.u8(2) < 40 && f.size > 6 && f.u8(3 + f.u8(2)) >= 1 && f.u8(3 + f.u8(2)) <= 12
  },

  read(f, show) {
    f.big()
    const world = (r) => {
      const first = r.pick('Kind', 1, TAGS)
      if (first !== 10) r.stop('Minecraft data starts with a group, and this doesn’t.')
      const name = r.text('Name', r.u16('Length of the name'))
      return value(r, 10, name || 'Everything', 0)
    }
    const packed = f.next([0x1f, 0x8b])
    const all = packed
      ? (() => { const bytes = f.unpack('gzip', f.peek(f.size)); f.bytes('Squeezed data', f.left, `gzip. It unpacks to ${bytes.length.toLocaleString('en')} bytes.`); return f.open('Unpacked data', bytes, (r) => world(r.big())) })()
      : world(f)

    const data = all.Data || all
    if (data.LevelName !== undefined) {
      show.fact('World', data.LevelName)
      show.fact('Made with', data.Version?.Name && `Minecraft ${data.Version.Name}`)
      const seed = data.WorldGenSettings?.seed ?? data.RandomSeed
      show.fact('Seed', seed === undefined ? undefined : String(seed))
      show.fact('Mode', MODES[data.GameType] && MODES[data.GameType] + (data.hardcore ? ', hardcore' : ''))
      show.fact('Difficulty', HARD[data.Difficulty])
      show.fact('Cheats', data.allowCommands === undefined ? undefined : data.allowCommands ? 'allowed' : 'not allowed')
      if (typeof data.LastPlayed === 'number' && data.LastPlayed > 0) show.fact('Last played', new Date(data.LastPlayed))
      if (typeof data.Time === 'number') show.fact('Played for', `${(data.Time / 72000).toFixed(1)} hours`)
      if (data.SpawnX !== undefined) show.fact('Start point', `${data.SpawnX}, ${data.SpawnY}, ${data.SpawnZ}`)
    }
    const player = data.Player || (all.Inventory && all)
    if (player) {
      if (Array.isArray(player.Pos)) show.fact('The player is at', player.Pos.map((n) => Math.round(n)).join(', '))
      if (player.XpLevel !== undefined) show.fact('Level', player.XpLevel)
      if (Array.isArray(player.Inventory) && player.Inventory.length) show.table('The player carries', ['Thing', 'How many', 'Place'], player.Inventory.map((x) => [String(x.id).replace('minecraft:', '').replaceAll('_', ' '), x.Count ?? x.count ?? 1, x.Slot]))
    }
    if (Array.isArray(all.size) && Array.isArray(all.blocks)) show.fact('Building', `${all.size.join(' × ')} blocks`)
    if (all.Width !== undefined && all.Height !== undefined) show.fact('Building', `${all.Width} × ${all.Height} × ${all.Length} blocks`)
    show.words('Everything in it', tell(all).trim())
  },

  samples: [
    {
      name: 'level.dat',
      about: 'Made by hand for this page. It is only the note of a world, not a whole one.',
      expect: ['World: Island with one tree', 'Seed: -4172144997902289642', 'cooked cod | 5 | 2'],
      data: `base64:
H4sIAAAAAAAC/0WQz2rCQBDGJ3+MSWixBSn01DyBYI+eFC2tIEVQWlsosmRHE9zshuyq5C089Fioj9FjT32GnvsIfQG7xgb3Mvuxv/nm2/EBfLB7RBEXvAGu
kN2TBKHel4xwGqxjFQWCY6AyRAvcW/04zlMEfQxwI5LRUGSo734vns3icMlUbhpwShgT665IEu0iwQZ/QKQaMpIj1Z3vP6+/bRvscZwUVmAkWwucUUrWfKJl
WoonLTqleN7tdt8+VB8wk7HgFph9bVaTLthFaKfZuG42mvpDZ48iY/QW+QiVivlc6lkSkX5dblofb8sLjThFmMwDayiko8dY7ZdtkaU9LAp83gRFtaA6SYvV
aFGtgHOHhKmoswHwwOvzFXIlstzfowbYIyYUuGDGFM6TmGOYkZlqCbKYMjE3oNIVS65O4J80DmTtSGqvMCq5q5IzD1z9yIVCLJBOQ0FLuLJP+wfXSDKQ0QEA
AA==`,
    },
  ],
}
