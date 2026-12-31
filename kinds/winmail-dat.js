const WHAT = {
  0x8000: 'From', 0x8004: 'Subject', 0x8005: 'Sent', 0x8006: 'Received', 0x8007: 'Message status', 0x8008: 'Message class', 0x8009: 'Message number',
  0x800a: 'Parent number', 0x800b: 'Conversation number', 0x800c: 'Message text', 0x800d: 'Priority', 0x800f: 'Attached file', 0x8010: 'Name of the attached file',
  0x8011: 'Little picture of the attached file', 0x8012: 'Attached file was made', 0x8013: 'Attached file was changed', 0x8020: 'Message was changed',
  0x9001: 'Name for sending', 0x9002: 'An attached file starts here', 0x9003: 'Message details', 0x9004: 'Recipients', 0x9005: 'Details of the attached file',
  0x9006: 'Format version', 0x9007: 'Code page', 0x0006: 'Original message class', 0x0000: 'Owner', 0x0001: 'Sent for', 0x0002: 'Delegate', 0x0008: 'Appointment ends', 0x0009: 'Appointment was', 0x0007: 'Appointment starts',
}

// Outlook numbers everything it knows about a message. These are the ones people care about.
const DETAIL = {
  0x0037: 'Subject', 0x0070: 'Topic', 0x0c1a: 'Sender', 0x0c1f: 'Sender address', 0x1000: 'Message text', 0x1009: 'Message text (packed RTF)', 0x1013: 'Message text (HTML)',
  0x3001: 'Shown as', 0x3701: 'The file', 0x3703: 'File ending', 0x3704: 'Short file name', 0x3705: 'Way of attaching', 0x3707: 'File name', 0x370e: 'File type', 0x3712: 'Number used in the text', 0x0e1d: 'Subject without Re:', 0x0039: 'Sent', 0x0e06: 'Received',
}
const FIXED = { 0x02: 4, 0x03: 4, 0x04: 4, 0x05: 8, 0x06: 8, 0x07: 8, 0x0a: 4, 0x0b: 4, 0x14: 8, 0x40: 8, 0x48: 16 }

function details(f) {
  const found = {}
  f.repeat('Detail', f.u32('Number of details'), (_, node) => {
    const type = f.u16('Kind of value')
    const id = f.pick('What it is', 2, DETAIL, 'Outlook has a number for everything.')
    if (id >= 0x8000) {
      f.bytes('Family', 16, 'Details made by other programs carry the family they belong to.')
      if (f.pick('Named by', 4, { 0: 'a number', 1: 'words' })) {
        const length = f.u32('Length of the name')
        f.text('Name', length, undefined, { as: 'utf16' })
        f.skip(-length & 3)
      } else f.u32('Number in the family')
    }
    node.value = DETAIL[id] || id.toString(16).padStart(4, '0')
    const base = type & 0xfff
    const several = type & 0x1000
    const fixed = FIXED[base]
    const count = several || !fixed ? f.u32('Number of values') : 1
    if (count > f.left) f.stop('The details of this message are damaged.')
    for (let i = 0; i < count; i++) {
      let value
      if (base === 0x40) value = f.date('Value', 'windows')
      else if (base === 0x03) value = f.i32('Value')
      else if (base === 0x02) { value = f.i16('Value'); f.skip(2) }
      else if (base === 0x0b) { value = f.u16('Value'); f.skip(2) }
      else if (fixed) value = f.bytes('Value', fixed)
      else {
        const length = f.u32('Length')
        if (base === 0x1f) value = f.text('Value', length, undefined, { as: 'utf16' })
        else if (base === 0x1e) value = f.text('Value', length, undefined, { as: 'latin1' })
        else if (base === 0x0d) { f.bytes('Kind of object', 16); value = f.bytes('Value', length - 16) }
        else value = f.bytes('Value', length)
        f.skip(-length & 3)
      }
      found[id] ??= value
    }
  })
  return found
}

