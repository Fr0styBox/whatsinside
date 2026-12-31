# Nintendo DS game (.nds)

The contents of a Nintendo DS cartridge. People still write new games for it and share them as `.nds`. Each one has a small icon and its title in several languages, the ones you see in the menu of the console.

**What people would like to see:** the icon as a picture, the titles in all languages, the game code and the size of the cartridge.

## How the file is built

All numbers have the small end first. Places are in hex.

| Where | Bytes | What it is |
|---|---|---|
| 0 | 12 | short title |
| C | 4 | game code |
| 10 | 2 | maker |
| 12 | 1 | console: 0 is DS, 2 and 3 are DSi |
| 14 | 1 | size of the cartridge: 128 KB doubled this many times |
| 20 | 48 | where the programs are and how long |
| 68 | 4 | where the icon and the titles are |

There you find:

| Bytes | What it is |
|---|---|
| 2 | version |
| 2 | checksum |
| 28 | empty |
| 512 | the icon |
| 32 | its 16 colours, 2 bytes each: five bits for red, five for green, five for blue, from the lowest bit up |
| 256 for each | the title in Japanese, English, French, German, Italian and Spanish, as `utf16` |

The icon has 32 × 32 dots in 16 tiles of 8 × 8: four tiles make a row. Each dot takes half a byte, and the lower half is the left one. The number is the colour. Colour 0 is see-through.

The whole description: [problemkaputt.de](https://problemkaputt.de/gbatek.htm#dscartridgeheader)

## Good to know

- For dot number `i` of the 1024: the tile is `i >> 6`, the place in the tile is `i & 7` across and `(i >> 3) & 7` down.
- Five bits go from 0 to 31. Times 8 is close enough for looking.
- Titles have line breaks in them. A comma looks better in a table.
- `spot`, the test that recognises these files, is done already.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Nintendo DS game',
  names: ['*.nds'],
  spot: (f) => f.size > 0x200 && f.u32(0x20) >= 0x200 && f.u32(0x84) === 0x4000 && f.u32(0x68) < f.size,
  shelf: 'Games',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://problemkaputt.de/gbatek.htm#dscartridgeheader'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    const banner = f.group('Header', () => {
      show.fact('Short title', f.text('Short title', 12))
      f.bytes('More about the game', 0x68 - f.pos) // take this apart
      const where = f.u32('Where the icon is')
      f.bytes('Rest of the header', 0x200 - f.pos)
      return where
    })

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'tide-pool.nds',
      about: 'An empty cartridge with a made-up title and a crab as its icon, put together for this page. It has no game in it, and no logo.',
      expect: ['TIDEPOOL', 'Das Gezeitenbecken', '(picture, 32 × 32)'],
      data: `gz:
H4sIAAAAAAACA+2SQUvDMBiGn/Qy6EGSgzcPIX/BoyAOO1QUNqQg7NZugRbHBm1F2Mk/4D/2IMk2lWI3dQw2twfe0ObN9zXfS+ObqNPrdu8AHq7bnX4fWnwh
+FgD1qGh+iJ0C/+U15dtv6HgZPinQmPQxgQbu9i8v6nhv2nM57nTupRykmpG/YBSCynh/JX9QQKqJrkw1RKkWokQ3zQXv8nJz+jUbDe7P+Hs+PxoIJvcmJwh
Fk2PCRNGhMRkfueSgoQUzT2WiicKxpSEPJORUFGS+51Zj13kMP9+zx+RUKK5wjLFklNhGZNiGfDon0Micp/I7TyR1L85N6OgQjP16bz5ml3K5/D/7/f87/uf
eYtACgAA`,
    },
  ],
}
```
