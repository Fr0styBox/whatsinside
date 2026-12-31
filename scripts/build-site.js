// Builds the website into dist/. No packages, and the code of the site stays readable.
import { cp, mkdir, rm, writeFile, readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadAll, ROOT } from '../lib/shelf.js'
import { wanted } from '../lib/wanted.js'
import { png } from '../lib/save.js'
import { look } from '../engine/look.js'
import { unwrap } from '../engine/sample.js'
import { esc } from '../site/view.js'
import { markdown } from './markdown.js'
import { SITE, INDEXNOW_KEY, home, kindPage, endingPage, endings, workshopPage, lostPage } from './pages.js'

export async function build(dist = path.join(ROOT, 'dist')) {
  await rm(dist, { recursive: true, force: true })
  const put = async (file, text) => { await mkdir(path.dirname(path.join(dist, file)), { recursive: true }); await writeFile(path.join(dist, file), text) }
  for (const folder of ['engine', 'helpers', 'kinds', 'site']) await cp(path.join(ROOT, folder), path.join(dist, folder), { recursive: true })
  await rm(path.join(dist, 'engine', 'index.js')) // only for Node

  const kinds = (await loadAll()).sort((x, y) => x.name.localeCompare(y.name, 'en'))
  for (const kind of kinds) {
    kind.first = look(kind, unwrap(kind.samples[0].data), { name: kind.samples[0].name, paint: true })
    kind.first.shows.forEach((s, i) => { if (s.type === 'picture') s.src = `${i}.png` })
  }

  // The worker reads this list to know which reader could fit, and loads only that one.
  await put('kinds/shelf.js', `export const SHELF = ${JSON.stringify(kinds.map(({ read, spot, samples, first, story, tip, sources, ...k }) => k), null, 1)}\n`)
  const sources = {}
  for (const file of await readdir(path.join(ROOT, 'kinds'))) sources[file.slice(0, -3)] = await readFile(path.join(ROOT, 'kinds', file), 'utf8')
  await put('site/sources.js', `export const SOURCES = ${JSON.stringify(sources)}\n`)

  const waiting = await wanted()
  await put('site/wanted.js', `export const WANTED = ${JSON.stringify(Object.fromEntries(waiting.map((w) => [w.id, { about: `<h2>${esc(w.title)}</h2>\n${markdown(w.about)}`, start: w.start }])))}\n`)

  const pages = ['', 'workshop/']
  await put('index.html', home(kinds, waiting))
  await put('workshop/index.html', workshopPage(kinds, waiting))
  await put('404.html', lostPage())
  for (const kind of kinds) {
    pages.push(`open/${kind.id}/`)
    await put(`open/${kind.id}/index.html`, kindPage(kind, kinds))
    for (const s of kind.first.shows) if (s.src) await put(`open/${kind.id}/${s.src}`, png(s))
  }
  const shared = new Map()
  for (const kind of kinds) for (const name of endings(kind)) { const end = path.extname(name).toLowerCase(); if (/^\.[a-z0-9]+$/.test(end)) shared.set(end, new Set([...(shared.get(end) || []), kind])) }
  for (const [end, list] of shared) if (list.size > 1) { pages.push(`ending/${end.slice(1)}/`); await put(`ending/${end.slice(1)}/index.html`, endingPage(end, [...list])) }

  await put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${SITE}${p}</loc></url>`).join('\n')}\n</urlset>\n`)
  await put(`${INDEXNOW_KEY}.txt`, INDEXNOW_KEY)
  await put('.nojekyll', '')
  return { pages: pages.length, kinds: kinds.length }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { pages, kinds } = await build()
  console.log(`Built ${pages} pages for ${kinds} kinds in dist/`)
}
