import { readExif } from '../helpers/exif.js'

const PARTS = { IHDR: 'Size and colours', PLTE: 'List of colours', IDAT: 'The picture itself', IEND: 'End', tEXt: 'Words', zTXt: 'Packed words', iTXt: 'Words in any language', gAMA: 'Brightness', cHRM: 'Exact colours', sRGB: 'Standard colours', iCCP: 'Colour profile', pHYs: 'Dots per metre', tIME: 'Changed', bKGD: 'Background', tRNS: 'See-through', eXIf: 'Note of the camera', acTL: 'Animation', fcTL: 'Frame of the animation', fdAT: 'Picture of a frame', caBX: 'Where it comes from (Content Credentials)' }

export default {
  name: 'PNG picture',
  names: ['*.png', '*.apng'],
  starts: '89 50 4E 47 0D 0A 1A 0A',
  shelf: 'Pictures',
  story: 'The format of screenshots, logos and pictures with a see-through background. It can carry words along with the picture. Picture programs write their name into it, and AI picture tools often leave the whole prompt there.',
  tip: 'If the words below say more than you want to share, open the picture in an editor and export it again without the extra data.',
  sources: ['https://www.w3.org/TR/png-3/'],
  preview: 'image/png',
  by: 'matrixlolz',

  read(f, show) {
    f.big()
    f.expect('Signature', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'The odd bytes around PNG notice when a program has changed line endings and broken the file.')
    const words = (key, text) => (text.length > 80 || text.includes('\n') ? show.words(key, text) : show.fact(key, text))
    for (let last = ''; last !== 'IEND' && f.left;) {
      last = f.group('Part', (node) => {
        const length = f.u32('Length')
        const type = f.text('Kind', 4, 'A small first letter means: programs that don’t know this part can skip it.', { as: 'ascii' })
        node.value = PARTS[type] || type
        const end = f.pos + length
        if (type === 'IHDR') {
          const width = f.u32('Width'), height = f.u32('Height'), bits = f.u8('Bits for each colour')
          const colours = f.pick('Colours', 1, { 0: 'grey', 2: 'full colour', 3: 'from a list', 4: 'grey and see-through', 6: 'full colour and see-through' })
          f.u8('Way of packing')
          f.u8('Way of preparing')
          f.pick('Order of the lines', 1, { 0: 'from top to bottom', 1: 'in seven rounds, so that a rough picture shows early' })
          show.fact('Size', `${width} × ${height}`)
          show.fact('Colours', `${{ 0: 'grey', 2: 'full colour', 3: 'from a list', 4: 'grey, partly see-through', 6: 'full colour, partly see-through' }[colours]}, ${bits} bits each`)
        } else if (type === 'tEXt') words(f.textz('Name', undefined, { as: 'latin1' }), f.text('Words', end - f.pos, undefined, { as: 'latin1' }))
        else if (type === 'zTXt') {
          const key = f.textz('Name', undefined, { as: 'latin1' })
          f.u8('Way of packing')
          words(key, new TextDecoder('latin1').decode(f.unpack('zlib', f.bytes('Packed words', end - f.pos))))
        } else if (type === 'iTXt') {
          const key = f.textz('Name', undefined, { as: 'latin1' })
          const packed = f.u8('Packed?')
          f.u8('Way of packing')
          f.textz('Language')
          f.textz('Name in that language')
          words(key, packed ? new TextDecoder().decode(f.unpack('zlib', f.bytes('Packed words', end - f.pos))) : f.text('Words', end - f.pos))
        } else if (type === 'tIME' && length === 7) show.fact('Changed', new Date(Date.UTC(f.u16('Year'), f.u8('Month') - 1, f.u8('Day'), f.u8('Hour'), f.u8('Minute'), f.u8('Second'))))
        else if (type === 'pHYs' && length === 9) { f.u32('Dots across'); f.u32('Dots down'); f.pick('Counted for each', 1, { 0: 'unknown', 1: 'metre' }) }
        else if (type === 'eXIf') { readExif(f, length, show); f.pos = end }
        else if (type === 'acTL' && length === 8) { show.fact('Animation', `${f.u32('Frames')} frames`); f.u32('How often it plays', 'Zero means for ever.') }
        else if (length) f.bytes('Contents', length)
        if (f.pos < end) f.unknown(end - f.pos)
        f.pos = end
        f.u32('Checksum')
        return type
      })
    }
    if (f.left) show.file('after-the-picture.bin', f.unknown(f.left), 'More data after the end of the picture')
  },

  samples: [
    {
      name: 'boat.png',
      about: 'Drawn for this page. The prompt is made up.',
      expect: ['Size: 64 × 48', 'Title: Little boat', 'a little sailing boat, flat colours'],
      data: `base64:
iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwBAMAAABTZWEsAAAAEXRFWHRUaXRsZQBMaXR0bGUgYm9hdEypsIcAAACRdEVYdHBhcmFtZXRlcnMAYSBsaXR0bGUg
c2FpbGluZyBib2F0LCBmbGF0IGNvbG91cnMsIG1vcm5pbmcgbGlnaHQKTmVnYXRpdmUgcHJvbXB0OiBwZW9wbGUsIHdvcmRzClN0ZXBzOiAyMCwgU2FtcGxl
cjogRXVsZXIgYSwgU2VlZDogMTIzNCwgU2l6ZTogNjR4NDiolw+fAAAAJmlUWHRDb21tZW50AAAAZW4AAE1hZGUgZm9yIHdoYXRzaW5zaWRlIOKbtSoE0v0A
AAASUExURfr69ajW6P/UAPCKHStuoHg8KOCtNnkAAADBSURBVHja1ZTBDYQwDAQ3FgWQDlIMhdNRXACS7xECCK8Jj3vc8ULKeL3OGlLG8yP4ZSBnCuhxDmQC
WH9JADB7QF97mLuM8A6Rgg4AIz29h3JquQIlJRJYtF4g3mLrUYEKAJMX2GtqfFEl8KB0MmEWCwV0sDAWzM7TLATQwLrwoIsDNErg7dpbaFOCSziU0+jrbmku
7GhbT6mVAeul18YEdg9NPc0OqM9j3vcrCjvM4qyQYF/scWGu/HR3/V//ya8BHzRfK0TeAJzyAAAAAElFTkSuQmCC`,
    },
  ],
}
