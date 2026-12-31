// A torrent is written in "bencode": i12e is the number 12, 4:spam is a word with
// four letters, l…e is a list and d…e is a list of names with values.
const KNOWN = {
  announce: 'Tracker', 'announce-list': 'More trackers', 'created by': 'Made with', 'creation date': 'Made on', comment: 'Comment', info: 'What is shared', name: 'Name', 'piece length': 'Size of a piece', pieces: 'Checksums of the pieces',
  files: 'Files', length: 'Length', path: 'Path', private: 'Private', 'url-list': 'Also on the web at', encoding: 'Letters are stored as', source: 'Source', nodes: 'Starting points', md5sum: 'Checksum',
}

const isWords = (bytes) => bytes.every((b) => b >= 32 || b === 9 || b === 10 || b === 13)

function read(f, label, deep = 0) {
  if (deep > 60) f.stop('Lists are inside each other too deeply.')
  const first = f.peek(1)[0]
  if (first === 0x69) {
    let length = 1
    while (length < 24 && f.peek(1, f.pos + length)[0] !== 0x65) length++
    const text = f.text(label, length + 1, 'A number, between i and e.', { as: 'ascii' })
    if (!/^i-?\d+e$/.test(text)) f.stop('There should be a number here.')
    return Number(text.slice(1, -1))
  }
  if (first === 0x6c) return f.group(label, 'A list, from l to e.', () => {
    f.expect('Start of the list', 'l')
    const out = []
    while (!f.next('e')) out.push(read(f, 'Item', deep + 1))
    f.expect('End of the list', 'e')
    return out
  })
  if (first === 0x64) return f.group(label, 'Names with values, from d to e.', () => {
    f.expect('Start', 'd')
    const out = {}
    while (!f.next('e')) {
      const key = String(read(f, 'Name', deep + 1))
      out[key] = read(f, KNOWN[key] || key, deep + 1)
    }
    f.expect('End', 'e')
    return out
  })
  let digits = 0
  while (digits < 12 && f.peek(1, f.pos + digits)[0] >= 0x30 && f.peek(1, f.pos + digits)[0] <= 0x39) digits++
  if (!digits) f.stop('This is not written the way torrents are.')
  const length = parseInt(f.text(`Length of “${label}”`, digits, undefined, { as: 'ascii' }), 10)
  f.expect('Colon', ':')
  if (length > 200_000 || !isWords(f.peek(Math.min(length, 400)))) return f.bytes(label, length)
  return f.text(label, length)
}

export default {
  name: 'Torrent file',
  names: ['*.torrent'],
  shelf: 'Archives',
  story: 'A torrent doesn’t hold the files you want. It holds their names, their sizes and a fingerprint for every piece, so that a torrent program can collect the pieces from other people and check that they are right.',
  tip: 'Here you can see what you would get before you start a download. To get the files you need a torrent program such as qBittorrent or Transmission.',
  sources: ['https://www.bittorrent.org/beps/bep_0003.html'],
  by: 'matrixlolz',

  spot: (f) => f.has('d') && f.u8(1) >= 0x31 && f.u8(1) <= 0x39 && (f.find('4:info') > 0 || f.find('8:announce') > 0),

  read(f, show) {
    const torrent = read(f, 'Torrent')
    const info = torrent.info
    if (!info || typeof info !== 'object') f.stop('This torrent doesn’t say what it shares.')
    const files = Array.isArray(info.files) ? info.files.map((x) => [[x.path].flat().join('/'), x.length]) : info.length === undefined ? [] : [[info.name, info.length]]
    const total = files.reduce((n, [, length]) => n + (Number(length) || 0), 0)
    const size = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${(n / 1e3).toFixed(1)} kB`)

    show.fact('Name', info.name)
    if (files.length) show.fact('Files', `${files.length}, together ${size(total)}`)
    if (torrent['creation date']) show.fact('Made on', new Date(torrent['creation date'] * 1000))
    show.fact('Made with', torrent['created by'])
    show.fact('Comment', torrent.comment)
    show.fact('Pieces', info.pieces?.length && `${Math.floor(info.pieces.length / 20)} of ${size(info['piece length'])}`)
    if (info.private === 1) show.fact('Private', 'yes, it only works with its own tracker')
    if (files.length) show.table('Files', ['Name', 'Size'], files.map(([name, length]) => [name, size(length)]))
    const trackers = [...new Set([torrent.announce, ...(torrent['announce-list'] || []).flat()].filter(Boolean))]
    if (trackers.length) show.table('Trackers', ['Address'], trackers.map((t) => [t]))
    if (f.left) f.unknown(f.left)
  },

  samples: [
    {
      name: 'Garden recordings.torrent',
      about: 'Made by hand for this page. There is nothing to download.',
      expect: ['Files: 3, together 4.7 MB', '2026/morning blackbird.flac | 3.1 MB', 'udp://tracker.example.org:1337/announce'],
      data: `gz:
H4sIAAAAAAACA42Qv2sUQRTHGxFB8F+4QVAOMbs7+9tXiAYxYiHaXWMxN/Nud8jsm2VmDiNidSAIIW1AsBBiLMXqCsFWQUOwtLXVRrATQS5nEpAUvvLx+Xzh
+1U1CCI7JYnZFZiqHuI4OCHX0UW4IbreYGRdAzzLqviQ5NmRtGK0D8b8v4smK6ENofcn0IThGMQKpO06pFDksKqd8kyQYk5ouswcSusUKqaJhRZZI5xCithN
h8iCZb4VDiOegHQoAio2fpgW0ApSK51QyCbWsQetCF6T12rR6ADUlpgSATWv6mR5mIOmiVUFTLRBb1QJBqkJrc54XlRpjTn0IrQmhzRJyzSFzjrS1LCxEXJ9
rJ2KJkZIxGOTL7wy/8fksOjG7LKRb/EEMU2OLM7BoVCswyhsBETMgUSHvIK1gzH+bqSp8TyFXqNEdhiT5HVRlVgu354nCbyvX7+69ftrtPNy/nj3PP985sWT
/fn2tS+n92/wszO8ev/OYCgvnPs4ij+l1y8+otFk8KubfRvek29np9bk09Fgb/iM3zbft5vu0s/Bu515tVXnMdz98GNVbj7v96ZvdhH/AFvQ/R9wAgAA`,
    },
  ],
}
