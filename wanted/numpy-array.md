# NumPy array (.npy)

Scientists and people who train AI models use NumPy, a part of Python, for big tables of numbers. `np.save()` writes such a table into an `.npy` file. Whoever gets one without having Python can’t do anything with it.

**What people would like to see:** the shape (4 × 3), what kind of numbers they are, and the numbers themselves as a table.

## How the file is built

| Bytes | What it is |
|---|---|
| 6 | the byte `93` in hex, then the letters `NUMPY` |
| 1, 1 | the version, mostly 1 and 0 |
| 2 (4 from version 2 on) | how long the next part is, small end first |
| that many | a piece of Python as text: `{'descr': '<f8', 'fortran_order': False, 'shape': (4, 3), }` |
| the rest | the numbers |

`descr` says how each number is stored. The first sign is `<` for small end first, `>` for big end first or `|` for “doesn’t matter”. Then comes the sort: `f` with a fraction, `i` whole, `u` whole and never below zero, `b` yes or no. The last digit says how many bytes each one takes. So `<f8` is `f.f64()`.

The whole description: [numpy.org](https://numpy.org/doc/stable/reference/generated/numpy.lib.format.html)

## Good to know

- The description is Python and not JSON, so `JSON.parse()` won’t read it. A small regular expression for `descr` and one for `shape` is enough.
- For a shape like `(1000,)` there is only one row or column. Shapes with three numbers exist too: showing the last one as columns is a good start.
- Files with a million numbers are normal. `f.quiet('The numbers', () => { … })` keeps them as one line, and a table needs no more than a few hundred rows.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'NumPy array',
  names: ['*.npy'],
  starts: '93 4E 55 4D 50 59',
  shelf: 'Data',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://numpy.org/doc/stable/reference/generated/numpy.lib.format.html'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.expect('Signature', [0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59])
    const version = f.u8('Version')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'tides.npy',
      about: 'Invented heights of the sea on four days, saved with NumPy for this page.',
      expect: ['4 × 3', '<f8', '1.2 | 3.4 | 0.8'],
      data: `gz:
H4sIAAAAAAACA5vsF+obEMnIUMZQrZ6SWpxcpG6loG6TZqGuo6Cell9UUpSYF59flJIKEndLzClO1VFQL85ILEhVt1LQMNFRMNbUUahVIBtwGYPBZ3sIze0w
ayYIvLSH0B/tz54BAR6HNDB4Zs8ABh+g8rwOEH2Poeq+QOV5HCD8N/YAhE7PWuAAAAA=`,
    },
  ],
}
```
