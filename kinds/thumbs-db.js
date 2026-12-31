import { openCfb } from '../helpers/cfb.js'

export default {
  name: 'Windows folder of small pictures',
  names: ['thumbs.db', 'ehthumbs.db', '*thumbs*.db'],
  starts: 'D0 CF 11 E0 A1 B1 1A E1',
  shelf: 'Windows',
  story: 'Windows XP and older put this hidden file into every folder with pictures. It holds a small copy of each picture, so that the folder opens faster next time. The small copies stay in it even after the pictures themselves were deleted.',
  tip: 'You can delete it without any harm. Newer versions of Windows keep the small copies in one central place and only make a Thumbs.db on network drives.',
  sources: ['https://thumbsviewer.github.io/', 'https://en.wikipedia.org/wiki/Windows_thumbnail_cache'],
  by: 'matrixlolz',

  spot: (f) => f.find([...'Catalog'].join('\0')) > 0 || f.find([...'256_'].join('\0')) > 0,

  read(f, show) {
    const parts = openCfb(f)
    const names = new Map()
    const catalog = parts.find((p) => p.name === 'Catalog')
    if (catalog) f.open('Catalog', catalog.bytes, (c) => {
      c.little()
      c.u16('Length of the header')
      c.u16('Version')
      const count = c.u32('Number of pictures')
      c.u32('Width of the small copies')
      c.u32('Height of the small copies')
      c.repeat('Picture', count, (_, node) => {
        const end = c.pos + c.u32('Length of this entry')
        const number = c.u32('Number')
        const changed = c.date('Changed', 'windows')
        const name = c.textz('Name', undefined, { as: 'utf16' })
        if (c.pos < end) c.skip(end - c.pos)
        node.value = name
        names.set([...String(number)].reverse().join(''), { name, changed })
      })
    })

    const pictures = parts.filter((p) => !p.isFolder && p !== catalog)
    if (names.size) show.table('Pictures that were in the folder', ['Name', 'Changed'], [...names.values()].map((x) => [x.name, x.changed]))
    let count = 0
    for (const part of pictures) {
      const start = part.bytes.findIndex((b, i) => b === 0xff && part.bytes[i + 1] === 0xd8 && part.bytes[i + 2] === 0xff)
      const png = part.bytes.findIndex((b, i) => b === 0x89 && part.bytes[i + 1] === 0x50 && part.bytes[i + 2] === 0x4e)
      const at = start >= 0 ? start : png
      const name = (names.get(part.name)?.name || part.name).replace(/\.[^.]*$/, '')
      if (at < 0) continue
      count++
      show.file(`${name} (small).${at === start ? 'jpg' : 'png'}`, part.bytes.subarray(at), 'Small copy')
    }
    show.fact('Small pictures', count)
  },

  samples: [
    {
      name: 'Thumbs.db',
      about: 'Made for this page. Both pictures were drawn for it.',
      expect: ['Small pictures: 2', 'crab.jpg | 2005-07-04 10:40:30', 'boat in the morning (small).jpg'],
      data: `gz:
H4sIAAAAAAACA+1YeVSNaRj/ffe7t3tLqnvbrqtGWkaGLCUtZIkaRSpFi5p000puG6WyRmioqRCdaMoyRM007TXmkGTGWgpZ5iAtkvYQ0jfn1g1j/FHGOXM4
/c55zve+z/ne93d+53me932+r+wq+35KJu8B3sMMkOihxCH2jo8AQOufyPTNhdZDUVS/mxrCZ4XXFEUJ40eK4sgAemPOBMAS+Ybsy7X+mhbGnw7g/fiLA5AA
MAyAJIDhopyQ7jsCwAbAASALQA6APAAFAIoAuABGAOABGAlACYAygK9Ee6gM5df/bosggABBUIEJViEIAViLwUABDKL/LCEGuEaYZxtZfePJ+G+gg9bLTxPd
PQNdt4bse2p/In5yEPxSANTofeM5cEUQXLESAnh+BL+MiJ8+CP5RQv1v7nQbeEEHOgiCOXQHzc8R8fdjIGtGi3LgU2Gw/J8anzO/pKiH8yEBqoq6DxlzUzNT
EITQTQDUHcyBzDBJKUkJGanhUhy2jCxXk8dVUOBOVtNQ1jTUMZpuoKOvN2ue08JZc+1M9PStfK3tXPieXp4zLPzX+i0PcXL3dBNuQrA5HK48dyKPN9HNWN/Y
bdCgToPNgjomkYQqaGyCZBNUiTCXCQbRizdtKo2kM8SYLHGJYVQJcoQVQpI0Oslg0OkAsY6gkaCzGZzRk2eLyVq7MlX95bQ3xaaw1Iwzz8gvKm9V1+EHbBaX
UFDkjuBpfD1Gc+w3U3Sn6ukbGM6Za2L67TwzcxvbxUvs7B0c3Za7e3h6efsEBq1eExyyNjRiy9bIbdt3RMXF796zN2Hf/sTUQ4ePHP3p2PG0X7Oyc3Lz8gsK
i8+WnCs9/8efF65VVF6/cbPq1u0H1Q9rauvqHzU8bmvv6Hz67HnXi5dCXQRIoh8f1MUGjaDR6SSdKdRF0IKFL7DpjNGTxTizrZmu/rKq2ptYcsaxKZlnxNV0
FrXK8wPKJRTUpzzQaBNK61U2MGGbP0rZG2Fvdd2GJEmAxibZmIkGr9Q9tkUM67gVP9YoK3lYlPjJcSy0s3fyx9lZv66Ib7TfG58wUqn7bMrTk+uybStdbARu
YxQ1yrJM5Oy0RqWv83CiwLSs6GHVPzmVWHvXdFmUw/bFpHr8aXndI83JvJYVjb71eUm/SV/Jv5rrvOHqpXvPb6UJFA1cLhQ9LjYLK9xftlspXUt6boJNxaWF
jKeZGpbdOS5tGcudZ0nNbYvo6coIu7jB8kaM1uuZjh2NVgeWOhtJm+9xDGrx1gq/Uqpsfr1MULDDfvXFTYkFTtM1rSNqIplqzCOOr9xvdndfprAusVOzOPz7
pI4V5hKCeL6EZmphtFVqlCZSozRJ6ta/60+R/nnU36Sh+vtS6q/j5bjCis5p05a6O/g+3LvoUJj+X/FNBzcXtLC9/e2djX1Lq44qTTA7oxz6rGZ9zmVLWYn4
WtOOsxfYdR66cvXO0XYG51hFdyf4JzZMGmmysit4flTPYzc/PRNWbYCpWUNFHrMzY5tV2ZPm9P38vOixxgd2RqyS/t0wqu74jq0G7VkhrrX6HWo6lm0L/O+M
D46ddyVKrHNaXljSwVNGPknXnLoiWxfIzJGcv5UeRzS+SK6NOc8pbJqk2nCjerpvlfiZq0YUnCovJI2dEZJu8SjQLjwrVDWbp5XvdHfi/tGNkfqjFvB3dC4N
KMhzmTC7Yrzf+oLL3uUOr8y+ez6t5+f5CXtL5bSdukJbL1lZSJ6IxA/ijS9iapOL61Kq99Xkej2pjnWu3NW8puk51yj0pe3LfaYVGfR9d36JjY8OW5+fYZq9
S39xeLtjkvyLYzPsjbhLohPScpKbayVbD25cbdPkUGlnm3r45JV5C63Cyw2rcsaNDcx9IDbzVDsFQ43Kk6mljVsMeloud5+IS818xm5e/Tp0zS2e4dG0m8lF
27WNDSOux5zytDbx5R47oRYXuPvelJh3D4sP9n/M3u+3ZSIzFp0n8NMRhGw8R/Ah6O0wVeCNVVBBELzgDhX4QoAArOr1emICfOAn6j/V+//yqOle2rLxHOGG
ALiC/4933kJPe6o2hvDZ4m/GxssoABQAAA==`,
    },
  ],
}
