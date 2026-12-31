// Looks at a reader the way a friendly reviewer would, and says in plain words what
// still has to change. The website, the command line and the tests all use this.
import { look } from './look.js'
import { fit, parseBytes } from './match.js'
import { unwrap } from './sample.js'
import { clean } from './words.js'

export const SHELVES = ['Mail', 'Windows', 'Mac', 'Phones', 'Games', 'Music', 'Pictures', 'Video', '3D and drawing', 'Archives', 'Data', 'Programs', 'AI models', 'Maps and sport', 'Science', 'Fonts', 'Old computers', 'Other']
const FIELDS = ['name', 'names', 'starts', 'spot', 'shelf', 'story', 'tip', 'sources', 'preview', 'by', 'after', 'read', 'samples']

/** A reader gets bytes and gives back words. It has no business with any of these. */
const BANNED = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|WebTransport|RTCPeerConnection|eval|Function|globalThis|window|document|self|process|require|importScripts|Worker|postMessage|localStorage|sessionStorage|indexedDB|navigator|location|caches|Deno|Bun|constructor|__proto__|SharedArrayBuffer|setTimeout|setInterval)\b/g

/** Everything a report says to people, as one text. */
export const said = (report) => report.shows.map((s) => ({
  fact: () => `${s.label}: ${s.value}`,
  table: () => [s.title, s.columns.join(' | '), ...s.rows.map((row) => row.join(' | '))].join('\n'),
  words: () => `${s.title}\n${s.text}`,
  picture: () => `${s.title} (picture, ${s.width} × ${s.height})`,
  sound: () => `${s.title} (sound)`,
  file: () => `${s.name} (${s.bytes.length} bytes)`,
})[s.type]()).join('\n')

