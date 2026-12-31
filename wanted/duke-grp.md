# Duke Nukem 3D archive (.grp)

Duke Nukem 3D, Shadow Warrior and other games of 1996 keep everything in one `.grp` file. Ken Silverman wrote the engine as a teenager, and his name is the signature of every one of these files.

**What people would like to see:** the files in it, so that people can open or save each one, and a table with their names and sizes.

## How the file is built

All numbers have the small end first.

| Bytes | What it is |
|---|---|
| 12 | the letters `KenSilverman` |
| 4 | how many files there are |
| 16 for each file | 12 bytes for the name, filled up with zeros, then 4 for its length |

After this list come the files themselves, one right after the other, in the same order. There is no “where” in the list: the second file starts where the first one ends.

The whole description: [moddingwiki.shikadi.net](https://moddingwiki.shikadi.net/wiki/GRP_Format)

## Good to know

- `f.repeat('Entry', count, () => { … })` reads the same thing several times and gives you a list.
- The names are from the time of DOS: eight letters, a dot, three letters. `f.text(label, 12, '', { as: 'dos' })` reads them.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Duke Nukem 3D GRP archive',
  names: ['*.grp'],
  starts: '4B 65 6E 53 69 6C 76 65 72 6D 61 6E',
  shelf: 'Games',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://moddingwiki.shikadi.net/wiki/GRP_Format'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.expect('Signature', 'KenSilverman')
    const count = f.u32('Files')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'beach.grp',
      about: 'Three short text files, packed by hand for this page. Nothing from the game.',
      expect: ['CRAB.TXT | 23', 'README.1ST (38 bytes)'],
      data: `base64:
S2VuU2lsdmVybWFuAwAAAENSQUIuVFhUAAAAABcAAABUSURFLkNPTgAAAAAVAAAAUkVBRE1FLjFTVAAAJgAAAEEgY3JhYiB3YWxrcyBzaWRld2F5cy4KLy8g
aGlnaCB0aWRlIGF0IG5pbmUKVGhyZWUgc21hbGwgdGV4dCBmaWxlcywgbm90aGluZyBlbHNlLgo=`,
    },
  ],
}
```
