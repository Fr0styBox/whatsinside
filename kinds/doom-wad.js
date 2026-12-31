const PARTS = { THINGS: 'Monsters, weapons and starting points', LINEDEFS: 'Walls', SIDEDEFS: 'What is painted on the walls', VERTEXES: 'Corners', SEGS: 'Pieces of walls', SSECTORS: 'Pieces of rooms', NODES: 'Order for drawing', SECTORS: 'Rooms: height and light', REJECT: 'Who can’t see whom', BLOCKMAP: 'What can bump into what', PLAYPAL: 'Colours', COLORMAP: 'Colours in the dark', ENDOOM: 'Goodbye screen', TEXTURE1: 'Wall pictures', PNAMES: 'Names of wall pieces', GENMIDI: 'Sounds of the instruments', DMXGUS: 'Sounds for one sound card', DEHACKED: 'Changed rules', MAPINFO: 'Names of the maps', UMAPINFO: 'Names of the maps' }
const WHO = { 1: 'Start of player 1', 3004: 'Soldier', 9: 'Sergeant', 3001: 'Imp', 3002: 'Demon', 58: 'Spectre', 3005: 'Cacodemon', 3003: 'Baron of Hell', 3006: 'Lost Soul', 16: 'Cyberdemon', 7: 'Spider Mastermind', 65: 'Heavy weapon dude', 66: 'Revenant', 67: 'Mancubus', 68: 'Arachnotron', 69: 'Hell Knight', 71: 'Pain Elemental', 64: 'Arch-vile', 2001: 'Shotgun', 82: 'Super shotgun', 2002: 'Chaingun', 2003: 'Rocket launcher', 2004: 'Plasma gun', 2005: 'Chainsaw', 2006: 'BFG 9000' }

export default {
  name: 'Doom WAD',
  names: ['*.wad'],
  starts: ['49 57 41 44', '50 57 41 44'],
  shelf: 'Games',
  story: 'WAD stands for “Where’s All the Data?”. It holds everything Doom is made of: maps, monsters, pictures, sounds and music. An IWAD is a whole game, a PWAD adds to one. Because the format was open from the first day, people have been building their own maps since 1994 and still do.',
  tip: 'To play a PWAD, open it with a modern Doom program such as GZDoom or Chocolate Doom, together with a game: Doom, Doom II or the free game Freedoom.',
  sources: ['https://doomwiki.org/wiki/WAD', 'https://www.gamers.org/dhs/helpdocs/dmsp1666.html'],
  by: 'matrixlolz',

  read(f, show) {
    const { count, table } = f.group('Header', () => {
      const type = f.text('Signature', 4, 'IWAD is a whole game, PWAD adds to one.')
      show.fact('Kind', type === 'IWAD' ? 'a whole game' : 'an add-on')
      return { count: f.u32('Parts'), table: f.u32('Where the table of contents is') }
    })
    const parts = f.at(table, () => f.repeat('Entry in the table of contents', count, (_, node) => {
      const where = f.u32('Where')
      const length = f.u32('Length', 'Zero for a mere signpost, such as the name of a map.')
      const name = f.text('Name', 8, 'Never longer than 8 letters.', { as: 'latin1' }).toUpperCase()
      node.value = name
      return { name, where, length }
    }))

    const maps = []
    parts.forEach((part, i) => {
      if (parts[i + 1]?.name === 'THINGS' || parts[i + 1]?.name === 'TEXTMAP') maps.push({ name: part.name })
      const map = maps.at(-1)
      if (!part.length) return
      f.at(part.where, () => f.group(part.name, PARTS[part.name], () => {
        if (map && part.name === 'VERTEXES' && !map.corners) map.corners = corners(f, part.length)
        else if (map && part.name === 'LINEDEFS' && !map.walls && part.length % 14 === 0) map.walls = walls(f, part.length)
        else if (map && part.name === 'THINGS' && !map.things && part.length % 10 === 0) map.things = things(f, part.length)
        else {
          const bytes = f.bytes('Contents', part.length)
          if (bytes[0] === 0x4d && bytes[1] === 0x54 && bytes[2] === 0x68) show.file(`${part.name}.mid`, bytes, 'Music')
          if (['DEHACKED', 'MAPINFO', 'UMAPINFO', 'WADINFO', 'CREDITS', 'TEXTMAP'].includes(part.name)) show.file(`${part.name}.txt`, bytes, PARTS[part.name] || 'Text')
        }
      }))
    })

    show.fact('Maps', maps.length ? maps.map((m) => m.name).slice(0, 40).join(', ') : 'none')
    for (const map of maps.slice(0, 12)) {
      if (!map.corners || !map.walls) continue
      const crowd = new Map()
      for (const t of map.things || []) if (WHO[t.what]) crowd.set(WHO[t.what], (crowd.get(WHO[t.what]) || 0) + 1)
      show.picture(`Map ${map.name}${crowd.size ? ': ' + [...crowd].filter(([who]) => !who.startsWith('Start')).slice(0, 8).map(([who, n]) => `${n} × ${who}`).join(', ') : ''}`, draw(map))
    }
    show.table('Parts', ['Name', 'What it is', 'Bytes'], parts.map((p) => [p.name, PARTS[p.name] || '', p.length]))
  },

  samples: [
    {
      name: 'tiny-house.wad',
      about: 'Drawn for this page. It has no textures, so it is only for looking at.',
      expect: ['Kind: an add-on', 'Maps: MAP01', '2 × Soldier, 1 × Shotgun, 2 × Imp', 'CREDITS.txt (92 bytes)'],
      data: `gz:
H4sIAAAAAAACA22SMU/bQBTHf2c7McQB9k7vA6SI7h2SJg61SBNkR21VsbiKq0SN7Co2gmwZ+gEYGTP0I2Rp1YGPQLeOjMz9ArTnAD0QJz3d/3f/u3fvne7w
XavjAn0LmlwACpcz1VArfnou39QH1mphXbDil+tybZ+y4runlaO0qvLV1u4Pz8Euc6zHzY3W/0nhGORiGWRhG1R5sLOKa9AGmwZtUjOohmeQx4ZBdSoPcu4Y
tMO2QdtsGbRF3SAHt6xNlX1WqOLceor1Oe++d3h+693Nr8KgfQCPVp92sXQs/l20UFgLsHWg9LMtOeOqjEuWXILdpOmUobCb+gzd3mAQAm0/6Ol0yzJpS4pJ
OpdxdpwnDRnN4pNUPs5lHKcj+ZTN5GQcF/kkzSejZFeCQsZxLmkmRXJaHM+SvCF5Jl+mSZwnkqXTuUyz7LPEhUyK3dpd4W9ah3svgDrQBYavg/5+BLqamoJe
0Pc7fjc6UvASiIJOyedK/0J464dD/70f/VbwTPt+ezgII/4oONIdhX4nGEb8BaUWSou+AgAA`,
    },
  ],
}

