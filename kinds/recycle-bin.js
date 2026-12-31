export default {
  name: 'Windows Recycle Bin note',
  names: ['$I*'],
  shelf: 'Windows',
  story: 'When you delete something in Windows, two files go into the hidden $Recycle.Bin folder. The one that starts with $R is the deleted file itself. The one that starts with $I is this little note: it remembers the old name, the size and the moment of deletion.',
  tip: 'The $R file with the same letters after it is the deleted file. Copy it out, and give it the name you see here.',
  sources: ['https://github.com/libyal/dtformats/blob/main/documentation/Windows%20Recycle.Bin%20file%20formats.asciidoc'],
  by: 'matrixlolz',

  spot: (f) => (f.u32(0) === 1 || f.u32(0) === 2) && f.u32(4) === 0 && f.size >= 28 && f.size <= 70_000 && f.u8(23) === 1 && (f.u32(0) === 2 ? f.size >= 28 + f.u32(24) * 2 : f.size >= 540),

  read(f, show) {
    const version = f.pick('Version', 8, { 1: 'Windows Vista to 8.1', 2: 'Windows 10 and 11' })
    const size = f.u64('Size of the deleted file', 'In bytes.')
    const deleted = f.date('Deleted', 'windows', 'In world time (UTC).')
    const length = version === 2 ? f.u32('Length of the path', 'In letters, with a zero at the end.') : 260
    const path = f.text('Where it was', Math.min(length * 2, f.left), 'The full old path. Windows stores two bytes for each letter.', { as: 'utf16' })

    show.fact('Deleted file', path)
    show.fact('Size', `${size.toLocaleString('en')} bytes`)
    show.fact('Deleted on', deleted)
  },

  samples: [
    {
      name: '$IK7Q2X1.docx',
      about: 'Made by hand for this page.',
      expect: ['Deleted file: C:\\Users\\sam\\Documents\\holiday list.docx', 'Size: 24,831 bytes', 'Deleted on: 2026-08-14 19:05:33'],
      data: `base64:
AgAAAAAAAAD/YAAAAAAAAIA8guEfLN0BKQAAAEMAOgBcAFUAcwBlAHIAcwBcAHMAYQBtAFwARABvAGMAdQBtAGUAbgB0AHMAXABoAG8AbABpAGQAYQB5ACAA
bABpAHMAdAAuAGQAbwBjAHgAAAA=`,
    },
    {
      name: '$I0A9ZT4.txt',
      about: 'The older kind, from Windows 7. Made by hand for this page.',
      expect: ['Deleted file: C:\\Users\\sam\\Desktop\\old poem.txt', 'Deleted on: 2012-03-02 07:41:09'],
      data: `gz:
H4sIAAAAAAACA+3FsQ2CQAAAwCMuwgDEWNNCwgR235D4lZAn/BeWjMFQtuxiacEWxmuucmou59t+O4bPu+q0grssWmVBNpoFvSh7KpJFkEweaoskml0VL8Xf
L/gCTie9ByACAAA=`,
    },
  ],
}
