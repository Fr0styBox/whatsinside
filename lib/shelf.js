// Finds the readers on disk.
import { readdir } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
export const KINDS = path.join(ROOT, 'kinds')

export async function ids() {
  return (await readdir(KINDS)).filter((file) => file.endsWith('.js')).map((file) => file.slice(0, -3)).sort()
}

export async function load(id) {
  const { default: kind } = await import(pathToFileURL(path.join(KINDS, `${id}.js`)))
  return { ...kind, id }
}

export const loadAll = async () => Promise.all((await ids()).map(load))
