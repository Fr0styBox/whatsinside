# How to write a reader

A reader goes through a file from the first byte to the last and says what everything is. This page shows how, in about ten minutes. The [workshop](https://matrixlolz.github.io/whatsinside/workshop/) is a good place to try things while you read.

## Bytes in one minute

A file is a row of numbers from 0 to 255. Each number is a byte. Programs give them a meaning: “the first four are letters, the next two are how many players there are”. People often write bytes in hex, with two signs for each: `0A` is 10, `FF` is 255.

Numbers bigger than 255 take several bytes. On PCs the small end comes first (`2C 01` is 300), in files from old Macs, Java and networks the big end (`01 2C` is 300).

## A whole reader

```js
export default {
  name: 'High scores of Space Potato',
  names: ['*.potato'],                       // how these files are called
  starts: '53 43 4F 52',                     // their first bytes, here the letters SCOR
  shelf: 'Games',
  story: 'Space Potato writes the best players of every summer into a file like this. It lies in the folder of the game, and people trade it with their friends to see who is ahead.',
  tip: 'To see it in the game, put it into the folder “scores”.',
  sources: ['https://example.com/where-the-format-is-described'],
  by: 'your-github-name',

  read(f, show) {
    f.expect('Signature', 'SCOR')
    const count = f.u16('How many players')
    const scores = f.repeat('Player', count, () => [
      f.textz('Name'),
      f.u32('Points', 'A cow is worth 50.'),
    ])
    show.table('High scores', ['Name', 'Points'], scores)
  },

  samples: [{
    name: 'summer.potato',
    about: 'Typed by hand for this page.',
    expect: ['Ada | 900', 'Sam | 450'],
    data: `hex:
      53 43 4F 52                 // SCOR
      02 00                       // two players
      41 64 61 00  84 03 00 00    // Ada, 900
      53 61 6D 00  C2 01 00 00    // Sam, 450
    `,
  }],
}
```

`f` reads. Every call takes the next bytes, gives you their value and remembers them for the X-ray. The first thing you give it is a **label**, the last one an optional **note** for people who see this for the first time.

`show` puts things on the page. It is the part most visitors look at, so start there: what would *you* want to know about this file?

## Reading with f

| | |
|---|---|
| `f.u8(label, note)` `f.u16` `f.u24` `f.u32` `f.u64` | a whole number of 1, 2, 3, 4 or 8 bytes |
| `f.i8` `f.i16` `f.i32` `f.i64` | the same, but it can be below zero |
| `f.f32` `f.f64` | a number with a fraction |
| `f.little()` `f.big()` | which end of a number comes first, from here on. It starts with little |
| `f.text(label, length, note, { as })` | words of a fixed length. `as` is `'utf8'` (if you say nothing), `'latin1'`, `'utf16'`, `'dos'` or `'shift_jis'` |
| `f.textz(label, note, { as })` | words that end with a zero |
| `f.expect(label, 'PACK', note)` | bytes that must be there, as words or as `[0xFF, 0xD8]` |
| `f.pick(label, length, { 0: 'red', 1: 'blue' }, note)` | a number that stands for something. Gives back the number |
| `f.flags(label, length, { 1: 'hidden', 2: 'locked' }, note)` | a number whose bits are switches. Gives back the names that are on |
| `f.date(label, how, note)` | a moment. `how` is `'unix'`, `'unix64'`, `'unixms'`, `'windows'`, `'dos'`, `'mac'`, `'apple'` or `'ole'`. Gives back a Date, or null |
| `f.numbers(label, count, length, note)` | a row of numbers on one line. `length` is 1, 2, 3 or 4 bytes, or `'i8'`, `'i16'`, `'i32'`, `'f32'`, `'f64'`. Gives back a list |
| `f.bytes(label, length, note)` | a block that belongs together: a picture, packed data. Gives back the bytes |
| `f.skip(length, why)` | bytes that are there on purpose but mean nothing. Here the number comes first |
| `f.unknown(length)` | bytes nobody understands yet. They stay black |

**Order and repeats**

```js
f.group('Header', (node) => { … })             // puts what is read under one heading
f.repeat('Level', count, (i, node) => { … })   // the same thing several times, gives back a list
f.at(1024, () => { … })                        // go somewhere else, read there, come back
f.quiet('Long list', () => { … })              // reads a lot, but keeps it as one line
```

All four give back what your function gives back: `const points = f.quiet('Points', () => f.repeat(…))`. With `node.value = name` the name shows next to the heading of a group. For `f.group` and `f.quiet` a note goes before the function: `f.group('Header', 'Always 64 bytes.', () => { … })`.

**Looking around:** `f.pos` is where you are, `f.left` how much is left, `f.size` the length of the file, `f.name` its name. `f.next('RIFF')` says whether these bytes come next, and `f.peek(4)` shows the next bytes without reading them.

**When something is wrong with the file:** `f.stop('This save was made by version 1, which is not read yet.')`. What was read and shown before that stays on the page, so show things as soon as you know them. If a file ends too early, `f` does this by itself.

**Numbers in a broken file can be anything.** The check tries your reader on more than a hundred damaged copies of your sample. Reading too much is caught for you. But a loop of your own that counts to a number from the file, or a picture as wide as the file says, can go on for ever. So look first: `if (width > 10_000) f.stop('This picture is too big to draw here.')`.

**Packed data:** `f.unpack('zlib', bytes)` gives the unpacked bytes (also `'gzip'` and `'deflate'`). To read them in the same way, open them as a layer of their own:

```js
const packed = f.bytes('Packed level', length)
f.open('Level', f.unpack('zlib', packed), (g) => {
  g.u16('Width')
})
```

## Showing with show

| | |
|---|---|
| `show.fact('Points to', path)` | one line. Empty values are left out by themselves. The most useful one belongs at the top. If you learn it late, `show.fact('Points to', path, { first: true })` puts it there |
| `show.table('Files', ['Name', 'Size'], rows)` | a table, with a list for each row |
| `show.words('Message', text)` | longer text |
| `show.picture('Icon', { width, height, pixels })` | a picture. `pixels` has four bytes for each dot: red, green, blue, and 255 for solid |
| `show.sound('Sample', { rate, samples })` | a sound, with numbers from -1 to 1 |
| `show.file('photo.jpg', bytes)` | something people can save, or open here in turn |

## Being recognised

`starts` is the first bytes in hex, with `??` for “anything”. It can be a list, and `{ at: 257, bytes: '75 73 74 61 72' }` looks further inside.

Some files have no clear start. Then write a small test. It gets a simple way to look at the bytes, and says yes or no:

```js
spot: (f) => f.u8(0) === 3 && f.u16(8) < f.size,
```

Here `f` has `u8(at)`, `u16(at)`, `u32(at)`, `u16big(at)`, `u32big(at)`, `has('words', at)`, `find('words')` and `size`. If you give both `starts` and `spot`, both have to fit.

## The sample

It lives in your file as text, so that everything is in one place:

- `hex:` for small ones you type by hand, with `//` notes, as above.
- `base64:` or `gz:` for real files. The workshop makes this for you, and so does `node whatsinside.js sample file.xyz`.

`expect` is a list of things your reader has to find in it. A fact reads `Rows: 5`, a row of a table `Ada | 900`, a file `photo.jpg (49 bytes)`, a picture `Icon (picture, 32 × 32)`, a sound `Listen (sound)`. A part of it is enough: `(picture` fits any picture.

Keep it small: a few hundred bytes are plenty. Make it yourself if you can, and leave out anything private.

## What the check does

It reads your sample and looks whether everything in `expect` was found and how many bytes are explained. It makes sure that no other reader wants your file. Then it damages the sample in more than a hundred ways, because files from the internet are often cut off or broken, and your reader must say so calmly.

A few things a reader can’t do: go online, load other code, or touch the page. It only turns bytes into words.

## Help for tricky formats

If two readers need the same thing, it goes into `helpers/`:

- `helpers/cfb.js` opens the frame that old Office files, `.msi` and `Thumbs.db` share.
- `helpers/exif.js` reads what cameras write into photos.

Use one with `import { openCfb } from '../helpers/cfb.js'`. A new helper is welcome, for example for a way of packing that several formats use.

## Good habits

- Talk like a person. “Where the sound starts” beats “sampleDataOffset”.
- Tell people what a number means for them: “2,048 tokens, roughly 1,536 words”.
- If something could embarrass or harm the person who shares such a file, say so with `show.fact('Careful', …)`.
- A story behind the format is always welcome. Why is it called that? Who made it?
