// Talks to the worker that opens files. The worker is started from a blob on purpose:
// such a worker has to follow the rules of this page, and the page forbids every
// connection to the outside. So no reader can send anything anywhere.
const start = () => new Worker(URL.createObjectURL(new Blob([`import ${JSON.stringify(new URL('./worker.js', import.meta.url).href)}`], { type: 'text/javascript' })), { type: 'module' })

let worker = null
let busy = null

/** Sends one job and waits for the answer. Whatever takes too long is stopped. The worker can say what it is at, then the time starts again. */
export function ask(job, seconds = 30, tooLong = () => `This took longer than ${seconds} seconds, so it was stopped. The file is too big or damaged, or the reader goes in circles.`) {
  busy?.stop('Something newer was opened.')
  worker ??= start()
  const mine = worker
  return new Promise((resolve, reject) => {
    const done = () => { clearTimeout(timer); mine.onmessage = mine.onerror = null; busy = null }
    const stop = (why) => { done(); mine.terminate(); if (worker === mine) worker = null; reject(new Error(why)) }
    let timer, at
    const wait = () => { clearTimeout(timer); timer = setTimeout(() => stop(tooLong(at)), seconds * 1000) }
    wait()
    busy = { stop }
    mine.onmessage = ({ data }) => { if (data.at) { at = data.at; wait(); return } done(); data.error ? reject(new Error(data.error)) : resolve(data) }
    mine.onerror = (event) => stop(event.message || 'The reader could not be started. Is your browser up to date?')
    mine.postMessage(job)
  })
}

const MOST = 256 * 1024 * 1024

export async function scan(file, kind) {
  const part = file.size > MOST ? file.slice(0, MOST) : file
  const bytes = new Uint8Array(await part.arrayBuffer())
  const result = await ask({ job: 'open', bytes, name: file.name, size: file.size, kind })
  return { ...result, bytes }
}
