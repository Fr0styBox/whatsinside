# Sport activity (.fit)

Garmin watches, bike computers and Zwift save every run and ride as a `.fit` file. It is the whole story of a training: where, how high, how fast, and how the heart did. To look into your own you have to upload it somewhere. Not here.

**What people would like to see:** the sport, when it started, how long and how far it was, the heart rate, and the way as a line on a picture. A word of warning that the file knows where people live would be kind.

## How the file is built

| Bytes | What it is |
|---|---|
| 1 | length of this header, 12 or 14 |
| 1, 2 | versions |
| 4 | length of the data, small end first |
| 4 | `.FIT` |
| 2, only if the header has 14 | checksum |

Then come messages, and 2 bytes with a checksum at the end. A message is either a **plan** or **data**. Its first byte tells: with bit `40` (hex) it is a plan, and the lowest 4 bits are the number of the plan.

A plan:

| Bytes | What it is |
|---|---|
| 1 | empty |
| 1 | 0 small end first, 1 big end first |
| 2 | what the messages are about: 0 the file, 18 the whole activity, 20 one moment |
| 1 | how many fields |
| 3 for each | number of the field, its length in bytes, and its kind |

Data is nothing but the fields, in the order of the plan with the same number. Kinds (in hex): `00` `02` `0A` one byte, `83` `84` two bytes (with and without a sign), `85` `86` `8C` four bytes, `88` a number with a fraction.

| About | Field | What it is |
|---|---|---|
| 20, a moment | 253 | when, in seconds since the end of 1989 (add 631065600 for seconds since 1970) |
| | 0, 1 | latitude and longitude. Times 180, divided by 2 to the power of 31, gives degrees |
| | 2 | height: divide by 5, take away 500, and you have metres |
| | 3 | heart rate |
| 18, the whole | 2 | when it started |
| | 7 | how long, in thousandths of a second |
| | 9 | how far, in centimetres |
| | 5 | the sport: 1 running, 2 cycling, 5 swimming |

The whole description: [developer.garmin.com](https://developer.garmin.com/fit/articles/fit-protocol/fit_protocol.html)

## Good to know

- Keep the plans in an object, `plans[number] = fields`. A plan can be replaced by a new one with the same number.
- A number with all bits on (255, 65535 …) means “not known”.
- With bit `20` a plan has extra fields from other makers after the normal ones, built the same way. With bit `80` the first byte is a short form for data: bits 5 and 6 are the number of the plan.
- A kind you don’t know is no problem: the plan says how many bytes to skip.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Sport activity (Garmin FIT)',
  names: ['*.fit'],
  starts: { at: 8, bytes: '2E 46 49 54' },
  shelf: 'Maps and sport',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://developer.garmin.com/fit/articles/fit-protocol/fit_protocol.html'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    const length = f.u8('Length of the header')
    f.u8('Version')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'morning-run.fit',
      about: 'An invented run around a circle in the middle of the Pacific Ocean, put together for this page. Nobody ever ran there.',
      expect: ['running', '4 minutes', '1.12 km', '(picture'],
      data: `gz:
H4sIAAAAAAACAzVRO0gDQRR877JR04j4K6wsUkoKQbC5ZRMWwWAlUfAIRInFIWgTCUrEjSE5LFKoIFhowEaSLo0g1haCIGIauWVLUWxEbSwU9G435TDM583r
H8/0+QiQmJnNxCcZAAABBLSqhHgRUgeC8OoL/kgAkgDDEP0lHpAakpplVSNoYcC2OVV2KdnsxDbw0xf8IUvVdjHABfzxBU8XqKq4Ad7CHin4iUdVej7AOzgg
BXePqVqYCrDAMSn4VYOqs6EA72FcCv58TtX6O2t2YhVMGJ7esZCfNnqvxUJ9yvgf1lnoPyd1/lKRhfmLUvdbcVnYb1nq/o08C/uvScEPJrq8i5tS8JHRrn4V
d6Xgt1bXP4f7UvDvL9vkZ/FICt58s00/B0+l4KUX2/R38MLw+j4H20av78/itfHX++TwxuTr/fJ4b/rpfd0UwGD4FIt4vcSLES+KYD39jxI8ptyKQPkSAdXH
H/RyNGLqAQAA`,
    },
  ],
}
```
