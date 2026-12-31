# Electron app archive (.asar)

Discord, Slack, Obsidian and many other programs are web pages in a box. The pages are packed in one `app.asar`. People who want to know how a program works, or look for a file in it, need to open that box.

**What people would like to see:** the files in it, with their folders, so that people can open or save each one.

## How the file is built

All numbers have the small end first.

| Bytes | What it is |
|---|---|
| 4 | always 4 |
| 4 | length of the header, call it H |
| 4 | H - 4 |
| 4 | length of the list |
| that many | the list of files, as JSON |
| a few | zeros, until 8 + H is reached |
| the rest | the files, one after the other |

The JSON is a tree of folders:

```json
{ "files": { "main.js": { "size": 32, "offset": "0" },
             "style": { "files": { "app.css": { "size": 30, "offset": "72" } } } } }
```

`offset` is written as text and counts from the place 8 + H.

The whole description: [github.com](https://github.com/electron/asar#format)

## Good to know

- A folder has `files`, a file has `size` and `offset`. A small function that calls itself for every folder walks the whole tree.
- Files with `"unpacked": true` aren’t in the archive but in a folder beside it. They have no `offset`.
- `Number(x.offset)` turns the text into a number. In a damaged file it can be anything, so check it before you use it.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Electron app archive (ASAR)',
  names: ['*.asar'],
  starts: '04 00 00 00',
  spot: (f) => f.u32(4) === f.u32(8) + 4 && f.has('{"files"', 16),
  shelf: 'Programs',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://github.com/electron/asar#format'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.u32('Length of the next number', 'Always 4.')
    const whole = f.u32('Length of the header')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'app.asar',
      about: 'Three tiny files, packed by hand for this page.',
      expect: ['Files: 3', 'style/app.css | 30', 'main.js (32 bytes)'],
      data: `gz:
H4sIAAAAAAACA02OwYrCMBiE/4OnPkWY0y7U0K0LQt4mpn/b2JgU/ypo6TN48eDjSjzsdk7D8M0wGyJ6EdGTiB5ENKP1gQVmxsn6qI8fK/7OMLu6RGpb4QkG
FZYSo3WD7VgfJcV/7rdacbs6gzLdAmfib92Oo3ayXl+39jWWLHIpSgqsQ+q+MPWsJt+w8qJ63/X4LmZEe2IY5HzrQnIDSlz5LD5fwo+udYWlOKTmpmZ1sG7o
zukSG6OErfQcglqKNyEwJYsGAQAA`,
    },
  ],
}
```
