// Checks a reader in a worker of its own. A reader that somebody is still writing can go round
// in circles for ever, and a program can't stop itself. From out here it can be stopped.
import { Worker } from 'node:worker_threads'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { KINDS } from './shelf.js'

/** Gives { fix, better, kind, samples: [{ name, about, size, explained, found }] }. `seconds` is the time for one step, not for all of them. */
export function checkInWorker(id, { seconds = 10, folder = KINDS } = {}) {
  if (!existsSync(path.join(folder, `${id}.js`))) return Promise.reject(new Error(`There is no kinds/${id}.js. To make one: node whatsinside.js new ${id}`))
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./check-worker.js', import.meta.url), { workerData: { id, folder }, env: {}, stdin: true })
    let at = 'loading it', timer
    const end = (what) => { clearTimeout(timer); worker.terminate(); resolve({ better: [], samples: [], ...what }) }
    const wait = () => { clearTimeout(timer); timer = setTimeout(() => end({ fix: [`Your reader never comes to an end with ${at}. Somewhere it counts or walks as far as a number in the file says, and in a damaged file that number can be enormous. Look at such numbers before you use them, and leave with f.stop('…') when they can’t be right.`] }), seconds * 1000) }
    wait()
    worker.on('message', (message) => { if (message.at) { at = message.at; wait() } else end(message) })
    worker.once('error', (error) => {
      clearTimeout(timer)
      if (error.code === 'ERR_WORKER_OUT_OF_MEMORY') end({ fix: [`Your reader needs too much memory with ${at}. Is there a list or a picture that grows as big as a number in the file says?`] })
      else reject(error)
    })
  })
}
