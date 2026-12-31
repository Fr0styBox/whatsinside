export default {
  name: 'PCX picture',
  names: ['*.pcx'],
  starts: ['0A 00 01', '0A 02 01', '0A 03 01', '0A 04 01', '0A 05 01'],
  shelf: 'Pictures',
  story: 'The picture format of PC Paintbrush, the drawing program many people had on their first PC. Around 1990 it was everywhere: in games, in scanners and in fax programs. Windows itself can’t open it any more.',
  tip: 'GIMP, IrfanView and XnView open it and can save it as PNG.',
  sources: ['https://en.wikipedia.org/wiki/PCX', 'https://www.fileformat.info/format/pcx/egff.htm'],
  by: 'matrixlolz',

  spot: (f) => [1, 2, 4, 8].includes(f.u8(3)) && f.u8(65) >= 1 && f.u8(65) <= 4 && f.u16(8) >= f.u16(4) && f.u16(10) >= f.u16(6),

  read(f, show) {
    const h = f.group('Header', () => {
      f.u8('Signature', 'Always 10.')
      f.pick('Version', 1, { 0: 'PC Paintbrush 2.5', 2: '2.8 with colours', 3: '2.8 without colours', 4: 'for Windows', 5: '3.0 or newer' })
      f.u8('Packed', '1 means that repeated dots are counted.')
      const bits = f.u8('Bits for each dot and layer')
      const [left, top, right, bottom] = [f.u16('Left edge'), f.u16('Top edge'), f.u16('Right edge'), f.u16('Bottom edge')]
      f.u16('Dots per inch, across')
      f.u16('Dots per inch, down')
      const colours = f.bytes('First 16 colours', 48, 'Red, green and blue for each.')
      f.skip(1, 'Reserved')
      const layers = f.u8('Layers')
      const row = f.u16('Bytes in a line')
      f.u16('Colour or grey')
      f.skip(58, 'Empty rest of the header')
      return { bits, layers, row, colours, width: right - left + 1, height: bottom - top + 1 }
    })
    const depth = h.bits * h.layers
    show.fact('Size', `${h.width} × ${h.height}`)
    show.fact('Colours', { 1: 'black and white', 4: '16 colours', 8: '256 colours', 24: '16.7 million colours' }[depth] || `${depth} bits`)
    if (h.width * h.height > 24_000_000) f.stop('This picture is too big to draw here.')

    const total = h.row * h.layers * h.height
    const dots = new Uint8Array(total)
    const packed = f.peek(f.left)
    let at = 0, used = 0
    while (at < total && used < packed.length) {
      const b = packed[used++]
      if (b >= 0xc0 && used < packed.length) { const n = b & 63; dots.fill(packed[used++], at, at + n); at += n } else dots[at++] = b
    }
    f.bytes('Dots', used, 'A byte from 192 up means: repeat the next byte that often, minus 192.')

    let list = h.colours
    if (depth === 8 && f.left >= 769) {
      if (f.left > 769) f.unknown(f.left - 769)
      f.u8('Mark', '12 means that 256 colours follow.')
      list = f.bytes('256 colours', 768, 'Red, green and blue for each.')
    }
    const pixels = new Uint8Array(h.width * h.height * 4)
    for (let y = 0; y < h.height; y++) {
      const line = y * h.row * h.layers
      for (let x = 0; x < h.width; x++) {
        const out = (y * h.width + x) * 4
        let rgb
        if (h.bits === 8 && h.layers >= 3) rgb = [dots[line + x], dots[line + h.row + x], dots[line + h.row * 2 + x]]
        else {
          let c = 0
          for (let p = 0; p < h.layers; p++) c |= ((dots[line + p * h.row + ((x * h.bits) >> 3)] >> (8 - h.bits - ((x * h.bits) & 7))) & ((1 << h.bits) - 1)) << (p * h.bits)
          rgb = depth === 1 ? [c * 255, c * 255, c * 255] : list.subarray(c * 3, c * 3 + 3)
        }
        pixels.set(rgb, out)
        pixels[out + 3] = 255
      }
    }
    show.picture('The picture', { width: h.width, height: h.height, pixels })
    if (at < total) show.fact('Careful', 'The file ends before the picture is complete, so the bottom is black.')
    if (f.left) f.unknown(f.left)
  },

  samples: [
    {
      name: 'boat.pcx',
      about: 'Drawn for this page.',
      expect: ['Size: 64 × 48', 'Colours: 256 colours', 'The picture (picture, 64 × 48)'],
      data: `gz:
H4sIAAAAAAACA+2QPUrEUBSFz8l9D0Tcgr1goQsQnMVMbe0aXIWl67jzl0le8pLM/zgOooiKjQg200QmpEjhNLbOxym+U1wO3EPLAwC4xBnaaGMX5Q7AFogW
zvE3SrKZL3aDiGsiZxiEfKAiYxQMuGKnYZ4u6POe3dqW7NW2YB9KcY2i4qrDOQdQdiSu2oxh1Vw1NOUQyq4k1f6EEZQ9WdbWlwXHjKEcyJwjOihDmbFgUlvO
FMqhTGuLZMKMHspYxvTMoHQyYsocykSKhiUsoEwlp+MISi/Z9hURP2zMmO/W0fHVJkzMi01Nap6tN948WW8y82gzk5u1zU1hVrYwpfk9R5vN9930rRzj8+b4
9Or2+uIEe/b8G34AAeWUvukEAAA=`,
    },
    {
      name: 'boat-ink.pcx',
      about: 'Drawn for this page.',
      expect: ['Colours: black and white', 'The picture (picture, 64 × 48)'],
      data: `gz:
H4sIAAAAAAACA52PwWvTYBjGv8iUsZMU+w+UCCYXvXh2jAzaeGrIp4JIEXa2N3coW3BMmLs5Eu+ODtaMrCikBQsLz6fg/oFY9KPtxZMl5jQLluaVRPC2i8/t
ffk97/s8K1cUhTHG7rHbbINtsMtEl4gpy0xhq+wO+z+dU/iZn1MweI4Esv8MIxBSTKJtLDDHDLFoIUHa726BMME4+iAWGPZwsYnZJoZNBxRh0cQYNMA3H0kX
1ArxEyQI8wZSUOsEkjeRYfQAY2SC8Ds3EWaQPmQDhDh84gjCL2SRICQ9HxMQvgRhPs5Aj4tU07/0KeKt7Y+EDBcgIYvj9AZSOMVy6mBYoA4o/IeOHKSQPV+Q
HwxyMO0XjxH3QWf4GnLnE51iCEISPBT0vgeZR5rn3pM8TBjlZXyMuAPCjzPIogJhGtSUJcGuIQPh+3Fd540u4ndX1ResjLluWjWd20tGW91dfVXpWFpVK6vc
1tZLO9W1vR3v1q594PK7xlH9ulE53LNs775Wu8G1lWrb048M7+nN0trrkm54dueR2albZsV9aZv7muqavNK23Y711nIPDtfVfb5s1sp/AFxISbFSAgAA`,
    },
  ],
}
