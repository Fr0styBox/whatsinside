# Skyrim save game (.ess)

A folder full of `Save 12 - ….ess`, and no idea which one is the hero you want to go on with. Each save holds the name, the level, the place and even a small screenshot.

**What people would like to see:** the screenshot, the name, level and place of the hero, how long they have played, and when the game was saved.

## How the file is built

All numbers have the small end first. Words have 2 bytes for their length in front, and no zero at the end.

| Bytes | What it is |
|---|---|
| 13 | `TESV_SAVEGAME` |
| 4 | length of the header |
| 4 | version. 9 is the game of 2011, 12 the Special Edition |
| 4 | number of the save |
| words | name of the hero |
| 4 | level |
| words | the place |
| words | days, hours and minutes in the game, like `021.14.07` |
| words | the people the hero belongs to, like `NordRace` |
| 2 | 0 male, 1 female |
| 4, 4 | experience, and how much is needed for the next level, both with a fraction (`f.f32()`) |
| 8 | when it was saved, as a Windows date |
| 4, 4 | width and height of the picture |
| 2, only in version 12 | how the rest is packed: 0 not, 1 zlib, 2 LZ4 |
| width × height × 3 | the picture: red, green, blue. In version 12 it has 4 bytes for each dot |
| the rest | the world with everything in it |

The whole description: [en.uesp.net](https://en.uesp.net/wiki/Skyrim_Mod:Save_File_Format)

## Good to know

- Write a small function for the words: `const words = (label) => f.text(label, f.u16('Length'), '', { as: 'latin1' })`.
- `f.date('Saved on', 'windows')` reads the date.
- The rest is a huge subject of its own. `f.unknown(f.left)` is perfectly fine for it.
- Have a real save? Try it with yours. Please don’t put a real one into the project, because the screenshot in it belongs to the makers of the game.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Skyrim save game',
  names: ['*.ess'],
  starts: '54 45 53 56 5F 53 41 56 45 47 41 4D 45',
  shelf: 'Games',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://en.uesp.net/wiki/Skyrim_Mod:Save_File_Format'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.expect('Signature', 'TESV_SAVEGAME')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'Save 12 - Shelly.ess',
      about: 'The start of a save game with an invented hero, put together by hand for this page. Nothing from the game.',
      expect: ['Shelly', 'Level: 14', 'Tide Cave', '(picture, 48 × 36)'],
      data: `gz:
H4sIAAAAAAACA+3UMWvCQBjG8cdFFIrfQFDoIBQkkYpQOihpKBTs0ISsJa0BC7GDQ2m/gl+hS8d+oNLNvWMRsmSpYKCIJJdLfN9wwx3/6ZbnNxzn2o5370w8
+3oytW8BNAGcAKjDmQdh+Nba3blPs6Bj+S9BE8bA7JvnfWPUgLX0H+78x6AG4N3CeHiFi/Vi013XDACnAD6/f3S6rP6+kMQ3EcdRUQwfKY4jSc8Bhokk6UnF
kJMSjCKef4wKnn1M4vldtVXzlCBxYPY9hUhMmAOPJInjGZfwcPw2uZ5qSFmYVA83SYDJ8rCSynmYSGKM2ENOysVU6ZHB5HoISVQeEpIkRtJzDOn1ssedUiTB
7tnzR1ZMGMFibkphyEnHYwhJVBgSEi1Gp9OV6waSZwuFT04IyBQAAA==`,
    },
  ],
}
```