const corners = (f, length) => f.repeat('Corner', length / 4, () => [f.i16('Across'), f.i16('Up')])

const walls = (f, length) => f.repeat('Wall', length / 14, () => {
  const wall = { from: f.u16('From corner'), to: f.u16('To corner') }
  f.flags('Marks', 2, { 1: 'nobody walks through', 2: 'monsters stop here', 4: 'has two sides', 32: 'secret', 64: 'stops sound', 128: 'never on the map' })
  wall.does = f.u16('What it does', 'A door, a lift, the exit… Zero for a plain wall.')
  f.u16('Tag', 'Which room it moves.')
  f.u16('Right side')
  wall.back = f.u16('Left side', '65535 means there is nothing behind it.')
  return wall
})

const things = (f, length) => f.repeat('Thing', length / 10, (_, node) => {
  const x = f.i16('Across'), y = f.i16('Up')
  f.u16('Looks towards', 'In degrees. Zero is east.')
  const what = f.u16('What')
  f.flags('When', 2, { 1: 'easy', 2: 'normal', 4: 'hard', 8: 'waits in ambush', 16: 'only with several players' })
  node.value = WHO[what] || what
  return { x, y, what }
})

function draw({ corners, walls, things = [] }) {
  const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1])
  const min = (list) => list.reduce((a, b) => Math.min(a, b), Infinity), max = (list) => list.reduce((a, b) => Math.max(a, b), -Infinity)
  const left = min(xs), top = max(ys), wide = Math.max(1, max(xs) - left), high = Math.max(1, top - min(ys))
  const scale = Math.min(880 / wide, 660 / high)
  const width = Math.ceil(wide * scale) + 20, height = Math.ceil(high * scale) + 20
  const pixels = new Uint8Array(width * height * 4)
  for (let i = 0; i < pixels.length; i += 4) pixels.set([20, 24, 28, 255], i)
  const dot = (x, y, colour, size = 1) => {
    for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) if (x + dx >= 0 && x + dx < width && y + dy >= 0 && y + dy < height) pixels.set([...colour, 255], ((y + dy) * width + x + dx) * 4)
  }
  const place = ([x, y]) => [Math.round((x - left) * scale) + 10, Math.round((top - y) * scale) + 10]
  for (const wall of walls) {
    if (!corners[wall.from] || !corners[wall.to]) continue
    const [x1, y1] = place(corners[wall.from]), [x2, y2] = place(corners[wall.to])
    const colour = wall.does ? [255, 212, 0] : wall.back === 65535 ? [240, 138, 29] : [92, 104, 112]
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1)
    for (let i = 0; i <= steps; i++) dot(Math.round(x1 + ((x2 - x1) * i) / steps), Math.round(y1 + ((y2 - y1) * i) / steps), colour)
  }
  for (const t of things) { const [x, y] = place([t.x, t.y]); dot(x - 2, y - 2, t.what === 1 ? [120, 230, 140] : [90, 170, 240], t.what === 1 ? 6 : 4) }
  return { width, height, pixels }
}
