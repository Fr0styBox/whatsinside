# GIMP brush (.gbr)

Brushes for the free drawing program GIMP. People share thousands of them, and from the name alone you can’t tell what a brush looks like.

**What people would like to see:** the brush as a picture, its name and size, and how far apart two dabs are.

## How the file is built

All numbers have the big end first (`f.big()`).

| Bytes | What it is |
|---|---|
| 4 | length of this header, with the name |
| 4 | version, 2 |
| 4 | width |
| 4 | height |
| 4 | bytes for each dot: 1 is grey, 4 is colour |
| 4 | `GIMP` |
| 4 | space between two dabs, in percent of the width |
| up to the length of the header | the name, with a zero at the end |
| width × height × bytes for each dot | the picture, row by row from the top |

The whole description: [developer.gimp.org](https://developer.gimp.org/core/standards/gbr)

## Good to know

- In a grey brush 0 means “no paint” and 255 “full paint”. Show it as ink on paper: `255 - value`.
- Four bytes for each dot are red, green, blue and how solid it is, which is exactly what `show.picture()` wants.
- A width of four billion is possible in a damaged file. Stop when width × height is more than 24 million.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'GIMP brush',
  names: ['*.gbr'],
  starts: { at: 20, bytes: '47 49 4D 50' },
  shelf: 'Pictures',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://developer.gimp.org/core/standards/gbr'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.big()
    const header = f.u32('Length of the header')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'crab.gbr',
      about: 'A small crab, drawn with a few lines of Python for this page.',
      expect: ['Crab', '24 × 24', '(picture, 24 × 24)'],
      data: `gz:
H4sIAAAAAAACA2NgYFBkYGBgYmBgkIBiFndP3wAGBgZJ56LEJIZRMDjAhy7Z/yBMC3NgYpTagc0cdDFkOQkZhf8gjMs8ZDlc5tDafHzhQ4r5hMIZmxjM/Jse
WlgxNruJjUNcZmLDpKYDUswm1Q5yzCbFjlHzBzZ+6ZE+ibVntNYZBQDjKd6VIQkAAA==`,
    },
  ],
}
```
