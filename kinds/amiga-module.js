const CHANNELS = { 'M.K.': 4, 'M!K!': 4, FLT4: 4, '4CHN': 4, '6CHN': 6, '8CHN': 8, FLT8: 8, CD81: 8, OKTA: 8 }
const NOTES = ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-']
const toNote = (period) => { if (!period) return '...'; const n = Math.round(12 * Math.log2(856 / period)); return NOTES[((n % 12) + 12) % 12] + (1 + Math.floor(n / 12)) }

export default {
  name: 'Amiga music module (MOD)',
  names: ['*.mod', 'mod.*'],
  starts: Object.keys(CHANNELS).map((tag) => ({ at: 1080, bytes: [...tag].map((c) => c.charCodeAt(0).toString(16)).join(' ') })),
  shelf: 'Music',
  story: 'Music from the Commodore Amiga, 1987 and later. It holds short recorded sounds and a table that says when to play each one and how high. A whole song fits on a corner of a floppy disk, and games and demos of that time were full of them. Many musicians used the names of the sounds to send greetings.',
  tip: 'OpenMPT, VLC and Audacious play the whole song.',
  sources: ['https://wiki.multimedia.cx/index.php/Protracker_Module', 'https://www.aes.id.au/modformat.html'],
  by: 'matrixlolz',

  read(f, show) {
    f.big()
    show.fact('Title', f.text('Title', 20, undefined, { as: 'latin1' }))
    const sounds = f.repeat('Sound', 31, (_, node) => {
      const name = f.text('Name', 22, 'Often used for greetings.', { as: 'latin1' })
      const length = f.u16('Length', 'Counted in pairs of bytes.') * 2
      const tune = f.u8('Fine tuning')
      const loud = f.u8('Loudness', 'From 0 to 64.')
      const loop = f.u16('Where the loop starts') * 2
      const loopLength = f.u16('Length of the loop', '1 means there is no loop.') * 2
      node.value = name || (length ? 'without a name' : 'empty')
      return { name, length, tune, loud, loop, loopLength }
    })
    const length = f.u8('Length of the song', 'How many patterns are played.')
    f.u8('Old restart place')
    const order = f.numbers('Order of the patterns', 128, 1)
    const channels = CHANNELS[f.text('Signature', 4, 'M.K. stands for Mahoney and Kaktus, two Swedish programmers.', { as: 'latin1' })] || 4
    const patterns = Math.max(...order) + 1

    let first = ''
    for (let p = 0; p < patterns; p++) {
      f.group('Pattern', '64 lines, with one note for each channel.', (node) => {
        node.value = p
        const lines = []
        f.quiet('Notes', () => {
          for (let line = 0; line < 64; line++) {
            const row = []
            for (let c = 0; c < channels; c++) {
              const [a, b, x, d] = f.numbers('Note', 4, 1)
              const sound = (a & 0xf0) | (x >> 4)
              row.push(`${toNote(((a & 15) << 8) | b)} ${sound ? String(sound).padStart(2, '0') : '..'} ${(x & 15).toString(16).toUpperCase()}${d.toString(16).toUpperCase().padStart(2, '0')}`)
            }
            lines.push(`${String(line).padStart(2, '0')}  ${row.join('  |  ')}`)
          }
          return `64 lines, ${channels} channels`
        })
        if (p === order[0]) first = lines.join('\n')
      })
    }

    show.fact('Channels', channels)
    show.fact('Patterns', `${patterns}, played in ${length} steps`)
    const used = sounds.map((s, i) => ({ ...s, number: i + 1 })).filter((s) => s.length || s.name)
    show.table('Sounds, and what was written next to them', ['Number', 'Name', 'Bytes'], used.map((s) => [s.number, s.name, s.length]))
    show.words('The first pattern: note, sound, effect', first)
    let shown = 0
    sounds.forEach((s, i) => {
      if (!s.length) return
      const data = f.bytes(`Recording ${i + 1}`, Math.min(s.length, f.left), s.name || undefined)
      if (shown++ < 12 && data.length > 64) show.sound(`${i + 1}. ${s.name || 'Sound'}`, { rate: 8363, samples: Float32Array.from(data, (b) => (b > 127 ? b - 256 : b) / 128) })
    })
    if (f.left) f.unknown(f.left)
  },

  samples: [
    {
      name: 'the tide comes in.mod',
      about: 'Written for this page, sounds included.',
      expect: ['Title: the tide comes in', '1 | hello from whatsinside | 256', '00  C-2 01 C30'],
      data: `gz:
H4sIAAAAAAACA+2W2U8TQRzHZ7bdbcuW7QFFjiJDAnKXQ0NQeKhRjAZ98i9Y7EKb9CC0kfBg5A/C6BskCBHQKIcagqCFckMpxZ60C+xp1BCfPB40mxi+b5PP
ZOb3nd93JhNwMijgcjDogc/D+JHLCwBwMm63D/X0+zxowEkH/C6v3+VgwBCwAwCGPLSDQd2DyEl7HcjlRS1NLa0AQPCNQq8P9bh9fX2DaID2Iyfd72Ec4EwQ
/Eqwt59hAi5vrx8FfIh5yPQPdvscg2d0wOlD/oDL7UZO2o9oL6I9rl76z1Y+p+f0f6LY49/M+Oe6Z+uywWFr0/eRgVCiBnjf2gSHkWJnAEvP/Cu0v9L+7cr6
B9J5/xX1/0jh+29X1v/X/Cnaf/t5/hX1P6zw+7escP4t1W03bt+52dFcWWzKwTEg8WwivPr+1fOR0fE3nw7/Fm9XmP+svu3MZE7Zu4nRJ2RzamSjpgHGPryM
rj+7FY2tLLKp6+rJDrFLWxH5GLEmphoyT9MtxxWhXGNbylSwtMcejk2PFXYkK6rsRXelxc71Kf1mR7s5uQZMzVx77SY3Nx1ONbZGFoRQxjIxCTpnj+z8OHfE
Ba+RV+yz2cvbpsxyDLetCjUvsNfmdQxmqxcMYX14aW5+brPuaqhhprywOs7PBC+yupawZT9G6QrmoySVaNJHL4Tn36aSiZKDmC69ISxwKFSusdkWLHiQPER7
0km9qZbXFcXqGjMSnh9kL9VHl/GKrWxtcL+hkrIaCHViMb6/VJ7ZxlXJwtX4QVWZVETl5wQ3V6qtu4bCbGlkDWyZVziwvWMhsaSgylDqvZ1ICTRqCd1uScrK
64loXhzGkzEpVz4xbSW3isXPxkPSQlIH1LFaAGy6YLc4ki8atEaRJPLyCCx1agIFIIXHTWmLOStAlgL5xmRCZWZlM5RZMUbFdWlwxB7rNUYynTmhCAOnpyQD
RvIELwNe1pAaFcShLKkwbVbkCRVJaAGEmmNefYppACFzkkokMJwTJF4WeBGocDWGyQImS5IsAkkCEgYghD8+518ApU9sbjwPAAA=`,
    },
  ],
}
