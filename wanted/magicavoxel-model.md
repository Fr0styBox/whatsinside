# MagicaVoxel model (.vox)

Models built from little cubes, made with the free program MagicaVoxel and used in many small games. A `.vox` file is easy to read and fun to draw.

**What people would like to see:** a picture of the model from above (the top cube of every column), how many cubes it has and how big it is.

## How the file is built

All numbers have the small end first.

| Bytes | What it is |
|---|---|
| 4 | `VOX ` with a space |
| 4 | version, 150 or 200 |

Then comes one block called `MAIN`, and all the others are inside it. Every block looks like this:

| Bytes | What it is |
|---|---|
| 4 | its name |
| 4 | length of its contents |
| 4 | length of all the blocks inside it |
| … | the contents, then the blocks inside |

The ones that matter:

| Name | Contents |
|---|---|
| `SIZE` | three numbers of 4 bytes: wide, deep, high |
| `XYZI` | 4 bytes for the number of cubes, then 4 bytes for each cube: across, back, up, colour |
| `RGBA` | 256 colours with 4 bytes each: red, green, blue, solid |

The whole description: [github.com](https://github.com/ephtracy/voxel-model/blob/master/MagicaVoxel-file-format-vox.txt)

## Good to know

- Colour number 1 is the **first** of the 256 colours. Everybody trips over that once.
- There can be several pairs of `SIZE` and `XYZI`, one for each model.
- `RGBA` comes after the cubes, so collect first and draw at the end.
- Files without `RGBA` use a list of standard colours. Grey is fine for a start.
- A picture from the side, with all three directions, would be even nicer. That is up to you.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'MagicaVoxel model',
  names: ['*.vox'],
  starts: '56 4F 58 20',
  shelf: '3D and drawing',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://github.com/ephtracy/voxel-model/blob/master/MagicaVoxel-file-format-vox.txt'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.expect('Signature', 'VOX ')
    f.u32('Version')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'shell.vox',
      about: 'A small shell of 52 cubes, worked out with a few lines of Python for this page.',
      expect: ['Cubes: 52', '6 × 6 × 3', '(picture'],
      data: `gz:
H4sIAAAAAAACAy2TZVCWURCF7977fmBgYBeKYmIrdgIioAIKioDd3d2BgdiiYHcr2N3djYHdHdg58zifuDNnz8zZZ3Zmf2xoUJhrrFIqwNM/UCmlLJtSIf4R
Pk4qpRz+yyilwsIj/BP/5x72ppUoo0TELhHRSkTbXWux50ZEjNZiKRHLPlaiRaUgdkgr0fofrrVRoo2INlprS4m285bW2qbEKCVGVMo60dpoJUb/W62NUWKM
iDFaG0uJsUSMpbWxKbHELhFLK7G03bW2jBLLiFhGa8tSYlkiNq3EZpQE+3p5KivlviQ/d5KjXVBKISJorTHGYFkWNpsNBwcHHB0dSZUqFalTpyZNmjSkTZsW
Jycn0qVLR/r06cmQIQMZM2bE2dmZTJkykTlzZrJkyULWrFnJli0b2bNnJ0eOHOTMmZNcuXKRO3du8uTJg4uLC3nz5iVfvny4urqSP39+ChQogJubGwULFqRQ
oUIULlyYIkWKULRoUYoVK4a7uzvFixenRIkSlCxZklKlSlG6dGnKlClD2bJlKVeuHOXLl8fDw4MKFSpQsWJFKlWqROXKlalSpQpVq1alWrVqVK9enRo1alCz
Zk1q1apF7dq18fT0xMvLC29vb+rUqYOPjw9169bF19cXPz8//P39qVevHvXr16dBgwYEBAQQGBhIUFAQDRs2pFGjRgQHBxMSEkLjxo1p0qQJoaGhNG3alLCw
MMLDw4mIiKBZs2Y0b96cFi1a0LJlS1q1akXr1q1p06YNbdu2pV27drRv354OHTrQsWNHOnXqROfOnenSpQtdu3alW7dudO/enR49etCzZ0969epF79696dOn
D3379qVfv37079+fAQMGMHDgQAYNGsTgwYMZMmQIQ4cOZdiwYQwfPpwRI0YwcuRIRo0axejRoxkzZgxjx44lMjKScePGMX78eCZMmMDEiROJiopi0qRJREdH
M3nyZKZMmcLUqVOZNm0a06dPZ8aMGcycOZNZs2YRExPD7NmzmTNnDrGxscTFxTF37lzmzZvH/PnzWbBgAQsXLmTRokUsXryYJUuWsHTpUpYtW8by5ctZsWIF
K1euZNWqVaxevZo1a9awdu1a1q1bx/r169mwYQMbN24kPj6ehIQENm3axObNm9myZQtbt25l27ZtbN++nR07drBz50527drF7t272bNnD3v37mXfvn3s37+f
AwcOcPDgQQ4dOsThw4c5cuQIR48e5dixYxw/fpwTJ05w8uRJTp06xenTpzlz5gxnz57l3LlznD9/ngsXLnDx4kUuXbrE5cuXuXLlClevXuXatWskJiZy/fp1
bty4wc2bN7l16xZJSUncvn2bO3fucPfuXe7du8f9+/d58OABDx8+5NGjRzx+/JgnT57w9OlTnj17xvPnz3nx4gUvX77k1atXvH79mjdv3vD27VvevXvH+/fv
+fDhA8nJyXz8+JFPnz7x+fNnvnz5wtevX/n27Rvfv3/nx48f/Pz5k1+/fvH792/+/Plj/3n1F1MCBYsYBQAA`,
    },
  ],
}
```
