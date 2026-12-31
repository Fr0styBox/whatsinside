// For programs that want to use the readers themselves:
//   import { open } from 'whatsinside'
//   const { kind, report } = await open(bytes, 'winmail.dat')
import { loadAll } from '../lib/shelf.js'
import { look } from './look.js'
import { rank } from './match.js'
import { guess } from './guess.js'

export { look, rank, guess }
export { check } from './check.js'
export { loadAll as kinds } from '../lib/shelf.js'

export async function open(bytes, name = '') {
  const [best] = rank(await loadAll(), bytes, name)
  return best ? { kind: best.kind, report: look(best.kind, bytes, { name }) } : { kind: null, guess: guess(bytes, name) }
}
