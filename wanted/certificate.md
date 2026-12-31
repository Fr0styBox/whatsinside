# Certificate (.cer, .der)

The ID card of a website or a program. Windows shows one with a double click, other systems don’t, and the most common question is simply: until when is it valid?

**What people would like to see:** who it belongs to, who signed it, from when until when it is valid, and for which addresses.

## How the file is built

A certificate is built from one simple idea, called DER. Every value looks like this:

| Bytes | What it is |
|---|---|
| 1 | what kind of value it is |
| 1 or more | the length. Under 128 it is the length itself. `81` means that the next byte is the length, `82` the next two bytes, big end first |
| that many | the contents |

If the bit `20` (hex) of the first byte is on, the contents are again values, one after the other. The most important kinds: `02` number, `03` bits, `04` bytes, `06` a code, `0C` `13` `16` words, `17` a date like `261231235959Z`, `18` the same with four digits for the year, `30` a list, `31` a set.

The outer list has three parts, and the first one is the interesting one: version (a value of the kind `A0`, not always there), number, way of signing, **who signed it**, **valid from and until**, **who it belongs to**, key, extras.

Names are lists of pairs, a code and words. Codes are written in a packed way: the first byte is `first × 40 + second`, after that 7 bits from each byte, going on as long as the highest bit is on. `55 04 03` is 2.5.4.3, the name. 2.5.4.6 is the country, 2.5.4.10 the organisation. The addresses are in the extra 2.5.29.17.

The whole description: [rfc-editor.org](https://www.rfc-editor.org/rfc/rfc5280), [letsencrypt.org](https://letsencrypt.org/docs/a-warm-welcome-to-asn1-and-der/)

## Good to know

- Write one function that reads one value and calls itself for lists. It gives you back a tree, and then you pick out what you want to show.
- Limit how deep it may go (40 is plenty), and never trust a length that is bigger than `f.left`.
- The contents of an extra are bytes (`04`), and in these bytes is another value.
- Files that start with `-----BEGIN CERTIFICATE-----` hold the same as text. They could be a second step.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Certificate (DER)',
  names: ['*.cer', '*.der', '*.crt'],
  starts: '30 82 ?? ?? 30 82',
  shelf: 'Data',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://www.rfc-editor.org/rfc/rfc5280', 'https://letsencrypt.org/docs/a-warm-welcome-to-asn1-and-der/'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.big()
    const kind = f.u8('Kind of value', '30 is a list.')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'tides.example.com.cer',
      about: 'Made with OpenSSL for the example address tides.example.com. It signs itself, and its key was thrown away.',
      expect: ['tides.example.com', 'Tide Clock Club', '2028'],
      data: `gz:
H4sIAAAAAAACAzNoYhIyaGLcsYCZiZGJSSR/NTfTzYJ+jU/LdmQb5Sce793D9diAi41Dq83jnC0LM5OBsyG3AScbcygLmzCTp5+hhIEYiMPFwx+SmZKq4JyT
n5yt4JxTmmQoZSABkmHmESzJTEkt1kutSMwtyEnVS87PNZAT5zUyMzQyNjQwMjY1MYgS5zWyMDQyNoByqWNJpIEwGzvY3UyMUA8wM7IzOzGwPMhb+3zz51bR
zof35+qUPW1/4Ft9JXBb3swVku+Os5jWpPFEm91SPfPad3GHjX/Cf8Vqx/lbpq/I+7tfVTsqb9/9P+mLGzsNGtsMZNmYQ2X5WMRYRJacX+DBH9bxNJbzr6Ph
1w/6Ug/8vxjIg6SVWSQMxBqwK+AHKRBmZPzPwmrAzMj438AYJCDIomOg1YTpnybR8vJyPUxvIkUOsweDgSuTgkd123GleHaj6Pc23+Icnm358mJTjKrH22Pn
v3NW3Mrvz2NSZDjPeblp5aXHSjc915Q5TVuyeHnALhnhRxPsfUpTtjcazpsHAF+9IKwWAgAA`,
    },
  ],
}
```
