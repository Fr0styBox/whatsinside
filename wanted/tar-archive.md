# TAR archive (.tar)

The box that Linux and Mac people put their files in, since 1979. A `.tar.gz` is one of these, squeezed. The reader for gzip already unpacks the outer part, and then nothing here knows what to do with the `.tar` in it. This reader closes that gap.

**What people would like to see:** the files, so that people can open or save each one, and a table with sizes, dates and owners.

## How the file is built

Everything comes in blocks of 512 bytes. One block says what the file is, then its contents follow, filled up with zeros to the next full block. Two blocks of zeros end the archive.

| Bytes | What it is |
|---|---|
| 100 | name |
| 8 | rights |
| 8, 8 | numbers of the owner and the group |
| 12 | size |
| 12 | when it was changed, in seconds since 1970 |
| 8 | checksum |
| 1 | `0` a file, `5` a folder, `2` a link |
| 100 | what a link points to |
| 6 | `ustar` |
| 2 | version |
| 32, 32 | names of the owner and the group |
| 16 | numbers of a device |
| 155 | the start of a long name. If it is there, put it in front with a `/` |
| 12 | empty |

The odd thing: all numbers are written as **text**, with the digits 0 to 7. `00000000023` is 19. `parseInt(text, 8)` turns it into a number.

The whole description: [gnu.org](https://www.gnu.org/software/tar/manual/html_node/Standard.html)

## Good to know

- After the contents, skip to the next full block: `f.skip(-size & 511)`.
- `while (f.left >= 512 && f.peek(512).some((b) => b))` stops at the empty blocks at the end.
- Some archives have extra entries of the kinds `x`, `g` and `L`, for very long names. Leaving them out of the table is a good start.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'TAR archive',
  names: ['*.tar'],
  starts: { at: 257, bytes: '75 73 74 61 72' },
  shelf: 'Archives',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://www.gnu.org/software/tar/manual/html_node/Standard.html'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    // One file after the other. This reads the first name.
    const name = f.text('Name', 100)

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'tide.tar',
      about: 'Two small text files in a folder, packed with tar for this page.',
      expect: ['tide/today.txt | 19', 'clock.sh (20 bytes)'],
      data: `gz:
H4sIAAAAAAACA+3UwQrCMAwG4Jz3FBXvW9K12yv4GrUbtkw3sBH07WWCIAP1tIks3yWH5vb3D8emLWBeiIi1teOk2uLrfAKyGivS2iACEpK1oCws4JLYnQEx
udPHvW/vf4rH/Hlo3C3nK8+Xf2XM+/x1OclfY0mgUPKf3S4egho/gXKs+ti3eQZiPR7998fBd3kKv7r/2kz6TxWW0v8lbDfFPvZFClnrw6A4+k4OgBBCrMAd
QJB4wwAOAAA=`,
    },
  ],
}
```
