# Game Boy game (.gb, .gbc)

The contents of a Game Boy cartridge. People still write new games for it every year, and give them away as `.gb` files. A small header in every game says what it is called and what the cartridge needs.

**What people would like to see:** the title, whether it runs in colour, the chip in the cartridge, the size, and where it was sold.

## How the file is built

The header sits in the middle of the first program, from `100` to `14F` (in hex). Before it are 256 bytes of program, after it the rest of the game.

| Where | Bytes | What it is |
|---|---|---|
| 100 | 4 | the first instructions |
| 104 | 48 | the logo that slides down when you switch it on |
| 134 | 15 | the title, filled up with zeros |
| 143 | 1 | `80`: also in colour, `C0`: only on a Game Boy Color, anything else: grey |
| 144 | 2 | the maker, two letters |
| 146 | 1 | `03` if it knows the Super Game Boy |
| 147 | 1 | the chip: `00` none, `01` MBC1, `02` with memory, `03` with memory and battery, `13` MBC3 with memory and battery, `1B` MBC5 with memory and battery, and more in the description |
| 148 | 1 | size: 32 KB doubled this many times |
| 149 | 1 | memory for saves: `00` none, `02` 8 KB, `03` 32 KB, `04` 128 KB, `05` 64 KB |
| 14A | 1 | `00`: also sold in Japan, `01`: only elsewhere |
| 14B | 1 | the old number of the maker |
| 14C | 1 | version |
| 14D | 1 | checksum of the header |
| 14E | 2 | checksum of everything, big end first |

The whole description: [gbdev.io](https://gbdev.io/pandocs/The_Cartridge_Header.html)

## Good to know

- The test that recognises these files (`spot`) is done already: it works out the checksum of the header.
- `f.pick('Chip', 1, { 0: 'none', 1: 'MBC1' })` turns numbers into words.
- Want more? The tiles of a Game Boy game work like the ones in [nes-game.js](https://github.com/matrixlolz/whatsinside/blob/main/kinds/nes-game.js), but where they are differs from game to game.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Game Boy game',
  names: ['*.gb', '*.gbc'],
  spot(f) { let sum = 0; for (let i = 0x134; i < 0x14d; i++) sum = (sum - f.u8(i) - 1) & 255; return f.size >= 0x8000 && f.u8(0x14d) === sum && f.u8(0x148) <= 8 && (f.u8(0x100) === 0 || f.u8(0x100) === 0xf3) },
  shelf: 'Games',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://gbdev.io/pandocs/The_Cartridge_Header.html'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.bytes('First instructions', 0x100)

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'tide-pool.gb',
      about: 'An empty cartridge with a made-up title, put together by hand for this page. It has no game in it, and no logo.',
      expect: ['TIDE POOL', 'MBC1 with memory and battery', '32 KB'],
      data: `gz:
H4sIAAAAAAACA+3MoQ2AQBREwX8gkLRAD7QAgoTkTqCuGnqjKhyCCkCRMOOe2I34uaOkp5Ntmeah5LzeudcabTRpTGfXv7gDAAAAAAAAAAAAAAAAAAAAAAAA
AAAAAAAAAAAAAAAA4AMu4bdF9ACAAAA=`,
    },
  ],
}
```
