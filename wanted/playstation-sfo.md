# PlayStation game note (PARAM.SFO)

Every game and every save on a PSP, PS3, PS4 and PS Vita has a small `PARAM.SFO` beside it. It says what the game is called, its number and its version. Handy when you find a folder called `ULUS10041DATA00` and have no idea what it is.

**What people would like to see:** the title first, then the number of the game, and a table with everything else.

## How the file is built

All numbers have the small end first.

| Bytes | What it is |
|---|---|
| 4 | a zero, then the letters `PSF` |
| 4 | version |
| 4 | where the names start |
| 4 | where the values start |
| 4 | how many entries there are |

One entry:

| Bytes | What it is |
|---|---|
| 2 | where its name is, counted from the start of the names |
| 2 | kind of value: `0204` words, `0404` a number of 4 bytes, `0004` special (all in hex) |
| 4 | length of the value |
| 4 | room that is kept for it |
| 4 | where the value is, counted from the start of the values |

The whole description: [psdevwiki.com](https://www.psdevwiki.com/ps3/PARAM.SFO)

## Good to know

- Names end with a zero, so `f.textz('Name')` reads them.
- The most useful names: `TITLE`, `TITLE_ID` (or `DISC_ID` on a PSP), `APP_VER`, `CATEGORY`, `PARENTAL_LEVEL`. On saves there is also `SAVEDATA_TITLE` and `SAVEDATA_DETAIL`.
- Between the length and the room for it are only zeros: `f.skip()`.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'PlayStation game note (SFO)',
  names: ['PARAM.SFO', '*.sfo'],
  starts: '00 50 53 46',
  shelf: 'Games',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://www.psdevwiki.com/ps3/PARAM.SFO'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.expect('Signature', [0, 0x50, 0x53, 0x46])
    f.u32('Version')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'PARAM.SFO',
      about: 'Notes for a game that doesn’t exist, typed by hand for this page.',
      expect: ['Tide Pool – The Crab Returns', 'WHAT00001', 'PARENTAL_LEVEL | 3'],
      data: `gz:
H4sIAAAAAAACAy2OSwrCQABDX+soRVzoCZyVS5l6g6GOHyg61KHiqigtKogFP3vvoCf0JFptFglJFgl2NfE8yIEX0KSC8FtAwB8Bwm9UaZ31EELUvgNIhN//
KXSBAcJv150CtLVZahIi7cx0mWywOjELp+MsNqmJcXMXmz9n8zGocKhGwD6Hatcd80LasjzJ9+Mp3aGQ0WW7k0lxu1/OV1jPtFNKqfB79gPvtliz0AAAAA==`,
    },
  ],
}
```
