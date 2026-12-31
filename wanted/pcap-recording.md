# Network recording (.pcap)

When something is wrong with a network, people record what goes over the wire with Wireshark or tcpdump, and send the `.pcap` around. A quick look at who talks to whom is often all that is needed.

**What people would like to see:** a table with the time, from whom, to whom, the kind (TCP, UDP) and the size of each packet.

## How the file is built

The first four bytes say which end comes first: `D4 C3 B2 A1` is small end first, `A1 B2 C3 D4` is big end first.

| Bytes | What it is |
|---|---|
| 4 | the signature |
| 2, 2 | version, 2 and 4 |
| 8 | empty |
| 4 | the longest packet that was kept |
| 4 | kind of network: 1 is Ethernet |

Then one packet after the other:

| Bytes | What it is |
|---|---|
| 4, 4 | when: seconds since 1970, and millionths of a second |
| 4 | how many bytes were kept |
| 4 | how many there were |
| that many | the packet |

An Ethernet packet has 6 bytes for the receiver, 6 for the sender and 2 for what is inside (`0800` is IPv4). From here on the big end comes first, always. IPv4 goes on like this:

| Bytes | What it is |
|---|---|
| 1 | the right half times 4 is the length of this part, mostly 20 |
| 1, 2, 2, 2, 1 | service, length, number, pieces, hops left |
| 1 | what it carries: 1 ICMP, 6 TCP, 17 UDP |
| 2 | checksum |
| 4, 4 | from and to, as in 192.0.2.10 |

TCP and UDP both start with 2 bytes for the port of the sender and 2 for the port of the receiver.

The whole description: [ietf.org](https://www.ietf.org/archive/id/draft-gharris-opsawg-pcap-01.html)

## Good to know

- After each packet, `f.pos = end` makes sure that the next one starts at the right place, whatever was in this one.
- `f.numbers('From', 4, 1).join('.')` reads an address.
- IPv6 is `86DD`, with addresses of 16 bytes. A good second step.
- Newer recordings end in `.pcapng` and are built differently. They would be a reader of their own.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Network recording (PCAP)',
  names: ['*.pcap', '*.cap'],
  starts: ['D4 C3 B2 A1', 'A1 B2 C3 D4'],
  shelf: 'Data',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://www.ietf.org/archive/id/draft-gharris-opsawg-pcap-01.html'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.peek(1)[0] === 0xa1 ? f.big() : f.little()
    f.u32('Signature')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'three-packets.pcap',
      about: 'Three made-up packets between addresses that are kept free for examples, put together for this page.',
      expect: ['192.0.2.10', 'UDP', 'TCP'],
      data: `gz:
H4sIAAAAAAACA7tyeNNCJgYWBhj4/5+BgRHEWCqRVcHAwKAHxUwgMSYwycjB4MrAoABS5iD4recAAxPXAQYm08MBDKYMPAwMJZkpqSDdM/SYiNNtCjKBAaSf
h4EhIzM9g3GpRFaHMAODGQMEY+jWAOtm6+sC6TxmnMJ+OJBxNwPU4QFMvz6AaACDro9t2gAAAA==`,
    },
  ],
}
```
