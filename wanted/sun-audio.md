# Sun and NeXT sound (.au, .snd)

The sound of the early internet. Sun and NeXT computers used `.au` in the 1980s and 1990s, and old Java programs still do. Most players of today don’t open it any more.

**What people would like to see:** how long it is and how good, the note that some files carry, and of course the sound itself, ready to play.

## How the file is built

All numbers have the big end first (`f.big()`).

| Bytes | What it is |
|---|---|
| 4 | `.snd` |
| 4 | where the sound starts, 24 or more |
| 4 | length of the sound in bytes. `FFFFFFFF` means nobody knew |
| 4 | how it is stored: 1 is 8 bit µ-law, 2 is 8 bit, 3 is 16 bit |
| 4 | steps in a second, like 8000 |
| 4 | channels: 1 is mono, 2 is stereo |
| up to the start of the sound | a note, filled up with zeros |

The whole description: [en.wikipedia.org](https://en.wikipedia.org/wiki/Au_file_format)

## Good to know

- `show.sound('Listen', { rate, samples })` wants numbers from -1 to 1. A 16 bit number divided by 32768 gives exactly that.
- The sample is µ-law, the way telephones store sound. One byte `b` becomes a number like this: `b = ~b & 255`, then `n = (((b & 15) << 3) + 132) << ((b >> 4) & 7)`, and the answer is `(b & 128 ? 132 - n : n - 132) / 32768`.
- For stereo, playing the left side is enough: take every second number.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Sun or NeXT sound (AU)',
  names: ['*.au', '*.snd'],
  starts: '2E 73 6E 64',
  shelf: 'Music',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://en.wikipedia.org/wiki/Au_file_format'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.big().expect('Signature', '.snd')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'drop.au',
      about: 'A falling tone, worked out with a few lines of Python for this page.',
      expect: ['0.2 seconds', '(sound)'],
      data: `base64:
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
/xsGkQtfC5U=`,
    },
  ],
}
```
