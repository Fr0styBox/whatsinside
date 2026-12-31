# Mac icon (.icns)

Every app on a Mac has its icon in an `.icns` file, in several sizes from 16 to 1024 dots. Designers need the biggest one, and on Windows nothing opens the file.

**What people would like to see:** which sizes are in it, and every picture as a file that people can open here or save.

## How the file is built

All numbers have the big end first (`f.big()`).

| Bytes | What it is |
|---|---|
| 4 | `icns` |
| 4 | length of the whole file |

Then one block after the other, until the file ends:

| Bytes | What it is |
|---|---|
| 4 | four letters for the size, see below |
| 4 | length of the block, **with** these eight bytes |
| length - 8 | the picture |

`icp4` 16, `icp5` 32, `icp6` 64, `ic07` 128, `ic08` 256, `ic09` 512, `ic10` 1024. The sharp ones for good screens are `ic11` 32, `ic12` 64, `ic13` 256 and `ic14` 512. There are more, old ones in the description.

The whole description: [en.wikipedia.org](https://en.wikipedia.org/wiki/Apple_Icon_Image_format)

## Good to know

- The pictures are mostly PNG files (they start with the byte `89` in hex). Give them to `show.file('128.png', bytes)`, and the reader for PNG shows them.
- Pictures in older formats can stay a plain `f.bytes()`.
- A length under 8 would send your loop in circles for ever. `f.stop('…')` ends it calmly.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Mac icon (ICNS)',
  names: ['*.icns'],
  starts: '69 63 6E 73',
  shelf: 'Mac',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://en.wikipedia.org/wiki/Apple_Icon_Image_format'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.big().expect('Signature', 'icns')
    f.u32('Length of the file')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'crab.icns',
      about: 'A crab in three sizes, drawn with a few lines of Python for this page.',
      expect: ['128.png (691 bytes)', '32 × 32'],
      data: `base64:
aWNucwAABGNpY3A0AAAAqYlQTkcNChoKAAAADUlIRFIAAAAQAAAAEAgGAAAAH/P/YQAAAGhJREFUeNpjYBge4EOX7P8PXbL/yVHPhKwRxpaQUcAwDCaGrp6J
UtczIpsqUPaYEWbbQR0uFIX2V74xvHjyAEM9I7qJNz208IaF+o5rKHqYSNGMTQ3FYUBdA9D9R0wYMBLrV2IMH6IAAL3mNmayTbSyAAAAAElFTkSuQmCCaWNw
NQAAAPeJUE5HDQoaCgAAAA1JSERSAAAAIAAAACAIBgAAAHN6evQAAAC2SURBVHjaY2AYBaNgpANGGONDl+x/ZAmBsseM1LQIl/lM2CRxiVHLcmQxRkIWwVwq
IaPwn4GBgeHFkwd4QwZdHSHzmQY6DYw6AG88IecEWNwe1OHCa6D9lW8M6GkFn/lMuLIcNbMhPvOJsuSmhxZZWVJ9xzVGitMAuZYTq5eJVpYTawYTLS0nxqzR
cmDwOoCYLESN7MhEaT6mtCxgokZhQtOCiFxHEKuHkdoFCzXTzigYBSMDAACgnlkmP2RFlAAAAABJRU5ErkJggmljMDcAAAK7iVBORw0KGgoAAAANSUhEUgAA
AIAAAACACAYAAADDPmHLAAACeklEQVR42u3dsW7UQBAG4Hh0FVVKCiLRISHegZYnykPkiWh5B4REhxQKylS0oYp0gtwdju2dXc/3lYnOvp39d9Y++XRXVwAA
AAAAAAAAAAAAwKimuS94uLt5PPf/69v7SVm3s3b9pzVOKgy5k76k/rHVyZe+ljb1n1pNnm6Qu3hO1T9arVzdILdWp44ZLSdKCHJr9Nyxo/UECUFubf4+Ryi7
zwFSVub/XhS+fvP27Pv69fNH6sXlWu8vq/6R1ZZtBbm1eDqnLaA4AagegMxWbBvIrcHD3c2jDmALQAAQAAQAAUAAqBWAzAc1PCSSW4Pr2/tJB7AFUD4AGW1I
+8+txdM5D8d/aPW5dOsBf//0/kXjevf529RyQjLqf9jTSnrpRM89XstgbO2fgWydwrmr/9ITN18+vEot4Mevv8/+f+4TS63rHy3bs30/t0bPHTtavQmTn1ur
U8c8XHrB0pZk4pfVbev6x5YTuHTy176oG/HCdOv6d/n18OOiXbrI6v0i8Pj9rXH3kPL18FFv43rV021kmPzaYw0FqT3mUIjaYw+TXzsEYfJrhyBMfu0QhMmv
HQJPBBUXVn/tLhAmv3YIbAG2AARA+y+7DegAOgACoP2X3QZ0AB0AAUAAEAAEAAFAANa0p69St9aidjqADoAA2AZKtn8dAAEQgJ21NO2/4w4gBP3VyBZgC9h3
wq3+DjuAEPRTk6g2YJPf0TWAEOTXIKoXoPrYQyFqjzkUpPZYuyz6Xr9L0GPIu151ewlCz90tFK72GIYp8GjdYJTwDrnCeg3DiB1r+BabHYbRt6ld3Xq1CsOu
fzRqj0b42TgAAAAAAAAAAAAAAIC5/gDDikPyEmrY/QAAAABJRU5ErkJggg==`,
    },
  ],
}
```