const dice = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const withoutSamples = (source) => source.replace(/data\s*:\s*(`[^`]*`|'[^']*'|"[^"]*")/g, 'data: ``')
const withoutWords = (source) => source.replace(/^\s*\/\/.*$|\/\*[^]*?\*\/|\s\/\/\s.*$/gm, '').replace(/([([{=,:;!&|?>]\s*)\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\\n])+\/[a-z]*/g, '$1``').replace(/`(?:\\.|\$\{[^}]*\}|[^`\\])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, (text) => (text[0] === '`' ? (text.match(/\$\{[^}]*\}/g) || []).join(' ') : '``'))

/**
 * @param id      the name of the file without .js
 * @param kind    what the file gives back
 * @param source  the text of the file
 * @param others  all other readers, with their id
 * @param tell    is told what is being tried, so that somebody can stop a reader that never ends
 * @returns {{ fix: string[], better: string[], reports: object[] }}
 */
export function check(id, kind, source = '', others = [], tell = () => {}) {
  const fix = [], better = [], reports = []
  const text = (key, least, most) => {
    const value = kind[key]
    if (typeof value !== 'string' || !value.trim()) return fix.push(`“${key}” is missing.`)
    if (value.length < least) fix.push(`“${key}” is very short (${value.length} letters). Tell a bit more, at least ${least} letters.`)
    if (value.length > most) fix.push(`“${key}” is too long (${value.length} letters). Keep it under ${most}.`)
  }

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || id.length > 40) fix.push(`The file name “${id}” should be short, with small letters and dashes, like “windows-shortcut”.`)
  if (!kind || typeof kind !== 'object') return { fix: ['The file has to end up with “export default { … }”.'], better, reports }
  for (const key of Object.keys(kind)) if (!FIELDS.includes(key) && key !== 'id') fix.push(`“${key}” is not a part of a reader. Is it a typing mistake?`)
  text('name', 3, 50)
  text('story', 120, 700)
  if (kind.tip !== undefined) text('tip', 20, 400)
  else better.push('A “tip” would help: what can people do with this file, which program opens it?')
  if (!Array.isArray(kind.names) || !kind.names.length) fix.push('“names” is missing: how are these files called? For example ["*.lnk"].')
  else if (kind.names.some((n) => typeof n !== 'string' || !n.trim() || n === '*' || n === '*.*')) fix.push('“names” should be patterns like "*.lnk" or "winmail.dat", not one that fits every file.')
  if (!SHELVES.includes(kind.shelf)) fix.push(`“shelf” has to be one of: ${SHELVES.join(', ')}.`)
  if (kind.by === 'your-github-name') fix.push('“by” is your name on GitHub.')
  else if (typeof kind.by !== 'string' || !/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(kind.by)) fix.push('“by” is your name on GitHub, without the @.')
  if (!Array.isArray(kind.sources) || !kind.sources.length || !kind.sources.every((s) => /^https:\/\/\S+$/.test(s))) fix.push('“sources” is missing: at least one https link to the page where the format is described.')
  if (kind.starts === undefined && typeof kind.spot !== 'function') fix.push('How do I recognise these files? Give “starts” (the first bytes, like "50 41 43 4B") or a “spot” function.')
  try { for (const s of [kind.starts ?? []].flat()) parseBytes(typeof s === 'string' ? s : s.bytes) } catch (error) { fix.push(`“starts”: ${error.message}`) }
  // Words of the template that nobody has replaced yet.
  if (/^What is this kind of file, which program/.test(kind.story)) fix.push('“story” still holds the words of the template. Tell people what this kind of file is.')
  if (/^What can people do with it\?/.test(kind.tip)) fix.push('“tip” still holds the words of the template. Say what people can do with such a file.')
  if ((kind.sources || []).some?.((s) => /^https:\/\/example\.com\/the-page/.test(s))) fix.push('“sources” still holds the address of the template. Link to the page where the format is described.')
  if (typeof kind.read !== 'function') return { fix: [...fix, '“read” is missing. That is the part that goes through the file.'], better, reports }

  if (source) {
    const code = withoutSamples(source)
    if (code.length > 24_000) fix.push(`The file is very long (${Math.round(code.length / 1000)} KB without the samples). Can some of it go?`)
    if (source.length > 80_000) fix.push(`With its samples the file has ${Math.round(source.length / 1000)} KB. Please keep it under 80 KB. A smaller sample is enough.`)
    const pure = withoutWords(code)
    const bad = [...new Set(pure.match(BANNED) || [])]
    if (bad.length) fix.push(`A reader only turns bytes into words, so it can’t use ${bad.join(', ')}.`)
    if (/\[\s*['"`](constructor|__proto__)['"`]\s*\]/.test(code)) fix.push('A reader only turns bytes into words, so it can’t use constructor or __proto__.')
    if (/\bimport\s*\(/.test(pure)) fix.push('A reader can’t load other code while it runs.')
    for (const [, from] of code.matchAll(/^\s*(?:import|export)\b[^'"]*?from\s*['"]([^'"]+)['"]/gm)) if (!/^\.\.\/helpers\/[a-z0-9-]+\.js$/.test(from)) fix.push(`A reader can only import from ../helpers/, not from “${from}”.`)
  }

  if (!Array.isArray(kind.samples) || !kind.samples.length) return { fix: [...fix, 'A sample is missing. It shows on the page, and it proves that the reader works.'], better, reports }

  const me = { ...kind, id }
  for (const sample of kind.samples) {
    const called = `Sample “${clean(sample?.name || '(no name)')}”`
    if (!sample?.name) fix.push(`${called} needs a “name”: what the file is called.`)
    if (typeof sample?.about !== 'string' || sample.about.length < 15) fix.push(`${called} needs an “about”: who made it, and why it is fine to share it here.`)
    else if (/^Who made this file, and why/.test(sample.about)) fix.push(`${called}: “about” still holds the words of the template. Say who made the file, and why it is fine to share it.`)
    let bytes
    try { bytes = unwrap(String(sample?.data ?? '')) } catch (error) { fix.push(`${called}: ${error.message}.`); continue }
    if (bytes.length > 262_144) fix.push(`${called} is ${Math.round(bytes.length / 1024)} KB. Please make one under 256 KB.`)

    const own = fit(me, bytes, sample.name)
    if (!own) fix.push(`${called} is not recognised by your own “starts” or “spot”.`)
    for (const other of others) {
      if (other.id === id) continue
      const points = fit(other, bytes, sample.name)
      if (points > own) fix.push(`${called} is taken for “${other.name}”. Make “spot” or “starts” more exact.`)
      else if (points && points === own) fix.push(`${called} could just as well be “${other.name}”. Give one more sign that tells them apart.`)
    }

    tell(`the sample “${clean(sample.name)}”`)
    const report = look(me, bytes, { name: sample.name })
    reports.push({ sample, bytes, report })
    if (report.bug) { fix.push(`${called}: your reader stopped with a mistake: ${report.bug}`); continue }
    // One thing at a time: a reader that stops halfway can't show or explain much yet.
    if (report.problem) { fix.push(`${called}: the reader stops halfway. ${report.problem}`); continue }
    if (!report.shows.length) fix.push(`${called}: nothing is shown. Use show.fact(), show.table() or another one to tell people what is inside.`)
    const part = Math.floor(report.explained * 1000) / 10
    if (part < 60) fix.push(`${called}: only ${part}% of the bytes are explained. Get it to 60% or more, and use f.unknown() for what nobody knows.`)
    else if (part < 90) better.push(`${called}: ${part}% of the bytes are explained. Can you find out more?`)

    const words = said(report)
    if (!Array.isArray(sample.expect) || sample.expect.length < 2) fix.push(`${called} needs an “expect” list with two or more things that your reader has to find, like "Rows: 5".`)
    else {
      const missing = sample.expect.filter((want) => !words.includes(want)).map((want) => `“${want}”`)
      if (missing.length) fix.push(`${called} should show ${missing.join(' and ')}, but it doesn’t. ${words ? `It shows:\n${words.slice(0, 600)}` : 'It shows nothing yet.'}`)
    }

    const mails = (words.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || []).filter((m) => !/@(.+\.)?example\.(com|org|net)$/i.test(m))
    if (mails.length) better.push(`${called} holds a mail address (${mails[0]}). If it belongs to a real person, please use one that ends in example.com.`)
    const user = /(?:\\Users\\|\/Users\/|\/home\/)([^\\/\s]+)/.exec(words)
    if (user && !/^(sam|ada|noor|user|public|me|example)$/i.test(user[1])) better.push(`${called} holds the user name “${user[1]}”. Is that a real one? “sam” is fine for a made-up one.`)

    const labels = new Set(), bare = new Set()
    let block = null
    const walk = (nodes) => { for (const n of nodes) { if (n.kids) walk(n.kids); else { labels.add(n.label); if (!n.note && n.sort === 'number') bare.add(n.label); if (n.sort === 'inside' && !n.layer && n.to - n.from > bytes.length / 2) block = n } } }
    walk(report.tree)
    if (block && report.layers.length === 1 && !report.shows.some((s) => ['picture', 'sound', 'file'].includes(s.type))) better.push(`${called}: more than half of the file is one block, “${clean(block.label)}”. Is there something in it that people would like to see?`)
    for (const label of labels) if (label.length > 80) { fix.push(`The label “${label.slice(0, 40)}…” is very long. Put the explanation in the note, the second thing you give to f.u8() and the others.`); break }
    if (labels.size > 4 && bare.size > labels.size * 0.85) better.push('Hardly any number has a note. A few words help people who see this kind of file for the first time.')

    const hurt = damage(me, bytes, sample.name, tell)
    if (hurt) fix.push(`${called}: ${hurt}`)
  }
  return { fix: [...new Set(fix)], better: [...new Set(better)], reports }
}

/** Files from the internet are cut off, broken or made to cause trouble. A reader has to stay calm. */
export function damage(kind, bytes, name, tell = () => {}) {
  const random = dice(bytes.length + 7)
  const tries = []
  for (let i = 0; i < 24; i++) tries.push([`cut off after ${Math.floor((bytes.length * i) / 24)} bytes`, () => bytes.slice(0, Math.floor((bytes.length * i) / 24))])
  const head = Math.min(bytes.length, 4096)
  for (let i = 0; i < 90; i++) {
    const changes = Array.from({ length: 1 + (i % 4) }, () => [Math.floor(random() * (i % 3 ? head : bytes.length)), i % 5 === 0 ? 255 : Math.floor(random() * 256)])
    tries.push([`byte ${changes.map(([at, b]) => `${at} set to ${b}`).join(', byte ')}`, () => { const copy = bytes.slice(); for (const [at, b] of changes) copy[at] = b; return copy }])
  }
  const began = Date.now()
  for (const [what, make] of tries) {
    const from = Date.now()
    tell(`a damaged copy of the sample (${what})`)
    const { bug } = look(kind, make(), { name })
    if (bug) return `with a damaged copy (${what}) your reader stops with a mistake: ${bug}. Use f.stop('…') when something can’t be right.`
    if (Date.now() - from > 4000) return `with a damaged copy (${what}) your reader takes ${Math.round((Date.now() - from) / 1000)} seconds. Is there a loop that goes on too long?`
    if (Date.now() - began > 20_000) break
  }
  return null
}
