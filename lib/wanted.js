// Kinds of files that are waiting for somebody. Each file in wanted/ describes one: what it is,
// how it is built, and a start with a sample. It leaves the list as soon as kinds/ has a reader for it.
import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { KINDS, ROOT } from './shelf.js'

const WANTED = path.join(ROOT, 'wanted')

export async function wanted() {
  if (!existsSync(WANTED)) return []
  const list = []
  for (const file of (await readdir(WANTED)).sort()) {
    const id = path.basename(file, '.md')
    if (!file.endsWith('.md') || existsSync(path.join(KINDS, `${id}.js`))) continue
    const text = (await readFile(path.join(WANTED, file), 'utf8')).replaceAll('\r\n', '\n')
    const [, title, about, start] = /^# (.+)\n([^]*?)\n## Start here\n[^]*?```js\n([^]*?)```\s*$/.exec(text) || []
    if (!start) throw new Error(`wanted/${file} needs a title, a description, and “## Start here” with a piece of code.`)
    list.push({ id, title, about: about.trim(), start })
  }
  return list
}
