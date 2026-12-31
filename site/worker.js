// Opens files away from the page, so that a strange file can't freeze it.
import { fit, rank } from '../engine/match.js'
import { look } from '../engine/look.js'
import { guess } from '../engine/guess.js'
import { check } from '../engine/check.js'
import { unwrap } from '../engine/sample.js'
import { SHELF } from '../kinds/shelf.js'

const load = async (id) => ({ ...(await import(`../kinds/${id}.js`)).default, id })
const about = ({ read, spot, samples, ...rest }) => rest

/** Only readers that could fit are loaded. The list knows how every kind starts. */
async function candidates(bytes, name) {
  const likely = SHELF.filter((entry) => !entry.starts || fit({ ...entry, spot: undefined }, bytes, name))
  return rank(await Promise.all(likely.map((entry) => load(entry.id))), bytes, name)
}

const JOBS = {
  async open({ bytes, name, size, kind: wanted }) {
    const fits = wanted ? [{ kind: await load(wanted) }] : await candidates(bytes, name)
    if (!fits.length) return { kind: null, others: [], guess: guess(bytes, name, size) }
    return { kind: about(fits[0].kind), others: fits.slice(1).map((x) => about(x.kind)), report: look(fits[0].kind, bytes, { name, size, paint: true }) }
  },

  async sample({ kind: id, number = 0 }) {
    const kind = await load(id)
    const sample = kind.samples[number]
    const bytes = unwrap(sample.data)
    return { bytes, sample: { name: sample.name, about: sample.about }, kind: about(kind), others: [], report: look(kind, bytes, { name: sample.name, paint: true }) }
  },

  /** For the workshop: runs a reader that somebody is writing right now. */
  async try({ id, source }) {
    const url = URL.createObjectURL(new Blob([source.replace(/(from\s*['"])\.\.\/helpers\//g, `$1${new URL('../helpers/', import.meta.url).href}`)], { type: 'text/javascript' }))
    let kind
    try { kind = (await import(url)).default } catch (error) { return { fix: [`The browser can’t understand the code yet: ${error.message}`], better: [] } } finally { URL.revokeObjectURL(url) }
    const { fix, better } = check(id, kind, source, await Promise.all(SHELF.map((entry) => load(entry.id))), (at) => self.postMessage({ at }))
    let bytes, name
    try { bytes = unwrap(kind.samples[0].data); name = kind.samples[0].name } catch { return { fix, better } }
    if (typeof kind.read !== 'function') return { fix, better }
    return { fix, better, bytes, kind: { name: '', story: '', by: '', ...about(kind), id }, others: [], report: look({ ...kind, id }, bytes, { name, paint: true }) }
  },
}

self.onmessage = async ({ data }) => {
  try { self.postMessage(await JOBS[data.job](data)) } catch (error) { self.postMessage({ error: error.message }) }
}
