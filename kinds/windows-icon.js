export default {
  name: 'Windows icon or mouse pointer',
  names: ['*.ico', '*.cur'],
  starts: ['00 00 01 00 ?? 00', '00 00 02 00 ?? 00'],
  shelf: 'Pictures',
  story: 'The little pictures on the desktop and in browser tabs. One file holds the same picture in several sizes, and Windows takes the one that fits best. A .cur is the same thing for a mouse pointer, with one dot marked as the tip.',
  tip: 'Save the size you need below.',
  sources: ['https://learn.microsoft.com/en-us/previous-versions/ms997538(v=msdn.10)', 'https://en.wikipedia.org/wiki/ICO_(file_format)'],
  preview: 'image/x-icon',
  by: 'matrixlolz',

  spot: (f) => f.u16(4) > 0 && f.u16(4) < 200 && f.u8(9) === 0 && f.u32(18) >= 6 + f.u16(4) * 16 && f.u32(18) < f.size,

  read(f, show) {
    const { pointer, count } = f.group('Header', () => {
      f.skip(2, 'Always zero')
      return { pointer: f.pick('Kind', 2, { 1: 'icon', 2: 'mouse pointer' }) === 2, count: f.u16('Pictures') }
    })
    const list = f.repeat('Entry', count, (_, node) => {
      const width = f.u8('Width', 'Zero means 256.') || 256, height = f.u8('Height', 'Zero means 256.') || 256
      f.u8('Colours', 'Zero means 256 or more.')
      f.skip(1, 'Reserved')
      const a = f.u16(pointer ? 'Tip, from the left' : 'Layers'), b = f.u16(pointer ? 'Tip, from the top' : 'Bits for each dot')
      const length = f.u32('Length'), where = f.u32('Where')
      node.value = `${width} × ${height}`
      return { width, height, tip: pointer ? `${a}, ${b}` : '', length, where }
    })
    const rows = list.map((x) => f.at(x.where, () => f.group(`Picture ${x.width} × ${x.height}`, () => {
      if (f.next([0x89, 0x50, 0x4e, 0x47])) {
        show.file(`${x.width}x${x.height}.png`, f.bytes('A whole PNG picture', x.length), 'Picture')
        return [`${x.width} × ${x.height}`, 'PNG', x.length, x.tip]
      }
      const bits = bitmap(f, show, x)
      return [`${x.width} × ${x.height}`, `${bits} bits for each dot`, x.length, x.tip]
    })))
    show.fact('Sizes', rows.map((r) => r[0]).join(', '), { first: true })
    show.table('Sizes', ['Size', 'Stored as', 'Bytes', ...(pointer ? ['Tip'] : [])], rows.map((r) => (pointer ? r : r.slice(0, 3))))
  },

  samples: [
    {
      name: 'crab.ico',
      about: 'Drawn for this page.',
      expect: ['32 × 32 | 32 bits for each dot', '16 × 16 (picture, 16 × 16)'],
      data: `gz:
H4sIAAAAAAACA+1UTW8SURS9AxNXWKc1JH7wMWJj4NW0Mf0B46Zhxhrqhp9hXLkeE3cV5X90Z+i+G9ddkfAxGuPCha2mQFuDtfGZ8xhgZgQZChRN5iaXuXPv
Offcx7z3iCQKkaIQEamUlonuIVLtd4UoJxOliUgRGSJJ/BKRTPRuoeOjjUtu92tc0rQ92Zvt5Eb16deZVo4s6/UFOOJBmIFczZQzxocXzLAOmFFrdtw6QA61
wT3sNWp7MjOs3bUnTc4Mi68Y74UjtnO71FuHswcPsXz5Skavvl3NHXKWrbSZXv3l8myljRowwILjnCWx+Wnx/qOPnOn1sw6nxt2OXP0MGGB73DwPI8rTTjij
V0urua+c6dY502sOfcTWOWrAACvoNvf688rV5ad1sSuYXiutGB393vpFLHIlYIAFB3F8u7UVf3N6GH/9/ShW/JklovCd1INjtrHfYrrVEL6x30IONWCAFRxw
C8c8UTjhyWKbxwonjbtbL+PJm4ufk2vP1O73R4wcasAACw64ff4PHiucHqUemwn1VrS8tES9XY4YOdSAAbbHt+dPFNvfbr9qbhKZodT6+jU8+9+5nwMG2O78
6B81y5Go+SXi94QAC454Mbv7wBUP2uPSUDznknDfR7SPT9t3xEPnPaGMc08EFlhgXvvz/nb7vHRnOce42tOc4aLa05hhUu1JZpiW9kVnCPTnqz/v/fcvnL/L
vH/i2w3udG9djd3g8FGaXdw4/b21QZhJ9P/Wf1jNO8OwdQ37n0Zp+/VAf7b6fvffJOan/6y0L6t/YIH9j/YbsnODc3YUAAA=`,
    },
    {
      name: 'crab.cur',
      about: 'Drawn for this page.',
      expect: ['16 × 16 | 32 bits for each dot | 1064 | 1, 2', 'Tip'],
      data: `gz:
H4sIAAAAAAACA2NgYGJgZBAQYGBgZGBi0GBhYBBjYGDQYGBgEGBgYFBgAImDSAYGBhYGhiN8EDzcgZbHzf/ImFx9pJhDSC8hMwZaP7n+l+368B+EYXwFGQkM
fSAxbOphbGQxZLXIZmJTT6l+bO4nBEhVP5gBAGa5Azk+BAAA`,
    },
  ],
}

/** A bitmap without its file header, upside down, followed by a mask of one bit for each dot. */
function bitmap(f, show, { width, height, length }) {
  const end = f.pos + length
  const header = f.u32('Length of the header')
  f.i32('Width')
  f.i32('Height', 'Twice the real height, because the mask counts too.')
  f.u16('Layers')
  const bits = f.u16('Bits for each dot')
  const packing = f.u32('Way of packing')
  f.bytes('Rest of the header', header - 20)
  if (packing !== 0 || ![1, 4, 8, 24, 32].includes(bits)) { f.unknown(end - f.pos); return bits }
  const colours = bits <= 8 ? f.bytes('List of colours', 4 << bits, 'Blue, green, red and a zero for each.') : null
  const row = Math.ceil((width * bits) / 32) * 4, maskRow = Math.ceil(width / 32) * 4
  const dots = f.bytes('Dots', row * height, 'From the bottom line to the top line.')
  const mask = f.pos + maskRow * height <= end ? f.bytes('Mask', maskRow * height, 'One bit for each dot: 1 is see-through.') : null
  if (f.pos < end) f.skip(end - f.pos)
  const pixels = new Uint8Array(width * height * 4)
  const solid = bits === 32 && dots.some((b, i) => i % 4 === 3 && b)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (height - 1 - y) * row, out = (y * width + x) * 4
      let from = dots, i
      if (bits >= 24) i = at + (x * bits) / 8
      else { from = colours; i = ((dots[at + ((x * bits) >> 3)] >> (8 - bits - ((x * bits) & 7))) & ((1 << bits) - 1)) * 4 }
      pixels.set([from[i + 2], from[i + 1], from[i]], out)
      pixels[out + 3] = solid ? from[i + 3] : mask && (mask[(height - 1 - y) * maskRow + (x >> 3)] >> (7 - (x & 7))) & 1 ? 0 : 255
    }
  }
  show.picture(`${width} × ${height}`, { width, height, pixels })
  return bits
}
