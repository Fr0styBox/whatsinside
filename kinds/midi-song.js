const PLAYS = ['Piano', 'Bells and xylophone', 'Organ and accordion', 'Guitar', 'Bass', 'Strings', 'Orchestra and choir', 'Brass', 'Saxophone and oboe', 'Flute', 'Synth lead', 'Synth pad', 'Synth effect', 'Instruments of the world', 'Drums and percussion', 'Sound effects']
const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const META = { 0: 'Number', 1: 'Words', 2: 'Copyright', 3: 'Name of the track', 4: 'Instrument', 5: 'Singing', 6: 'Marker', 7: 'Cue', 32: 'Channel', 33: 'Port', 47: 'End of the track', 81: 'Speed', 84: 'Start time', 88: 'Beat', 89: 'Key', 127: 'Only for the maker’s program' }
const name = (n) => NOTES[n % 12] + (Math.floor(n / 12) - 1)

export default {
  name: 'MIDI song',
  names: ['*.mid', '*.midi', '*.kar', '*.rmi'],
  starts: '4D 54 68 64',
  shelf: 'Music',
  story: 'A MIDI file holds no sound at all. It is like sheet music: which key to press, when, how hard, and on which instrument. The device that plays it makes the sound, and that is why the same song sounded different on every computer.',
  tip: 'MuseScore turns it into sheet music. VLC and most music programs play it.',
  sources: ['https://midi.org/standard-midi-files-specification'],
  by: 'matrixlolz',

  read(f, show) {
    f.big()
    const { tracks, ticks } = f.group('Header', () => {
      f.expect('Signature', 'MThd')
      f.u32('Length', 'Always 6.')
      f.pick('Kind', 2, { 0: 'everything in one track', 1: 'several tracks at the same time', 2: 'several songs' })
      const tracks = f.u16('Tracks')
      const ticks = f.u16('Steps in a quarter note')
      return { tracks, ticks: ticks & 0x8000 ? 480 : ticks || 480 }
    })
    const length = (label) => {
      let n = 0
      const from = f.pos
      f.quiet(label, 'Seven bits in each byte. The top bit says that another byte follows.', () => {
        for (let i = 0; i < 4; i++) { const b = f.u8(label); n = n * 128 + (b & 127); if (b < 128) break }
        return n
      })
      if (f.pos === from + 4 && f.peek(1, f.pos - 1)[0] > 127) f.stop('A length in this song never ends.')
      return n
    }

    const notes = [], speeds = [], list = []
    for (let t = 0; t < tracks && f.left >= 8; t++) {
      f.group('Track', (node) => {
        f.expect('Signature', 'MTrk')
        const end = f.pos + 4 + f.u32('Length')
        const track = { name: '', notes: 0, plays: new Set() }
        const open = new Map()
        let time = 0, running = 0
        const sing = []
        while (f.pos < end) {
          f.group('Event', (event) => {
            time += length('Wait')
            let what = f.peek(1)[0]
            if (what >= 0x80) { f.u8('What'); if (what < 0xf0) running = what } else what = running
            const channel = what & 15
            const kind = what >> 4
            if (what === 0xff) {
              const type = f.pick('Note about the song', 1, META)
              const size = length('Length')
              event.value = META[type]
              if (type >= 1 && type <= 7) {
                const words = f.text(META[type], size, undefined, { as: 'utf8' })
                if (type === 3) track.name ||= words
                if (type === 5 || (type === 1 && /^[\\/@]|\s$/.test(words))) sing.push(words)
                if (type === 2) show.fact('Copyright', words)
              } else if (type === 0x51 && size === 3) speeds.push([time, f.u24('Speed', 'Millionths of a second for each quarter note.')])
              else if (type === 0x58 && size === 4) { const top = f.u8('Beats in a bar'); show.fact('Beat', `${top}/${2 ** f.u8('Beat is a', 'As a power of two.')}`); f.bytes('Clicks', 2) }
              else f.bytes(META[type] || 'Contents', size)
            } else if (what === 0xf0 || what === 0xf7) { event.value = 'Message for one device'; f.bytes('Message', length('Length')) }
            else if (kind === 9 || kind === 8) {
              const note = f.u8('Key'), hard = f.u8('How hard')
              const key = channel * 128 + note
              if (kind === 9 && hard) { event.value = `${name(note)} down`; open.set(key, { from: time, note, channel, hard, track: t }) }
              else {
                event.value = `${name(note)} up`
                const start = open.get(key)
                if (start) { notes.push({ ...start, to: time }); open.delete(key); track.notes++ }
              }
            } else if (kind === 0xc) { const play = f.u8('Instrument'); track.plays.add(channel === 9 ? 'Drums' : PLAYS[play >> 3]); event.value = 'Choose an instrument' }
            else if (kind === 0xd) { f.u8('Pressure'); event.value = 'Pressure' }
            else if (kind === 0xa) { f.u8('Key'); f.u8('Pressure'); event.value = 'Pressure on one key' }
            else if (kind === 0xb) { f.u8('Knob'); f.u8('Value'); event.value = 'Turn a knob' }
            else if (kind === 0xe) { f.u16('Bend'); event.value = 'Bend the tone' }
            else f.stop('This song holds an event that means nothing.')
          })
        }
        node.value = track.name || (track.notes ? `${track.notes} notes` : 'no notes')
        if (sing.length) show.words('Words to sing', sing.join('').replace(/[\\/]/g, '\n').trim())
        list.push(track)
      })
    }
    if (f.left) f.unknown(f.left)

    // From steps to seconds: the speed can change in the middle of the song.
    speeds.sort((a, b) => a[0] - b[0])
    if (!speeds.length || speeds[0][0] > 0) speeds.unshift([0, 500_000])
    const starts = []
    speeds.reduce((sum, [at], i) => { const s = i ? sum + ((at - speeds[i - 1][0]) / ticks) * (speeds[i - 1][1] / 1e6) : 0; starts.push(s); return s }, 0)
    const seconds = (time) => { let i = speeds.length - 1; while (i && speeds[i][0] > time) i--; return starts[i] + ((time - speeds[i][0]) / ticks) * (speeds[i][1] / 1e6) }
    for (const n of notes) { n.a = seconds(n.from); n.b = seconds(n.to) }
    const total = notes.reduce((max, n) => Math.max(max, n.b), 0)

    show.fact('Length', `${Math.floor(total / 60)}:${String(Math.round(total % 60)).padStart(2, '0')} minutes`, { first: true })
    show.fact('Speed', `${Math.round(6e7 / speeds[0][1])} beats a minute`)
    show.fact('Notes', notes.length)
    show.table('Tracks', ['Name', 'Notes', 'Played by'], list.map((t) => [t.name, t.notes, [...t.plays].join(', ')]))
    if (notes.length) {
      show.picture('The notes, high ones at the top', roll(notes, total))
      show.sound('Listen (plain tones, first 40 seconds)', tones(notes, Math.min(total + 0.5, 40)))
    }
  },

  samples: [
    {
      name: 'ode-to-joy.mid',
      about: 'Typed in for this page. Beethoven wrote it in 1824, so it is free for everybody.',
      expect: ['Speed: 120 beats a minute', 'Notes: 46', 'Melody | 30 | Flute'],
      data: `gz:
H4sIAAAAAAACA7WQvWoCQRRGv3UWE/IE6ZzCboNrgqDlYDHo4LAJWIhVEvaKkJCRVYTtFJFp10fIm8Q3yZtMmCjLJnXSncv57g9Xj+cpgDoCsOBTj7MXAEM4
dpWkxFeGK5PDPbCLdw43CcPa9SVcrdknWs3Nmt5u+G3vrtPiMiPiM5NxWlOWP5s0b8HFOA0MGnCsrunVpDk+hihG093jZoQKaA8aKBIPSRVKVYaVBwUUAw+D
KpSqsmJ/f+7aLr6VmlrxO/PvZyh/xim8XZzDVngo34QNHAv7T8sljhEObWlFG+hKK7pAJK2IgFhaEQN/435WLsYXqCvgkQ4CAAA=`,
    },
  ],
}

