// The start of a new reader, for "whatsinside new" and for the workshop on the website.
import { common } from './common.js'

const pairs = (bytes) => [...bytes].map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')
const quote = (text) => `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`

export function template({ name = 'My kind of file', by = 'your-github-name', file = 'example.xyz', bytes = new Uint8Array(0), data = 'hex: 41 42 43' } = {}) {
  const ending = file.includes('.') ? '*' + file.slice(file.lastIndexOf('.')).toLowerCase() : file
  const head = [...bytes.subarray(0, 8)]
  const letters = head.findIndex((b) => b < 0x20 || b > 0x7e)
  const count = Math.min(letters === -1 ? 4 : Math.max(letters, 4), 8, bytes.length)
  const signature = head.slice(0, count)
  const words = signature.length && signature.every((b) => b >= 0x20 && b <= 0x7e && b !== 0x27 && b !== 0x5c)
  const known = common(bytes)
  return `export default {
  name: ${quote(known ? known.name[0].toUpperCase() + known.name.slice(1) : name)},
  names: [${quote(ending)}],
  starts: ${quote(pairs(signature) || '41 42 43 44')},
  shelf: 'Other',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://example.com/the-page-that-describes-the-format'],
  by: ${quote(by)},

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.little() // or f.big(), when the big end of a number comes first

    ${words ? `f.expect('Signature', ${quote(String.fromCharCode(...signature))}, 'Every file of this kind starts like this.')` : `f.expect('Signature', [${signature.map((b) => '0x' + b.toString(16).padStart(2, '0')).join(', ')}], 'Every file of this kind starts like this.')`}
    // const count = f.u16('Number of things', 'A note for people who see this for the first time.')
    // const title = f.text('Title', 20)

    show.fact('Size', \`\${f.size.toLocaleString('en')} bytes\`)
    f.unknown(f.left)
  },

  samples: [
    {
      name: ${quote(file)},
      about: 'Who made this file, and why is it fine to share it?',
      expect: ['Size: ${bytes.length.toLocaleString('en')} bytes'],
      data: \`${data}\`,
    },
  ],
}
`
}
