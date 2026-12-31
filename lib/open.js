// Opens a file in a separate worker, so a strange file can neither freeze the program nor eat all memory.
import { Worker } from 'node:worker_threads'
import { open, stat } from 'node:fs/promises'
import path from 'node:path'

export const MOST = 256 * 1024 * 1024

export async function readFile(file) {
  const info = await stat(file)
  if (info.isDirectory()) throw new Error(`${file} is a folder. Give me a file.`)
  if (!info.isFile()) throw new Error(`${file} is not a normal file.`)
  const handle = await open(file)
  try {
    const bytes = new Uint8Array(Math.min(info.size, MOST))
    let at = 0
    while (at < bytes.length) {
      const { bytesRead } = await handle.read(bytes, at, bytes.length - at, at)
      if (!bytesRead) break
      at += bytesRead
    }
    return { bytes: bytes.subarray(0, at), size: info.size, name: path.basename(file) }
  } finally {
    await handle.close()
  }
}

export function lookInWorker(input, seconds = 30) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.js', import.meta.url), { workerData: input, env: {}, stdin: true, resourceLimits: { maxOldGenerationSizeMb: 1500 } })
    const timer = setTimeout(() => { worker.terminate(); reject(new Error(`This file kept the reader busy for more than ${seconds} seconds, so it was stopped.`)) }, seconds * 1000)
    worker.once('message', (report) => { clearTimeout(timer); worker.terminate(); resolve(report) })
    worker.once('error', (error) => { clearTimeout(timer); reject(error.code === 'ERR_WORKER_OUT_OF_MEMORY' ? new Error('This file needs more memory than a reader may use, so it was stopped.') : error) })
  })
}
