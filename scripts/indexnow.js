// After the website changed, this tells Bing, DuckDuckGo, Yandex and others where its pages are,
// so that people who search for "how to open a .xyz file" can find them. The key is not a secret:
// it only proves that the list comes from this site.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ROOT } from '../lib/shelf.js'
import { SITE, INDEXNOW_KEY } from './pages.js'

const map = await readFile(path.join(ROOT, 'dist', 'sitemap.xml'), 'utf8')
const urlList = [...map.matchAll(/<loc>([^<]+)/g)].map((m) => m[1])
const answer = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(SITE).host, key: INDEXNOW_KEY, keyLocation: `${SITE}${INDEXNOW_KEY}.txt`, urlList }),
})
console.log(`Told search engines about ${urlList.length} pages: ${answer.status}`)
