import { scan, ask } from './scan.js'
import { findings, unknownFile, xray, esc, a } from './view.js'
import { wireXray } from './xray.js'
import { wav } from '../engine/wav.js'

const REPO = 'https://github.com/matrixlolz/whatsinside'
const $ = (id) => document.getElementById(id)
const result = $('result'), input = $('file')
const PICTURES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', ico: 'image/x-icon', bmp: 'image/bmp', svg: 'image/svg+xml', avif: 'image/avif' }
const ending = (name) => name.toLowerCase().split('.').at(-1)

/** Files inside files: the way back is remembered here. */
let trail = []
/** For the workshop, which shows its own results. */
export const remember = (name, file, found) => { trail = [{ name, file, found }] }
let links = []
const link = (bytes, type) => { const url = URL.createObjectURL(new Blob([bytes], { type })); links.push(url); return url }

function wait(name) {
  result.hidden = false
  result.innerHTML = `<div class="band"><p class="wait" role="status">Looking inside ${esc(name)}…</p></div>`
  result.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
}

function show(found, name) {
  links.forEach((url) => URL.revokeObjectURL(url))
  links = []
  const { kind, others, report, guess, bytes, sample } = found
  const way = trail.length > 1 ? `<nav class="trail" aria-label="Files you came through">${trail.map((t, i) => (i < trail.length - 1 ? `<button data-back="${i}">${esc(t.name)}</button>` : `<span>${esc(t.name)}</span>`)).join(' › ')}</nav>` : ''
  if (!kind) {
    result.innerHTML = `<div class="band">${way}${unknownFile(guess)}</div>`
    const picture = PICTURES[guess.known?.ext]
    if (picture) result.querySelector('.verdict').insertAdjacentHTML('afterend', `<img class="preview" alt="The picture" src="${link(bytes, picture)}">`)
  } else {
    result.innerHTML = `<div class="band">${way}
      <header class="verdict"><h2>${esc(name)} is ${esc(a(kind.name))}</h2><p>${esc(kind.story)}</p>${kind.tip ? `<p>${esc(kind.tip)}</p>` : ''}${sample ? `<p class="small">This is a sample. ${esc(sample.about)}</p>` : ''}</header>
      ${report.problem ? `<p class="problem"><b>Careful.</b> ${esc(report.problem)}</p>` : ''}
      ${kind.preview ? `<img class="preview" alt="The picture" src="${link(bytes, kind.preview)}">` : ''}
      ${findings(report.shows)}
      <p class="small">Read by the <a href="${esc(kind.id)}" data-kind>${esc(kind.name)}</a> reader, written by <a href="https://github.com/${esc(kind.by)}">@${esc(kind.by)}</a>.${others.length ? ` Not right? Try it as ${others.map((o) => `<button class="text" data-as="${esc(o.id)}">${esc(o.name)}</button>`).join(', ')}.` : ''} Something wrong? <a href="${REPO}/issues/new?template=wrong.yml">Tell us</a>, without sending the file.</p>
    </div><div class="band screen">${xray(report, REPO, kind)}</div>`
    const self = result.querySelector('[data-kind]')
    self.href = new URL(`../open/${kind.id}/`, import.meta.url).href
    wireXray(result.querySelector('.xray'), report, bytes)
  }
  wire(report?.shows || [], found, name)
}

export function wire(shows, found, name, root = result) {
  root.querySelectorAll('canvas[data-show]').forEach((canvas) => {
    const s = shows[canvas.dataset.show]
    canvas.getContext('2d').putImageData(new ImageData(s.pixels, s.width, s.height), 0, 0)
    if (s.width < 200) canvas.style.width = `${s.width * Math.max(1, Math.floor(256 / s.width))}px`
  })
  root.querySelectorAll('audio[data-sound]').forEach((audio) => { audio.src = link(wav(shows[audio.dataset.sound]), 'audio/wav') })
  let small = 0
  root.querySelectorAll('.files li').forEach((row) => {
    const s = shows[row.querySelector('[data-save]').dataset.save]
    const type = PICTURES[ending(s.name)]
    if (type && small++ < 60) row.insertAdjacentHTML('afterbegin', `<img alt="" src="${link(s.bytes, type)}">`)
  })
}

