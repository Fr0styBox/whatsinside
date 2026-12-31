# Git index (.git/index)

After every `git add`, git writes a list of what goes into the next commit into the file `.git/index`. Every programmer has hundreds of them, and hardly anybody has looked into one.

**What people would like to see:** a table with every file, its size, when it was changed and its checksum.

## How the file is built

All numbers have the big end first (`f.big()`).

| Bytes | What it is |
|---|---|
| 4 | `DIRC` |
| 4 | version, 2 to 4 |
| 4 | how many files there are |

One file:

| Bytes | What it is |
|---|---|
| 4, 4 | when something about the file changed: seconds since 1970, and the fraction |
| 4, 4 | when its contents changed, the same way |
| 4, 4 | disk, and number on the disk |
| 4 | kind: `100644` a file, `100755` a program, `120000` a link (written with the digits 0 to 7) |
| 4, 4 | owner and group |
| 4 | size |
| 20 | checksum of the contents (SHA-1) |
| 2 | marks. Bit 14 says that two more bytes with marks follow |
| words | the name, with a zero at the end |
| 0 to 7 | more zeros, until the length of this entry can be divided by 8 |

After the files there can be extra blocks (4 letters, 4 bytes for the length, contents). The last 20 bytes are a checksum of everything.

The whole description: [git-scm.com](https://git-scm.com/docs/index-format)

## Good to know

- Remember `f.pos` at the start of each entry to know how many zeros come at the end.
- `0o100644` is how JavaScript writes a number with the digits 0 to 7.
- Version 4 shortens the names in a clever way. Saying “not read yet” with `f.stop()` is fine.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Git index',
  names: ['index'],
  starts: '44 49 52 43',
  shelf: 'Programs',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://git-scm.com/docs/index-format'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.big().expect('Signature', 'DIRC')
    const version = f.u32('Version')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'index',
      about: 'Made by git from two tiny files. The numbers of the computer it was made on are blanked out.',
      expect: ['notes/crab.txt | 9', 'fd64dbd07a'],
      data: `gz:
H4sIAAAAAAACA3PxDHJmYGBgAuEsiaUMIACjGRgYGCFyjUsYGJhfQDADp/g1WSeDT7NnafDztvumn9guUrJ/PwNfXn5JarF+clFikl5JRQmyOQTMY/2bcvtC
1U734w47lS1/166pKHVKW8XAVZSamJKbCjMLBFr+FEq8ij1Rf3nvSu0tNYfely8uvwgAmNcgEsAAAAA=`,
    },
  ],
}
```