const PAINT = [[240, 138, 29], [43, 127, 208], [63, 164, 91], [205, 70, 90], [130, 95, 200], [20, 150, 160]]

function roll(notes, total) {
  const low = Math.min(...notes.slice(0, 20000).map((n) => n.note)), high = Math.max(...notes.slice(0, 20000).map((n) => n.note))
  const width = 900, row = Math.max(3, Math.min(10, Math.floor(240 / (high - low + 1)))), height = (high - low + 1) * row
  const pixels = new Uint8Array(width * height * 4)
  for (const n of notes) {
    const colour = PAINT[(n.channel + n.track) % PAINT.length]
    const from = Math.floor((n.a / total) * width), to = Math.max(from + 2, Math.floor((n.b / total) * width))
    for (let y = (high - n.note) * row; y < (high - n.note + 1) * row - 1; y++) {
      if (y < 0 || y >= height) continue
      for (let x = from; x < to && x < width; x++) pixels.set([...colour, 255], (y * width + x) * 4)
    }
  }
  return { width, height, pixels }
}

function tones(notes, length) {
  const rate = 16_000
  const samples = new Float32Array(Math.ceil(length * rate))
  for (const n of notes) {
    if (n.channel === 9 || n.a >= length) continue
    const step = (2 * Math.PI * 440 * 2 ** ((n.note - 69) / 12)) / rate
    const from = Math.floor(n.a * rate), count = Math.min(samples.length - from, Math.floor((n.b - n.a + 0.15) * rate))
    for (let i = 0; i < count; i++) {
      const fade = Math.exp((-3 * i) / rate) * Math.min(1, i / 60) * Math.min(1, (count - i) / 400)
      samples[from + i] += (Math.sin(i * step) + 0.3 * Math.sin(2 * i * step)) * fade * (n.hard / 127)
    }
  }
  let top = 0.001
  for (const s of samples) top = Math.max(top, Math.abs(s))
  return { rate, samples: samples.map((s) => (s / top) * 0.8) }
}
