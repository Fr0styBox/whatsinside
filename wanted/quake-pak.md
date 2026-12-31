# Quake PAK archive (.pak)

Quake (1996) and many games after it, Half-Life among them, keep all their maps, sounds and pictures in a few big `.pak` files. It is one of the simplest archives there is: a list of names, and the files one after the other.

**What people would like to see:** the files in it, so that people can open or save each one, and a table with their names and sizes.

## How the file is built

All numbers have the small end first (`f.little()`, which is how every reader starts).

| Bytes | What it is |
|---|---|
| 4 | the letters `PACK` |
| 4 | where the list of files starts, counted from the start of the file |
| 4 | how long that list is, in bytes. Every entry has 64, so divide by 64 to get the number of files |

One entry of the list:

| Bytes | What it is |
|---|---|
| 56 | the name with its folder, like `maps/start.bsp`, filled up with zeros |
| 4 | where this file starts |
| 4 | how long it is |

The whole description: [quakewiki.org](https://quakewiki.org/wiki/.pak)

## Good to know

- The list is mostly at the end. `f.at(where, () => { … })` goes there, reads, and comes back.
- `show.file(name, bytes)` gives people a file that they can save, or open here in turn.
- Another game uses `.pak` for something else? That is fine, only files that start with `PACK` end up here.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Quake PAK archive',
  names: ['*.pak'],
  starts: '50 41 43 4B',
  shelf: 'Games',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://quakewiki.org/wiki/.pak'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.expect('Signature', 'PACK')
    const at = f.u32('Where the list of files is')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'tide.pak',
      about: 'Three short text files, packed by hand for this page. Nothing from the game.',
      expect: ['Files: 3', 'progs/crab.txt | 23', 'readme.txt (36 bytes)'],
      data: `gz:
H4sIAAAAAAACA5WNMQ7CMBAEt0QWPe1JUCL7DREFBVKgo77gE7ZI4shnCPkdT4P8gGw1zcxeqsPpDOADoKJb5oZGbh9KGr2MPKk1daKOB6XYU5Ase0p9OxFT
iV6ocNOKNdeQkgZrhpzu6uaMLe+Cv7cGsAEwH7ks7DtZFNgC2AHQ9Oy9G/m1TMcRwOoHX/yvEGMPAQAA`,
    },
  ],
}
```
