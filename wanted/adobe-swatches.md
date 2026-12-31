# Adobe swatch file (.ase)

Designers pass on the colours of a brand as an `.ase` file, out of Photoshop, Illustrator or InDesign. Without one of those programs you can’t see a single colour.

**What people would like to see:** the colours themselves as a picture, with their names and the code for the web (`#d94729`).

## How the file is built

All numbers have the big end first (`f.big()`).

| Bytes | What it is |
|---|---|
| 4 | `ASEF` |
| 2, 2 | version, mostly 1 and 0 |
| 4 | how many blocks follow |

Every block starts with 2 bytes for its kind and 4 for its length: `0001` is a colour, `C001` starts a group, `C002` ends one (in hex). A block that ends a group has nothing more in it. The other two go on with the name: 2 bytes for its length in letters, then the letters with 2 bytes each, the last one a zero. A colour then has:

| Bytes | What it is |
|---|---|
| 4 | `RGB `, `CMYK`, `LAB ` or `Gray` |
| 4 for each part | numbers from 0 to 1 with a fraction (`f.f32()`): 3 for RGB and LAB, 4 for CMYK, 1 for Gray |
| 2 | 0 global, 1 spot, 2 normal |

The whole description: [selapa.net](https://www.selapa.net/swatches/colors/fileformats.php#adobe_ase)

## Good to know

- The names are `utf16`, and with `f.big()` that comes out right: `f.text('Name', letters * 2, '', { as: 'utf16' })`.
- CMYK to RGB, close enough for looking: `red = (1 - c) * (1 - k)`, and the same with m and y for green and blue.
- `show.picture()` takes four bytes for each dot. One square of 60 × 60 for each colour looks good.
- Aseprite uses `.ase` for its drawings too. Those start differently, so nothing gets mixed up.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Adobe swatch file (ASE)',
  names: ['*.ase'],
  starts: '41 53 45 46',
  shelf: 'Pictures',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://www.selapa.net/swatches/colors/fileformats.php#adobe_ase'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.big().expect('Signature', 'ASEF')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'beach.ase',
      about: 'Four colours of a beach, typed by hand for this page.',
      expect: ['Crab shell', '#d94729', '(picture'],
      data: `gz:
H4sIAAAAAAACAy2OsQqCUABFTxFBCU19gBAENbQ45yMrHbKlhhBcXvXMQSosiL7Cub7GD3jO/U488S53uOde7mK/9mlh1C2ND+jioZCcSKHOxvQ4oHhi80By
5Qy7wLOFV8TCcRxh+u2anWKxJEdyrOkURUbW8NHn6xbxxB39+g0/w2KFQnHH5oXkiSKH5TbaiCRJzLYb6mqudUWrbNdfTXNIB58bFwhy+RahruAPzAK5+tAA
AAA=`,
    },
  ],
}
```
