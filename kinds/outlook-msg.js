import { openCfb } from '../helpers/cfb.js'

const decoder = (as) => new TextDecoder(as)

export default {
  name: 'Outlook message',
  names: ['*.msg', '*.oft'],
  starts: 'D0 CF 11 E0 A1 B1 1A E1',
  shelf: 'Mail',
  story: 'One email, saved out of Microsoft Outlook by dragging it to a folder. It holds the text, the names of everybody it went to and the attached files. Other mail programs mostly can’t open it.',
  tip: 'Save the attachments below. To pass a mail on to people without Outlook, save it as .eml or PDF.',
  sources: ['https://learn.microsoft.com/en-us/openspecs/exchange_server_protocols/ms-oxmsg/', 'https://learn.microsoft.com/en-us/openspecs/exchange_server_protocols/ms-oxprops/'],
  by: 'matrixlolz',

  // Many programs use the same frame. Only messages have a part called __properties_version1.0.
  spot: (f) => f.find([...'__properties'].join('\0')) > 0,

  read(f, show) {
    const parts = openCfb(f)
    const words = (folder, id) => {
      for (const [ending, as] of [['001F', 'utf-16le'], ['001E', 'windows-1252']]) {
        const part = parts.find((p) => p.path === `${folder}__substg1.0_${id}${ending}`)
        if (part) return decoder(as).decode(part.bytes).replace(/\0+$/, '')
      }
      return ''
    }
    const data = (folder, id) => parts.find((p) => p.path === `${folder}__substg1.0_${id}0102`)?.bytes
    const date = (id) => {
      const list = parts.find((p) => p.path === '__properties_version1.0')?.bytes
      if (!list) return null
      const view = new DataView(list.buffer, list.byteOffset, list.length)
      for (let at = 32; at + 16 <= list.length; at += 16) {
        if (view.getUint32(at, true) === ((id << 16) | 0x40) >>> 0) return new Date(Number(view.getBigUint64(at + 8, true) / 10000n) - 11644473600000)
      }
      return null
    }
    const folders = (start) => parts.filter((p) => p.isFolder && p.path.startsWith(start) && !p.path.includes('/')).map((p) => p.path + '/')

    show.fact('Subject', words('', '0037'))
    const from = words('', '0C1A') || words('', '0042')
    const address = words('', '5D01') || words('', '0C1F')
    show.fact('From', address && address !== from ? `${from} <${address}>` : from)
    show.fact('Sent', date(0x0039) || date(0x0e06))
    const to = folders('__recip_version1.0').map((folder) => [words(folder, '3001'), words(folder, '39FE') || words(folder, '3003')])
    if (to.length) show.table('Sent to', ['Name', 'Address'], to)

    for (const folder of folders('__attach_version1.0')) {
      const name = words(folder, '3707') || words(folder, '3704') || words(folder, '3001') || 'attachment'
      const bytes = data(folder, '3701')
      if (bytes) show.file(name, bytes, 'Attached file')
      else show.fact('Attached', `${name} (another message or a link, not shown yet)`)
    }
    show.words('Message', words('', '1000'))
    const html = data('', '1013')
    if (html) show.file('message.html', html, 'The message with its layout')
  },

  samples: [
    {
      name: 'Boat trip.msg',
      about: 'Made for this page, with made-up people.',
      expect: ['From: Ada Example <ada@example.com>', 'Noor Example | noor@example.net', 'Timetable.csv (76 bytes)'],
      data: `gz:
H4sIAAAAAAACA+2YzU5TQRTHf/3io1AUEDQszCRuiGmalioEYgxgIGqEGCFx2dyWkd5Yepv2QnTnq5j4Aj6JPoALfQe3Up3pFGsb7AypEgKnGaad9szvzvmf
OZPh86fJr+8/zn2jyx4S47g5ylDHWASItj9cb31W7bjZbLaHm1d2oexHs9lU+sWAOJAArfmw0XUUSJr3V+3yNVv9p69y5EK2FwQEhAg2qBJS5y0uNksi0q4l
EUufkV9/3iXaZ8oOZfLkCXnKfVxtiqjmR83ZY+sXN32BAlU8DpD47FHgCEmdBj4BVXJkyP5lnnkimq9qZgx3U/wGhxRpELJveAWy+rVAlpzuT7O7Zv1xh/VH
Wse3BT9vzU848KMmB/rz71nz22bDj1nyc6yZfrMvf9hh/XHL+OdZsuaPOPAT2q8f/5HT+kcd+EO6btjwN635SQe+0up2H37OZKAtf8yBr7T60MGvUSegputO
iI+kYV2HsoY/7sAf036/+XUkJXxqp1AL3OmIRuvVthVT/1Q+pwZY//Im8rbxn3BYv4rVjb78ZTbZsOZfc+CnuvJvEPq71L+Jrvrnrn+uR38Vz8lz1H/KIf5K
q1sD1n/aga/2ijhH/Se79PcICfEoUXauAA+M/spmBqr/ktHf7vyfdYi/ypVnVnz78/emA1/tlblz1H+mQ/+lhcUFLrE94TlbZNjWtyDp7L9OoPeP0HcnVUOF
1kuwo8cPqbOHd+qtak1/q25fb/QtpEbF6Sk87b+K/MM/Q4mAAwv/x0gqVAgQePpdmhRJ3ULKSATFkzWquT2dmQ39ezVW1n6vENTw9C4SVPGp6ucQ7JpZVGar
W5aqNEU9k8A/maddfyR7ZE6eoBUd2ztFpKNv2yrLrf9hjs9vfD/+0nNF3dFRE6Z3jT40tF9v/APq7P+H/N3W9/f6mTOoavx7V1DVWv1r2/UPZPpl2QtTyezy
Sjab3pIyFF4owrIUNV/W9Xg+m94tS1EMvFBUpHckG6lkblH9fN0rvRbevudXU8kz8XuyUu2dBkeXpP79BEJLLMoAGAAA`,
    },
  ],
}
