# Java class (.class)

What the Java compiler makes out of code. Everybody who has worked with Java knows the message “has been compiled by a more recent version”, and the number that explains it is right at the start of this file. The first four bytes are `CAFEBABE`.

**What people would like to see:** for which version of Java it was made, the name of the class, its fields and methods with their types, and the texts in it.

## How the file is built

All numbers have the big end first (`f.big()`).

| Bytes | What it is |
|---|---|
| 4 | `CA FE BA BE` |
| 2, 2 | small version and version. Version minus 44 is the version of Java: 52 is Java 8 |
| 2 | entries in the list of words and numbers, **plus one** |
| … | that list, see below |
| 2 | marks: `1` public, `10` final, `200` interface, `400` abstract (hex) |
| 2, 2 | this class and the one it builds on, as numbers in the list |
| 2, then 2 for each | interfaces |
| 2, then the fields | |
| 2, then the methods | |
| 2, then the extras | |

A field or a method: 2 bytes each for marks, name, type and the number of its extras, then the extras. An extra: 2 bytes for its name, 4 for its length, and the contents.

An entry of the list starts with 1 byte for its kind:

| Kind | Then |
|---|---|
| 1 words | 2 bytes for the length, then the words |
| 3, 4 | a number of 4 bytes |
| 5, 6 | a number of 8 bytes. It takes up **two** places in the list |
| 7 class, 8 text, 16, 19, 20 | 2 bytes: the number of another entry |
| 9, 10, 11, 12, 17, 18 | 2 and 2 bytes |
| 15 | 1 and 2 bytes |

The whole description: [docs.oracle.com](https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-4.html)

## Good to know

- The list counts from 1. Put `null` in front, and add another `null` after every number of 8 bytes.
- The name of a class is found in two steps: entry 7 points to an entry 1 with the words.
- Types are short: `(I[Ljava/lang/String;)V` takes an `int` and a `String[]` and gives nothing back. Turning that into words makes the table much nicer.
- The instructions inside the methods can stay a plain `f.bytes()`.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Java class',
  names: ['*.class'],
  starts: 'CA FE BA BE 00 ??',
  spot: (f) => f.u16big(6) >= 45 && f.u16big(6) < 100,
  shelf: 'Programs',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-4.html'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.big().expect('Signature', [0xca, 0xfe, 0xba, 0xbe])
    f.u16('Small version')
    const version = f.u16('Version')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'TideClock.class',
      about: 'A tiny clock for the tide, written for this page and compiled with a normal Java compiler.',
      expect: ['Java 8', 'TideClock', 'main', 'high tide'],
      data: `gz:
H4sIAAAAAAACA22RX08TQRRHz91t2e6y1aWVP4oKKEq3mvTFN4yJ6YskGoyLTYhPQzspC9tdUgbUr+OLr0oQEk38AH4oY2ZpYgjMwyQ3+c05d+798/fnb+AZ
TwMcXI9KSJUpIdpTx6qTqXzY2dzZ030jTD1P89S8ENxW3KtRE/zddLi7bNKB9gmY9ghD6twQ/K10oLtZ0d8XKrkaaaHx+j8xMeM0H67XiIRaVnycIBo0PW6F
zDJ3qYHk86HRI8EtjowwewFKi87bcZqbxIy1Gq0HBLj2uh1yh0Wr1Z9surURXzUH3OO+x1LIMitC8xqi4B3YKsst5Coi7gnVV5vv3yWCbAj1bpEfGpWbnsqO
tAuEQqVbDLRQT4zq779RB1tqJ9Me8eXvlUChMlJpLsy1PlxnYwW7InBY4AEPEVbL6hGOHTrgInZ5CI+BeRwEmG6fI+2G9wP/O/aIHdAkFOOU0GgxCr8QtE/x
v1Jt3PxW5tYAD6f+0qOFT5snk2dLpQuaJ8z8Itg+Zz7yz1g44+6Fg39LU9j2WQIAAA==`,
    },
  ],
}
```
