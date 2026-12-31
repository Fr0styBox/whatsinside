# Commodore 64 song (.sid)

Music from the Commodore 64, the best-selling home computer of the 1980s. A `.sid` file isn’t a recording: it holds the little program that made the sound chip sing. Fans have collected more than 50,000 of them.

**What people would like to see:** title, composer and year, how many songs are in it, and which sound chip it was written for.

## How the file is built

All numbers have the big end first (`f.big()`).

| Bytes | What it is |
|---|---|
| 4 | `PSID` or `RSID` (needs a real C64 or a very good copy) |
| 2 | version, 1 to 5 |
| 2 | where the program starts: 118 in version 1, 124 later |
| 2 | place in the memory of the C64, 0 if the program says it itself |
| 2, 2 | where the setup and the player start |
| 2 | how many songs there are |
| 2 | which one comes first |
| 4 | speed, one bit for each song |
| 32 | title |
| 32 | composer |
| 32 | year and publisher |

From version 2 on, 6 more bytes follow: 2 with marks, then 4 about the memory. In the marks, bits 2 and 3 say 1 for Europe (PAL), 2 for America (NTSC), 3 for both. Bits 4 and 5 say 1 for the old sound chip 6581, 2 for the newer 8580, 3 for both.

The whole description: [hvsc.c64.org](https://www.hvsc.c64.org/download/C64Music/DOCUMENTS/SID_file_format.txt)

## Good to know

- The words are `latin1`: `f.text('Title', 32, '', { as: 'latin1' })`. That matters for all the Swedish and German composers.
- Playing it would mean building a small C64. That is more than one reader should do, so showing what is in it is enough.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Commodore 64 song (SID)',
  names: ['*.sid'],
  starts: ['50 53 49 44', '52 53 49 44'],
  shelf: 'Music',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://www.hvsc.c64.org/download/C64Music/DOCUMENTS/SID_file_format.txt'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.big()
    f.text('Signature', 4)

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'tide-song.sid',
      about: 'Made-up title and a program of four bytes that plays nothing, typed by hand for this page.',
      expect: ['Tide Song', '6581', 'Songs: 3'],
      data: `gz:
H4sIAAAAAAACAwsI9nRhYGKoYWAQYBBgY2BmYGJgYGAIyUxJVQjOz0tnwA7KMxJLijPzijNTUrHKGxkYmSn4JqakKqTlFykkKpSkFpegKBABkwIr+XslriS8
SgAAoM5NwYYAAAA=`,
    },
  ],
}
```
