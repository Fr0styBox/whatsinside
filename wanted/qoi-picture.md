# QOI picture (.qoi)

In 2021 Dominic Szablewski wrote a picture format that fits on one page and is nearly as small as PNG. It is called the “Quite OK Image”. Games use it, but no browser and hardly any viewer shows it. If you ever wanted to write a picture reader from scratch, this is the one to start with.

**What people would like to see:** the picture, and its size.

## How the file is built

Numbers have the big end first (`f.big()`).

| Bytes | What it is |
|---|---|
| 4 | `qoif` |
| 4 | width |
| 4 | height |
| 1 | 3 without, 4 with see-through dots |
| 1 | 0 standard colours, 1 linear |
| … | the dots |
| 8 | the end: seven zeros and a one |

Start with the colour 0, 0, 0, solid 255, and an empty list of 64 colours. Then every byte tells you what to do:

| Byte | What to do |
|---|---|
| `FE` | the next three bytes are red, green, blue |
| `FF` | the next four are red, green, blue, solid |
| `00` to `3F` | take colour number 0 to 63 from the list |
| `40` to `7F` | a small change: two bits each for red, green, blue, minus 2 |
| `80` to `BF` | a bigger change: green is the lower 6 bits minus 32. The next byte has red in its upper and blue in its lower 4 bits, each minus 8, and both plus the change of green |
| `C0` to `FD` | the same colour again, 1 to 62 times |

After every dot (except “the same again”), put its colour into the list at place `(red * 3 + green * 5 + blue * 7 + solid * 11) % 64`.

The whole description: [qoiformat.org](https://qoiformat.org/qoi-specification.pdf)

## Good to know

- Changes wrap around: 255 plus 1 is 0. `& 255` does that.
- Take all the dots with one `f.bytes()` and then go through them. That keeps the X-ray tidy and the reader quick.
- Stop when width × height is more than 24 million.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'QOI picture',
  names: ['*.qoi'],
  starts: '71 6F 69 66',
  shelf: 'Pictures',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://qoiformat.org/qoi-specification.pdf'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.big().expect('Signature', 'qoif')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'boat.qoi',
      about: 'A small boat, drawn with a few lines of Python for this page.',
      expect: ['48 × 36', '(picture, 48 × 36)'],
      data: `base64:
cW9pZgAAADAAAAAkBAH+qNbo/f33/v/UAMEz3P76+vUzyxbDM9o4wDPKFsUz2TjAM8kWxzPXOMEzyRbHM9Y4wjPJFscz1TjDM/7wih0zxxbHM9U4wzMCwDPH
FsUz1TjEMwLBM8cWwzPVOMUzAsIzxxbBM9Y4xTMCwjPhOMYzAsMz3zjHMwLEM904yDMCxTPcOMgzAsYz2jjJMwLHM9g4yjMCxzPXOMszAsgz1jjLMwLJM9Q4
zDMCyjPR/ng8KN8zziHdM8f+K26gxyHbPNIh2TzUIdc81iHVPNgh0zz9/f399AAAAAAAAAAB`,
    },
  ],
}
```
