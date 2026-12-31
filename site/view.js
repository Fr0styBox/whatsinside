// Turns a report into a page. The words come from files made by strangers, so every
// single one goes through esc() before it becomes a part of the page.
import { clean, bytesText } from '../engine/words.js'

export const esc = (x) => clean(x ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
export const percent = (n) => (n > 0.9995 ? '100%' : `${Math.floor(n * 1000) / 10}%`)
export const a = (name) => (/^([aeio]|u(?!ni|se)|NES)/i.test(name) ? 'an ' : 'a ') + name
const hex = (n) => n.toString(16).toUpperCase().padStart(6, '0')

const table = (s) => `<div class="scroll"><table><thead><tr>${s.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${s.rows.slice(0, 200).map((row) => `<tr>${row.map((v) => `<td${typeof v === 'number' ? ' class="n"' : ''}>${esc(typeof v === 'number' && !Number.isInteger(v) ? Number(v.toPrecision(9)) : v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${s.total > Math.min(200, s.rows.length) ? `<p class="small">The first ${Math.min(200, s.rows.length)} of ${s.total.toLocaleString('en')} are shown.</p>` : ''}`

/** What the reader found, for people who only want what is in the file. */
export function findings(shows, picture = (s, i) => `<canvas data-show="${i}" width="${s.width}" height="${s.height}" role="img" aria-label="${esc(s.title)}"></canvas>`) {
  const facts = shows.filter((s) => s.type === 'fact')
  const files = shows.map((s, i) => [s, i]).filter(([s]) => s.type === 'file')
  const rest = shows.map((s, i) => [s, i]).filter(([s]) => !['fact', 'file'].includes(s.type))
  return [
    facts.length ? `<dl class="facts">${facts.map((s) => `<div${/^Careful/.test(s.label) ? ' class="careful"' : ''}><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join('')}</dl>` : '',
    files.length ? `<section class="found"><h3>Files inside</h3><ul class="files">${files.slice(0, 300).map(([s, i]) => `<li><b>${esc(s.name)}</b><span>${bytesText(s.bytes.length)}${s.about ? `, ${esc(s.about)}` : ''}</span><button data-open="${i}">Look inside</button><button data-save="${i}">Save</button></li>`).join('')}</ul></section>` : '',
    ...rest.map(([s, i]) => `<section class="found"><h3>${esc(s.title)}</h3>${{
      table: () => table(s),
      words: () => `<pre tabindex="0">${esc(s.text)}</pre>`,
      picture: () => `<div class="scroll picture">${picture(s, i)}</div>`,
      sound: () => `<audio data-sound="${i}" controls></audio>`,
    }[s.type]()}</section>`),
  ].join('')
}

/** The list of all parts, as nested lists that open and close. */
export function outline(tree, { most = 2500, open = 2, place = true } = {}) {
  let left = most, id = 0
  const walk = (nodes, deep) => {
    let out = ''
    for (const node of nodes) {
      node.id = id++
      if (left-- <= 0) { out += '<li class="small">… and more</li>'; break }
      const value = node.value === undefined ? '' : `<span class="v">${esc(node.value)}</span>`
      const line = `<i class="${node.sort}"></i>${esc(node.label)}${value ? (node.kids ? ' ' : ': ') + value : ''}`
      const note = node.note ? `<small>${esc(node.note)}</small>` : ''
      const at = place ? ` data-at="${node.layer || 0}:${node.from}:${node.to}"` : ''
      out += node.kids
        ? `<li><details${deep < open && nodes.length < 30 ? ' open' : ''}><summary${at}>${line}</summary>${note}<ul>${walk(node.kids, deep + 1)}</ul></details></li>`
        : `<li><button${at}>${line}</button>${note}</li>`
    }
    return out
  }
  return `<ul class="outline">${walk(tree, 0)}</ul>`
}

export const legend = '<ul class="legend"><li><i class="words"></i>words</li><li><i class="number"></i>numbers</li><li><i class="inside"></i>things inside</li><li><i class="gap"></i>empty</li><li><i class="unknown"></i>nobody knows yet</li></ul>'

/** The X-ray: a map of the whole file, sixteen-byte lines, and the list of parts next to it. */
export const xray = (report, repo, kind) => `<section class="xray" aria-label="Every byte">
  <div class="head"><h2>Every byte</h2><p><b class="big">${percent(report.explained)}</b> of the bytes are explained.${report.explained < 0.9995 && kind?.id ? ` Do you know what the rest is for? <a href="${repo}/edit/main/kinds/${kind.id}.js">Add it to this reader</a>.` : ''}</p>${legend}</div>
  ${report.layers.length > 1 ? `<div class="tabs" role="group" aria-label="Which bytes">${report.layers.map((l, i) => `<button data-layer="${i}" aria-pressed="${!i}">${esc(l.label)}, ${bytesText(l.size)}</button>`).join('')}</div>` : ''}
  <canvas class="map" height="40" role="img" aria-label="Map of the file. Click to go to a place."></canvas>
  <div class="split">
    <div class="hex"><div class="scroll"><pre tabindex="0" aria-label="The bytes"></pre></div><div class="pager"><button data-page="-1">Back</button><span></span><button data-page="1">Next</button></div><p class="says" aria-live="polite">Click a byte or a part to see what it is.</p></div>
    <div class="parts">${outline(report.tree)}</div>
  </div>
</section>`

export function unknownFile({ name, size, known, text, feel, words, inside, every }) {
  if (!size) return `<header class="verdict"><h2>${esc(name)} is empty</h2><p>There is not a single byte in it. The program that made it probably stopped before it was done, or the copy went wrong.</p></header>`
  return `<header class="verdict"><h2>${esc(name)} ${known ? `is ${a(esc(known.name))}` : text ? 'is plain text' : 'is new here'}</h2><p>${known ? `${esc(known.tip)} There is no reader for it here yet, so this is all I can say.` : text ? 'Any text editor opens it.' : 'Nobody has written a reader for this kind of file yet. This is what can be seen without one.'}</p></header>
  <dl class="facts"><div><dt>Size</dt><dd>${bytesText(size)}</dd></div>${text ? '' : `<div><dt>First look</dt><dd>${esc(feel)}</dd></div>`}${every ? `<div><dt>Rhythm</dt><dd>Something repeats every ${every} bytes. That often means a list of things of the same size.</dd></div>` : ''}</dl>
  ${text ? `<section class="found"><h3>The text</h3><pre tabindex="0">${esc(text.slice(0, 20_000))}</pre></section>` : ''}
  ${inside.length ? `<section class="found"><h3>Other files that seem to be inside</h3>${table({ columns: ['Where', 'What'], rows: inside.map((x) => [`0x${hex(x.at)}`, x.label]), total: inside.length })}</section>` : ''}
  ${words.length ? `<section class="found"><h3>Words that can be read in it</h3><pre tabindex="0">${words.slice(0, 200).map((w) => `${hex(w.at)}  ${esc(w.words.slice(0, 200))}`).join('\n')}</pre></section>` : ''}
  ${text ? '' : `<section class="invite"><h3>Do you know this kind of file?</h3><p>Then you can be the one who explains it to everybody. A reader is one small file of code, and the workshop makes the start of it for you.</p><button class="main" data-workshop>Write a reader for it</button></section>`}`
}
