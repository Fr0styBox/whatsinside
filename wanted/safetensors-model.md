# AI model (.safetensors)

Most AI models that people download today come as `.safetensors`: pictures with Stable Diffusion, language models, small add-ons called LoRA. The file starts with a table of contents, and nobody gets to see it.

**What people would like to see:** how many numbers (“parameters”) the model has, the notes of whoever made it, and a table with all layers and their shapes.

## How the file is built

| Bytes | What it is |
|---|---|
| 8 | length of the description, small end first |
| that many | the description, as JSON |
| the rest | the numbers |

The JSON looks like this:

```json
{ "__metadata__": { "format": "pt" },
  "crab.weight": { "dtype": "F32", "shape": [4, 3], "data_offsets": [0, 48] } }
```

`__metadata__` is optional and holds notes. Every other name is one table of numbers. Multiply the numbers in its `shape` to know how many it has.

The whole description: [github.com](https://github.com/huggingface/safetensors#format)

## Good to know

- Read the length with `f.u64()` and the text with `f.text()`, then `JSON.parse()`. If that fails, say so with `f.stop('…')`.
- Real models have thousands of tables and several gigabytes. The website only reads the start of very big files, so don’t expect all the numbers to be there: `f.bytes('The numbers', f.left)` does it.
- “7,241,732,096 numbers” is hard to read. “7.2 billion” is nicer.
- [gguf-model.js](https://github.com/matrixlolz/whatsinside/blob/main/kinds/gguf-model.js) does the same for the other common kind of model.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Safetensors model',
  names: ['*.safetensors'],
  spot: (f) => f.u32(4) === 0 && f.u32(0) > 2 && f.u32(0) <= f.size - 8 && f.has('{"', 8),
  shelf: 'AI models',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://github.com/huggingface/safetensors#format'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    const length = f.u64('Length of the description')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'tiny-crab.safetensors',
      about: 'Sixteen numbers that mean nothing, put together for this page.',
      expect: ['crab.weight | 4 × 3 | F32', '16'],
      data: `gz:
H4sIAAAAAAACA2WOTYrCQBSE6whzBKl1I84YRRoxjQsvISG8mI7JQiPpJyISyFHmGC49ikfxD8FhalW1+D7qjFdOTNONV8lFJU1pTyzqZiNKy53SUPZa1g0t
D6VoqLahyj1bw1UjWf/gq3WpDyjX487TcjH8oWEo5bGWkRkmhk91XRTBa6BdDkw0Sd6GrJLwh/8ef/L/6WhiRuOkbV/vuxmAGHAx0MXA771fYuB633DAlwN6
Dhg4AFM4zG9G7HvY+AAAAA==`,
    },
  ],
}
```
