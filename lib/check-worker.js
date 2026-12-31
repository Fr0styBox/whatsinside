import { parentPort, workerData } from 'node:worker_threads'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { ids, load } from './shelf.js'
import { check } from '../engine/check.js'

const { id, folder } = workerData, file = path.join(folder, `${id}.js`)
let kind, loaded = false
try { kind = (await import(pathToFileURL(file))).default; loaded = true } catch (error) {
  parentPort.postMessage({ fix: [`The file can’t be loaded: ${error.message}. Is a bracket or a comma missing? The workshop on the website shows such mistakes while you type.`] })
}
if (loaded) {
  // Another reader that is broken is not the fault of this one.
  const others = (await Promise.all((await ids()).map((other) => load(other).catch(() => null)))).filter(Boolean)
  const { fix, better, reports } = check(id, kind, readFileSync(file, 'utf8'), others, (at) => parentPort.postMessage({ at }))
  const { name, names, story, tip, shelf, by, sources } = kind ?? {}
  parentPort.postMessage({ fix, better, kind: { id, name, names, story, tip, shelf, by, sources }, samples: reports.map(({ report }) => report) })
}
