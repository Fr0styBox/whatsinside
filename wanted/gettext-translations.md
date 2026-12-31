# Program translation (.mo)

WordPress plugins, Linux programs and thousands of other tools keep every language in an `.mo` file. People who find a mistake in a translation look for it there, and see only a jumble.

**What people would like to see:** a table with every sentence and its translation, and above it the notes that translators leave (language, version of the program).

## How the file is built

The first four bytes also say which end comes first: `DE 12 04 95` is small end first, `95 04 12 DE` is big end first.

| Bytes | What it is |
|---|---|
| 4 | the signature |
| 4 | the version, 0 |
| 4 | how many sentences there are |
| 4 | where the list of originals is |
| 4 | where the list of translations is |
| 4, 4 | size and place of a search table, which you can leave alone |

Both lists have 8 bytes for each sentence: 4 for its length and 4 for where it is. At that place are the words, with a zero after them that the length doesn’t count.

The whole description: [gnu.org](https://www.gnu.org/software/gettext/manual/html_node/MO-Files.html)

## Good to know

- The first original is empty. Its translation holds the notes, one on each line, like `Language: de`.
- Sentences with “one” and “many” forms have both in one piece with a zero between them: `One crab`, zero, `%d crabs`. `f.text()` stops at the first zero, so take `f.bytes()` and a `TextDecoder` for those.
- A search table can lie between the lists and the words. If there is one, it holds plain numbers of 4 bytes.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Program translation (MO)',
  names: ['*.mo'],
  starts: ['DE 12 04 95', '95 04 12 DE'],
  shelf: 'Programs',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://www.gnu.org/software/gettext/manual/html_node/MO-Files.html'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.peek(1)[0] === 0x95 ? f.big() : f.little()
    f.u32('Signature')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'de.mo',
      about: 'Three sentences and their German translation, made for this page with the gettext tools.',
      expect: ['Language: de', 'High tide | Flut', 'Eine Krabbe'],
      data: `gz:
H4sIAAAAAAACA1WLsU7DMBgGb+gA2WBgYvDS0VQwodBOqBWISjC0iAEGx/6VGiI7clwBK+/A0yEhFt6jasnCt9wN330fDj4BBsAxMOb/HoF94AnYA2rgAGiB
B+Cjb796/gBHwO82vvL1SmXvhHl8/ZPbIMomUzF0O3bcpfgsNutrp+8ldT6GcnfVton2RZ2enBVzE+q1qaVUTorLGLKErBfvrZQqy1setY3x4ULZlUmd5Mly
MdPnBbNmnZlWlTD1QdRNMlsfut4CG59KZ6n8AAAA`,
    },
  ],
}
```
