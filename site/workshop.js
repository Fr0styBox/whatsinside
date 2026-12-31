import { ask } from './scan.js'
import { esc, a, findings, xray } from './view.js'
import { wireXray } from './xray.js'
import { wire, remember } from './app.js'
import { template } from '../engine/template.js'
import { wrap } from '../engine/sample.js'

const REPO = 'https://github.com/matrixlolz/whatsinside'
const $ = (id) => document.getElementById(id)
const code = $('code'), id = $('id'), todo = $('todo'), result = $('result'), send = $('send'), note = $('note')
const KEEP = 'workshop-drafts'

// What you wrote stays in this browser, the newest first, so that nothing is lost when you look at something else.
const drafts = () => { try { return JSON.parse(localStorage.getItem(KEEP)) || [] } catch { return [] } }
const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify([{ id: id.value, code: code.value }, ...drafts().filter((d) => d.id !== id.value)].slice(0, 12))) } catch { /* private window */ } }
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)

async function squeeze(bytes) {
  try { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()) } catch { return null }
}

async function begin(name, bytes) {
  if (bytes.length > 262_144) { note.textContent = `${name} is too big for a sample. Please take one under 256 KB. It becomes a part of the project, so smaller is better.`; return }
  code.value = template({ name: `${name.includes('.') ? name.split('.').at(-1).toUpperCase() : name} file`, file: name, bytes, data: wrap(bytes, await squeeze(bytes)) })
  id.value = slug(name.includes('.') ? name.split('.').at(-1) + '-file' : name)
  explain()
  note.textContent = 'The sample becomes public with your reader. Only use a file you made yourself, or one that is free to share, with nothing private in it.'
  run()
}

/** The description of a kind that is waiting for somebody. The text comes from wanted/ in the project. */
function explain(about = '') {
  $('task').hidden = !about
  $('task').innerHTML = about
}

/** Opens one that is waiting, with what you wrote the last time if there is something. */
async function take(name, fresh) {
  const { WANTED } = await import('./wanted.js')
  if (!Object.hasOwn(WANTED, name)) return false
  const before = fresh ? null : drafts().find((d) => d.id === name)
  code.value = before ? before.code : WANTED[name].start
  id.value = name
  explain(WANTED[name].about)
  note.textContent = before ? 'This is what you wrote the last time. To begin again, choose it in the list above.' : ''
  run()
  return true
}

const endless = (at = 'the sample') => `Your reader never comes to an end with ${at}. Somewhere it counts or walks as far as a number in the file says, and in a damaged file that number can be enormous. Look at such numbers before you use them, and leave with f.stop('…') when they can’t be right.`

let timer
const later = () => { clearTimeout(timer); timer = setTimeout(run, 500) }

async function run() {
  keep()
  let found
  try { found = await ask({ job: 'try', id: id.value, source: code.value }, 15, endless) } catch (error) {
    if (/Something newer/.test(error.message)) return
    found = { fix: [error.message], better: [] }
  }
  const { fix, better, report, kind, bytes } = found
  const good = !fix.length
  todo.innerHTML = `<h2>${good ? 'Ready to send' : fix.length === 1 ? 'One thing left to do' : `${fix.length} things left to do`}</h2>
    ${fix.length ? `<ol>${fix.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : '<p>Everything the automatic check looks for is there.</p>'}
    ${better.length ? `<h3>Nice to have</h3><ul>${better.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`
  send.disabled = !good
  if (!report) return
  result.hidden = false
  result.innerHTML = `<div class="band"><header class="verdict"><h2>${esc(report.name)} is ${esc(a(kind.name))}</h2><p>${esc(kind.story)}</p></header>${report.problem ? `<p class="problem"><b>Careful.</b> ${esc(report.bug || report.problem)}</p>` : ''}${findings(report.shows)}</div><div class="band screen">${xray(report, REPO, null)}</div>`
  wireXray(result.querySelector('.xray'), report, bytes)
  remember(report.name, new File([bytes], report.name), found)
  wire(report.shows, found, report.name)
}

code.addEventListener('input', later)
id.addEventListener('input', later)
code.addEventListener('keydown', (event) => {
  if (event.key === 'Tab' && !event.shiftKey) { event.preventDefault(); code.setRangeText('  ', code.selectionStart, code.selectionEnd, 'end'); later() }
  if (event.key === 'Escape') id.focus() // so that the keyboard is never stuck in the code
})
$('sample-file').addEventListener('change', async (event) => { const file = event.target.files[0]; if (file) begin(file.name, new Uint8Array(await file.arrayBuffer())) })
$('start-from').addEventListener('change', async (event) => {
  const from = event.target.value
  if (!from) return
  // The text of a reader is a module like any other. The page may not fetch, so the build put it here.
  const { SOURCES } = await import('./sources.js')
  code.value = SOURCES[from]
  id.value = from
  note.textContent = ''
  explain()
  run()
})
$('wanted')?.addEventListener('change', (event) => { if (event.target.value) take(event.target.value, true) })
addEventListener('hashchange', () => take(location.hash.slice(1)))
send.addEventListener('click', async () => {
  const name = `${id.value}.js`
  const url = `${REPO}/new/main/kinds?filename=${encodeURIComponent(name)}`
  const whole = `${url}&value=${encodeURIComponent(code.value)}`
  const fits = whole.length < 7000
  let copied = true
  try { await navigator.clipboard.writeText(code.value) } catch { copied = false; if (!fits) code.select() }
  note.textContent = `${fits ? 'GitHub opens with your file in it.' : copied ? 'Your reader is copied. GitHub opens with an empty file: paste it there.' : 'Copy the code (it is selected), then paste it into the empty file on GitHub.'} If GitHub asks, press “Fork this repository”, which makes a copy of your own.${fits && copied ? ' Should the file be empty after that, paste it: your reader is copied.' : ''} Then press “Commit changes”, “Propose changes” and “Create pull request”.`
  open(fits ? whole : url, '_blank', 'noopener')
})

let brought
try { brought = JSON.parse(sessionStorage.getItem('workshop-file')); sessionStorage.removeItem('workshop-file') } catch { /* nothing brought */ }
const [draft] = drafts()
if (brought) begin(brought.name, Uint8Array.from(atob(brought.data), (c) => c.charCodeAt(0)))
else if (!(location.hash && await take(location.hash.slice(1)))) {
  if (draft && !(await take(draft.id))) { code.value = draft.code; id.value = draft.id; run() }
  else if (!draft) begin('scores.bin', Uint8Array.from([0x53, 0x43, 0x4f, 0x52, 3, 0, 0x41, 0x64, 0x61, 0, 0x2c, 1, 0x53, 0x61, 0x6d, 0, 0xfa, 0, 0x4e, 0x6f, 0x72, 0, 0x90, 1]))
}
