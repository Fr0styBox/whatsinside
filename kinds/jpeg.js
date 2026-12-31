import { readExif } from '../helpers/exif.js'

const MARKS = { 0xc0: 'Size (plain)', 0xc1: 'Size (extended)', 0xc2: 'Size (appears step by step)', 0xc4: 'Letters for packing (Huffman table)', 0xdb: 'Quality table', 0xdd: 'Restart distance', 0xda: 'Start of the picture', 0xfe: 'Comment', 0xee: 'Adobe note', 0xe2: 'Colour profile or more', 0xed: 'Photoshop notes' }

export default {
  name: 'JPEG photo',
  names: ['*.jpg', '*.jpeg', '*.jfif'],
  starts: 'FF D8 FF',
  shelf: 'Pictures',
  story: 'The format of nearly every photo. Besides the picture, it often holds a note from the camera or phone: which one it was, the moment, and sometimes the exact place on the map.',
  tip: 'Before you give a photo to strangers, look whether it says where it was taken. Most phones can leave the place out when you share.',
  sources: ['https://www.w3.org/Graphics/JPEG/itu-t81.pdf', 'https://exiftool.org/TagNames/EXIF.html'],
  preview: 'image/jpeg',
  by: 'matrixlolz',

  read(f, show) {
    f.big()
    f.expect('Start', [0xff, 0xd8])
    while (f.left >= 2) {
      if (f.next([0xff, 0xd9])) { f.expect('End', [0xff, 0xd9]); break }
      const mark = f.group('Part', (node) => {
        f.u8('Mark', 'Every part starts with FF.')
        while (f.next([0xff])) f.skip(1)
        const mark = f.u8('Which part')
        node.value = MARKS[mark] || (mark >= 0xe0 && mark <= 0xef ? `Note ${mark - 0xe0}` : `Part ${mark.toString(16)}`)
        if (mark === 1 || (mark >= 0xd0 && mark <= 0xd7)) return mark
        const end = f.pos + f.u16('Length')
        if (mark === 0xe0 && f.next('JFIF\0')) {
          node.value = 'JFIF note'
          f.expect('Name', 'JFIF\0')
          f.u8('Version')
          f.u8('Small version')
          f.pick('Dots counted in', 1, { 0: 'only the shape of a dot', 1: 'dots per inch', 2: 'dots per centimetre' })
          f.u16('Dots across')
          f.u16('Dots down')
        } else if (mark === 0xe1 && f.next('Exif\0\0')) {
          node.value = 'Exif, the note of the camera'
          f.expect('Name', 'Exif\0\0')
          readExif(f, end - f.pos, show)
        } else if (mark === 0xe1 && f.next('http://ns.adobe.com/xap/')) {
          node.value = 'XMP, notes of picture programs'
          f.textz('Name')
          show.words('Notes of picture programs (XMP)', f.text('Notes', end - f.pos).trim())
        } else if (mark === 0xfe) show.words('Comment', f.text('Comment', end - f.pos))
        else if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) {
          f.u8('Bits for each colour')
          const height = f.u16('Height'), width = f.u16('Width')
          const colours = f.u8('Number of colours')
          show.fact('Size', `${width} × ${height}${width * height >= 1e6 ? `, ${((width * height) / 1e6).toFixed(1)} million dots` : ''}`)
          show.fact('Colours', { 1: 'only grey', 3: 'colour', 4: 'for print (CMYK)' }[colours])
          f.bytes('How the colours are stored', end - f.pos)
        }
        if (f.pos < end) f.bytes('Contents', end - f.pos)
        f.pos = end
        return mark
      })
      if (mark === 0xda) {
        let end = f.pos
        const d = f.peek(f.left)
        const from = f.pos
        for (let i = 0; i < d.length; i++) {
          if (d[i] === 0xff && d[i + 1] !== 0 && !(d[i + 1] >= 0xd0 && d[i + 1] <= 0xd7) && d[i + 1] !== 0xff) { end = from + i; break }
          end = from + i + 1
        }
        f.bytes('The picture itself', end - f.pos, 'Packed. Each square of 8 × 8 dots is stored as waves.')
      }
    }
    if (f.left) {
      show.fact('After the picture', `There are ${f.left.toLocaleString('en')} more bytes after the end. Phones hide short videos or a second picture there.`)
      show.file('after-the-picture.bin', f.unknown(f.left), 'What comes after the picture')
    }
  },

  samples: [
    {
      name: 'boat.jpg',
      about: 'Drawn for this page. The camera doesn’t exist, and nobody was at that place.',
      expect: ['Taken with: Example Pocket 3', 'Settings: 1/250 s, f/2.8, ISO 100, 24 mm', '-48.87667, -123.39333'],
      data: `gz:
H4sIAAAAAAACA52RezTUaRjHn99cXMa6jDFRq21M4zrIDIMmh0Xj1koGQ+q0TYyMxWCGXJJNFFpbiGiTKF2skiJEqcFSW20uJdq2JF20HVqlWM1vz0zYzp7+
2N3nnPd9Ps9znvN93u950bvoQ9DycvN0AwQBQAABQIcQCSdRGAbg7Q1mAKACSogmYBQEwEO0FEwEgA0IQ8EkAIhBmArWAYCMXULAgVwPoDjLcI4RJQAATiI/
KiZSMJcpa0Qh3wgkFGuALeF8iVgYLRaGCijiD0PAtGLasq3s2FY2FIY9m8lkWzMA8OkHAD+rP5heOs+PsowBq+BQgL3Y+feM5hPmZ2TwIeQ8DQAaAID/5BYA
PcUcDhCFEsZP3sMolLAAiAN82IAJlPdx833/2Q1Ws1tsZjNtNqfMZt2P+6gMnNeIhNESympBlMicIgkXUGIi+SECijBaUYgFfIoknC+hCMWUsPg4SbhALKGE
xYmiKPzoJEokPzoUvQeuoK5KUCOoqKsR1DQ01DVJFDJJW5tkrP+FLsXSlGFlaWphbs32crS2dbMzt/gy0Nntq9VcPy7TMZgfvGajly/XRy6CaGhokIgkIzLZ
yIdlwfL5z4FeBqIKeMBGLEIFDBHBEhG0HZYAIHhEETD3CRgsDq+krKJKUEPboV4LMAgWi8Fh8XgcDgBJRTBYwBHx2gYMZyWSL1+ZGqvD3J5XrrLUpfYKmds9
TrPeFJeuSligq7dwkaGRsYmpmQ3L1s5+Odt1JcfN3cPTy88/gBcYtDY4JFQQtjlcGCGWxCdsSUxK3pGRuXNXVnZOfsG+wqL9xSUHKo4crTx2/MTJqrPn6urP
NzQ2XZC2tXf81Nl19VpPb9/tO/13BwaHHg0/Hnny9Nnz0Vd/TLx+M/n23dS03BcCWGQuPumLCBgEg8NhccpyXwhmi3yAiMMbMJS0nX2V+bEkKnO7io5LXnnt
FdWl1txx8qa4bsICms2Q4Su5NYWzf2cs/X85mzf2t69B+AyLAIaIJYITvDhRkTNq75JjchiTY9Y/0NJsnM+Zusk41EYtSDA1ulbny2G65OfQO6+LAzLyj+vd
Ly3euqx+/Y0BNY6hRcLD2tiOnsk83tgoP7ig0pKn48uJL8Hr+J+/VTKidrP7bdZLz2Z1ejN1HV3EaLmq+3ix9a+3mx+8e53WNtU3Wu5vNg6XTyxLG+5GQfNp
kFjsudih5Uy4NH14a8/Kx9G8FakdQdXCbF1trRjXsqfBvN7sXvs2jYqmmMRLSWy/+1FPRN9J4zj+O39Jo0aYCun6nWZBTWZ5hSVFS8i/76cHOq/ikO+lS91V
Vw10PGg9mRlxurqp2JfDKvFVa8YHLKQdBHp1V7JBnnQZN3adVrtBFnXi++N3ak+xcs1g1QaX9dMeLdvqQ2Tai+mybUMotO6WsTJGUom9qx0unOMevojCHvcZ
p1IuChm7vFAoa0wbe4RCLif29PP8y10Ne9Nj7wS8me7jROwuut5WJnOkoZCIAtvjaPhBtj5xuptWVEM/03qujeH0ItMuvuY9zhyFsfEaQlDy6JF9gX6DucmW
BGaqelbo2hCNi9N7XLk87/obddqbX04KfHBJ0tOn3hc0rmxpCAv5Flfl6VSa8i757EHdOt7mzKyKcrurVebdHPItsX7DDG1/68S1B7Ipp2H3jzioL9CHlqI3
wVxxhlZ4zKPHqtNQa6NmZeCPhSQX1S77yY6Yfqnt1MlDRZ8vyh+pkoXq+P/m/ufXlV/IL/F7Xo2oa3T6peaTmYXqZLs8Wf9zd8V1O2JyZseLOqcfxkNZR46t
P19mUELNHlkKjcai3gPVefjlxo6FhvH88ZZLr9/a1yZ2sH72fhaJgtQzBQWHUyiMFchs0j6uWLmchDj32ivXpTkmVTSTihz450EH/gKtWEjm6gYAAA==`,
    },
  ],
}
