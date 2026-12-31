// npm start: builds the site, serves it on this computer, and builds it again when a file changes.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { watch } from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { ROOT } from '../lib/shelf.js'

const DIST = path.join(ROOT, 'dist')
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' }
const build = () => spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build-site.js')], { stdio: 'inherit' }).status === 0

if (!build()) process.exit(1)
let timer
for (const folder of ['engine', 'helpers', 'kinds', 'site', 'scripts']) watch(path.join(ROOT, folder), { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(build, 200) })

const port = Number(process.env.PORT) || 4321
createServer(async (request, response) => {
  let file = path.normalize(path.join(DIST, decodeURIComponent(new URL(request.url, 'http://x').pathname)))
  if (file !== DIST && !file.startsWith(DIST + path.sep)) return response.writeHead(404).end()
  if (!path.extname(file) || file.endsWith(path.sep)) file = path.join(file, 'index.html')
  try {
    response.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(await readFile(file))
  } catch { response.writeHead(404, { 'content-type': TYPES['.html'] }).end('Nothing here') }
}).listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${port}/`))