async function open(file, { again, kind } = {}) {
  if (!again) trail = [{ name: file.name, file }]
  wait(file.name)
  try {
    const found = await scan(file, kind)
    trail.at(-1).found = found
    show(found, file.name)
  } catch (error) {
    result.innerHTML = `<div class="band"><p class="problem"><b>That didn’t work.</b> ${esc(error.message)}</p></div>`
  }
}

async function openSample(kind, number) {
  wait('the sample')
  try {
    const found = await ask({ job: 'sample', kind, number })
    trail = [{ name: found.sample.name, file: new File([found.bytes], found.sample.name), found }]
    show(found, found.sample.name)
  } catch (error) {
    result.innerHTML = `<div class="band"><p class="problem"><b>That didn’t work.</b> ${esc(error.message)}</p></div>`
  }
}

result.addEventListener('click', (event) => {
  const on = (key) => event.target.closest(`[data-${key}]`)
  const last = trail.at(-1)
  const shows = last?.found?.report?.shows || []
  if (on('save')) {
    const s = shows[on('save').dataset.save]
    const anchor = document.createElement('a')
    anchor.href = URL.createObjectURL(new Blob([s.bytes]))
    anchor.download = s.name
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(anchor.href), 10_000)
  } else if (on('open')) {
    const s = shows[on('open').dataset.open]
    const file = new File([s.bytes], s.name)
    trail.push({ name: s.name, file })
    open(file, { again: true })
  } else if (on('back')) {
    trail = trail.slice(0, Number(on('back').dataset.back) + 1)
    open(trail.at(-1).file, { again: true })
  } else if (on('as')) open(last.file, { again: true, kind: on('as').dataset.as })
  else if (on('workshop')) toWorkshop(last)
})

/** The workshop is another page. A small file travels there inside this browser tab. */
async function toWorkshop({ file }) {
  try {
    if (file.size <= 262_144) {
      const bytes = new Uint8Array(await file.arrayBuffer())
      let raw = ''
      for (const b of bytes) raw += String.fromCharCode(b)
      sessionStorage.setItem('workshop-file', JSON.stringify({ name: file.name, data: btoa(raw) }))
    }
  } catch { /* then the workshop asks for the file again */ }
  location.href = new URL('../workshop/', import.meta.url).href
}

if (input) {
  input.addEventListener('change', () => { if (input.files[0]) open(input.files[0]); input.value = '' })
  for (const type of ['dragenter', 'dragover']) addEventListener(type, (event) => { event.preventDefault(); document.body.classList.add('drop') })
  for (const type of ['dragleave', 'drop']) addEventListener(type, (event) => { if (type === 'drop' || !event.relatedTarget) document.body.classList.remove('drop') })
  addEventListener('drop', (event) => { event.preventDefault(); if (event.dataTransfer.files[0]) open(event.dataTransfer.files[0]) })
  addEventListener('paste', (event) => { const file = event.clipboardData?.files[0]; if (file) open(file) })
}
document.querySelectorAll('[data-sample]').forEach((button) => button.addEventListener('click', () => openSample(button.dataset.sample, Number(button.dataset.number || 0))))

const search = $('search')
search?.addEventListener('input', () => {
  const words = search.value.toLowerCase().replace(/^\*?\./, '').trim()
  let count = 0
  document.querySelectorAll('.tags > li').forEach((tag) => { tag.hidden = !tag.dataset.find.includes(words); if (!tag.hidden) count++ })
  document.querySelectorAll('.shelf').forEach((shelf) => { shelf.hidden = !shelf.querySelector('.tags > li:not([hidden])') })
  $('none').hidden = count > 0
})
document.querySelectorAll('[data-copy]').forEach((button) => button.addEventListener('click', () => {
  navigator.clipboard.writeText(button.previousElementSibling.textContent).then(() => { button.textContent = 'Copied' }, () => { button.textContent = 'Please copy by hand' })
}))
