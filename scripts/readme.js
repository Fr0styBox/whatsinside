// Writes the list of kinds into the README. The maintainer runs this now and then (npm run readme),
// so that contributors never have to touch the README and never run into each other there.
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { loadAll, ROOT } from '../lib/shelf.js'
import { SHELVES } from '../engine/check.js'
import { ending, SITE } from './pages.js'

const kinds = await loadAll()
const rows = SHELVES.map((shelf) => [shelf, kinds.filter((k) => k.shelf === shelf)]).filter(([, list]) => list.length)
  .map(([shelf, list]) => `| ${shelf} | ${list.map((k) => `[\`${ending(k)}\`](${SITE}open/${k.id}/) ${k.name}`).join('<br>')} |`)
const file = path.join(ROOT, 'README.md')
const text = await readFile(file, 'utf8')
const next = text.replace(/(<!-- kinds[^>]*-->)[^]*(<!-- \/kinds -->)/, (_, a, b) => `${a}\n| | ${kinds.length} kinds so far |\n|---|---|\n${rows.join('\n')}\n${b}`)
if (next !== text) await writeFile(file, next)
console.log(next === text ? 'README is up to date' : 'README updated')