export default {
  name: 'Outlook mail packet',
  names: ['winmail.dat', 'win.dat', '*.tnef'],
  starts: '78 9F 3E 22',
  shelf: 'Mail',
  story: 'Somebody sent you an email from Microsoft Outlook, and instead of their attachment you got a file called winmail.dat. Outlook packed the message its own way, which other mail programs don’t understand. The real attachments are inside.',
  tip: 'Save the attachments below. So that it doesn’t happen again, the sender can choose HTML or plain text instead of Rich Text for new mails in Outlook.',
  sources: ['https://learn.microsoft.com/en-us/openspecs/exchange_server_protocols/ms-oxtnef/', 'https://learn.microsoft.com/en-us/openspecs/exchange_server_protocols/ms-oxprops/'],
  by: 'matrixlolz',

  read(f, show) {
    f.expect('Signature', [0x78, 0x9f, 0x3e, 0x22])
    f.u16('Key', 'A number that ties the attachments to the mail.')

    const files = []
    const message = {}
    let damaged = 0
    while (f.left >= 9) {
      f.group('Part', (node) => {
        f.pick('Belongs to', 1, { 1: 'the message', 2: 'an attached file' })
        const id = f.pick('What it is', 2, WHAT)
        f.u16('Kind of value')
        const length = f.u32('Length')
        const name = WHAT[id] || 'Something else'
        node.value = name
        const sum = f.peek(length).reduce((n, b) => (n + b) & 0xffff, 0)
        const end = f.pos + length
        if (id === 0x9002) { files.push({}); f.bytes(name, length, 'Says where the icon stood in the text.') }
        else if (id === 0x9003 || id === 0x9005) {
          const found = f.group(name, () => details(f))
          if (id === 0x9003) Object.assign(message, { subject: message.subject || found[0x0037], sender: found[0x0c1a], text: message.text || found[0x1000], html: found[0x1013], sent: found[0x0039] })
          else if (files.length) Object.assign(files.at(-1), { name: found[0x3707] || found[0x3001] || files.at(-1).name, type: found[0x370e], data: files.at(-1).data || found[0x3701] })
        } else if (id === 0x8010) { const text = f.text(name, length, undefined, { as: 'latin1' }); if (files.length) files.at(-1).name ||= text }
        else if (id === 0x800f) { const data = f.bytes(name, length); if (files.length) files.at(-1).data = data }
        else if (id === 0x8004) message.subject = f.text(name, length, undefined, { as: 'latin1' })
        else if (id === 0x800c) message.text = f.text(name, length, undefined, { as: 'latin1' })
        else if (id === 0x8008 || id === 0x8009 || id === 0x0006) f.text(name, length, undefined, { as: 'latin1' })
        else if ([0x8005, 0x8006, 0x8012, 0x8013, 0x8020].includes(id) && length === 14) {
          const [year, month, day, hour, minute, second] = f.numbers(name, 7, 2, 'Year, month, day, hour, minute, second and day of the week.')
          if (id === 0x8005) message.sent ||= new Date(Date.UTC(year, month - 1, day, hour, minute, second))
        } else if (id === 0x9006 || id === 0x9007) f.numbers(name, length / 4 | 0, 4)
        else f.bytes(name, length)
        if (f.pos !== end) f.pos < end ? f.unknown(end - f.pos) : f.stop('A part of this file is longer than it says.')
        if (f.u16('Checksum', 'The sum of all bytes in this part.') !== sum) damaged++
      })
    }

    show.fact('Subject', message.subject)
    show.fact('From', message.sender)
    show.fact('Sent', message.sent)
    show.fact('Attached files', files.length || 'none, only the text of the mail')
    files.forEach((file, i) => file.data && show.file(file.name || `attachment ${i + 1}`, file.data, 'Attached file'))
    show.words('Message', message.text)
    if (damaged) show.fact('Careful', `${damaged} parts have a wrong checksum, so something in them may be damaged.`)
  },

  samples: [
    {
      name: 'winmail.dat',
      about: 'Made by hand for this page, with made-up people.',
      expect: ['Subject: Boat trip on Saturday', 'What to bring.txt (49 bytes)', 'Timetable.csv (76 bytes)', 'Please bring a warm jacket.'],
      data: `gz:
H4sIAAAAAAACA5WSwWoTURSGvztJJjE2bXBRREQv0oWLMCZUlLoQWygoGKm0oODGm8k1mWaSKZNrGzdlfIO8QV/Ad/EFXLoQcdmtRu5pqSKCeC8z93L+/5wz
/39mdvLwllIqnNco45fyuzoPqQGfz2J8QdWKKleBJzvdqJvEeTbN3jjdNUkaPcucpVNT5UKxCmxlxmmXJwc6m+hd497mffOOj1VVKUosA1+rIVe4xA2gzF2l
GkWZAAgIUKV5yDegBNzk2pIC6bxJH4NmmxmGMQekWOHQ9JwPwGMsKSkZGiO3Fg3q8gyx5FhBzk4nMU1KwhQnyIT+b4gjYYzFYehJvwjNjtwMU+H0yEmYMJB8
zZHUH6PZxxAzkvzo4jvOdMAjNmDp9vbpj0/q/VoQzEMxR7FYLBacr++loFkoVoAXQ29rpo87kZs5TsvBShHS8YjJx3rfxCPrGvVdM+kfJfHQThv1TS05/hWb
iR5Yp488p9YMKvOQ1xcuV+97B9d8LYYY8cKJi7/URThmOOEvC98P22ElekfmYYSL1K0I5+Tyv5XtJWPrTC897kTx9JBXFVH29BxpeeGNenvjQbvd6lrrtGiy
+iCxucTX2629odU9/9+l1hx66Z17nr5l4pE2A5NMGvVgVUS//EP0dd/mL2OOmXL4n2Kf138CHPE3KFADAAA=`,
    },
  ],
}
