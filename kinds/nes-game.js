const MAKERS = { 0: 'NROM, no extra chip', 1: 'MMC1', 2: 'UxROM', 3: 'CNROM', 4: 'MMC3', 5: 'MMC5', 7: 'AxROM', 9: 'MMC2', 10: 'MMC4', 11: 'Color Dreams', 19: 'Namco 163', 24: 'VRC6', 66: 'GxROM', 69: 'Sunsoft FME-7', 71: 'Camerica' }

export default {
  name: 'NES game (iNES)',
  names: ['*.nes'],
  starts: '4E 45 53 1A',
  shelf: 'Games',
  story: 'The contents of a game cartridge for the Nintendo Entertainment System of 1985. The first 16 bytes were added later, for emulators. After them come the program and the drawings: every figure in the game is built from little tiles of 8 × 8 dots.',
  tip: 'People still make new games for this console, and many of them are free to share. To play one, open it in an emulator such as Mesen.',
  sources: ['https://www.nesdev.org/wiki/INES', 'https://www.nesdev.org/wiki/PPU_pattern_tables'],
  by: 'matrixlolz',

  read(f, show) {
    const { program, drawings, trainer } = f.group('Header', () => {
      f.expect('Signature', [0x4e, 0x45, 0x53, 0x1a], 'NES and the old sign for “stop here”.')
      const program = f.u8('Program size', 'In blocks of 16 KB.')
      const drawings = f.u8('Drawings size', 'In blocks of 8 KB. Zero means the game draws its tiles itself while it runs.')
      const low = f.u8('Marks', 'The right half says how the screen moves, the left half is half of the chip number.')
      const high = f.u8('More marks', 'The left half is the other half of the chip number.')
      f.bytes('Rest of the header', 8)
      const chip = (low >> 4) | (high & 0xf0)
      show.fact('Program', `${program * 16} KB`)
      show.fact('Drawings', drawings ? `${drawings * 8} KB, ${drawings * 512} tiles` : 'none in the file, the game draws them itself')
      show.fact('Chip in the cartridge', `${chip}${MAKERS[chip] ? ` (${MAKERS[chip]})` : ''}`)
      show.fact('Saves your game', low & 2 ? 'yes, with a battery' : 'no')
      show.fact('The world scrolls', low & 8 ? 'in all directions' : low & 1 ? 'sideways' : 'up and down')
      return { program, drawings, trainer: low & 4 }
    })
    if (trainer) f.bytes('Trainer', 512, 'A small extra program from the days of copying machines.')
    f.bytes('Program', program * 16384, 'Instructions for the 6502 processor.')
    if (drawings) {
      const tiles = f.bytes('Drawings', drawings * 8192, 'Each tile takes 16 bytes and has four colours.')
      show.picture('The tiles', draw(tiles.subarray(0, 8192 * 8)))
    }
    if (f.left) show.fact('Title at the end', f.text('Title', Math.min(f.left, 128), undefined, { as: 'latin1' }))
    if (f.left) f.unknown(f.left)
  },

  samples: [
    {
      name: 'five tiles.nes',
      about: 'Made by hand for this page. It has drawings, but nothing to play.',
      expect: ['Program: 16 KB', 'Chip in the cartridge: 0 (NROM, no extra chip)', 'The tiles (picture, 256 × 128)'],
      data: `gz:
H4sIAAAAAAACA+3csQnCUBQF0J9CyAgf64zxWzuxEXex+pA1LIU07hDIGIIbuMSTfMgKgnJO84p3uSPc0+G877ouba7Pe9yOuyW9AQAAAAAAAAAAAAAAAAAA
gO/rl7T0S6kRMU9Dqa92102AnHPJpUYbCBhqRC152wuIsYkY52maxzUTq/S4tL++H+sDAAAAAAAA4C98AHgjvgIQYAAA`,
    },
  ],
}

const GREYS = [[24, 28, 32], [240, 138, 29], [120, 190, 235], [250, 250, 245]]

/** 32 tiles in a row. A dot takes one bit from the first eight bytes and one from the second eight. */
function draw(tiles) {
  const count = tiles.length / 16, rows = Math.ceil(count / 32)
  const width = 256, height = rows * 8
  const pixels = new Uint8Array(width * height * 4)
  for (let t = 0; t < count; t++) {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const colour = ((tiles[t * 16 + y] >> (7 - x)) & 1) | (((tiles[t * 16 + 8 + y] >> (7 - x)) & 1) << 1)
        pixels.set([...GREYS[colour], 255], (((t >> 5) * 8 + y) * width + (t & 31) * 8 + x) * 4)
      }
    }
  }
  return { width, height, pixels }
}
