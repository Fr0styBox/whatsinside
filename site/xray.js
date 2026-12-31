// The part of the page where bytes can be clicked.
import { SORTS } from '../engine/look.js'
import { esc } from './view.js'

const LINES = 24, WIDE = 16
const place = (n) => n.toString(16).toUpperCase().padStart(6, '0')

export function wireXray(root, report, bytes) {
  const layers = report.layers.map((l, i) => ({ ...l, bytes: i ? l.bytes : bytes }))
  const leaves = layers.map(() => [])
  const walk = (nodes, way) => {
    for (const n of nodes) {
      if (n.kids) walk(n.kids, [...way, n.value === undefined ? n.label : `${n.label} ${n.value}`])
      else leaves[n.layer || 0].push({ ...n, way })
    }
  }
  walk(report.tree, [])

  const pre = root.querySelector('.hex pre'), map = root.querySelector('.map'), says = root.querySelector('.says'), count = root.querySelector('.pager span')
  let layer = 0, page = 0, marked = null
  const size = () => LINES * WIDE
  const pages = () => Math.max(1, Math.ceil(layers[layer].size / size()))

  // A canvas doesn't understand var() or light-dark(), so ask the page what the colours came out as.
  const colours = () => {
    const probe = map.parentNode.insertBefore(document.createElement('i'), map)
    const found = Object.fromEntries(SORTS.map((s) => { probe.className = s; return [s, getComputedStyle(probe).backgroundColor] }))
    probe.remove()
    return found
  }

  const drawMap = () => {
    const { paint, size: length } = layers[layer]
    const width = Math.max(200, Math.floor(map.clientWidth || 800)), height = 40
    map.width = width
    const g = map.getContext('2d')
    const colour = colours()
    if (!paint || !length) return
    for (let x = 0; x < width; x++) {
      const from = Math.floor((x / width) * length), to = Math.max(from + 1, Math.floor(((x + 1) / width) * length))
      const sums = [0, 0, 0, 0, 0], step = Math.max(1, Math.floor((to - from) / 400))
      for (let i = from; i < to; i += step) sums[paint[i]]++
      const all = sums.reduce((n, s) => n + s, 0)
      let y = 0
      sums.forEach((n, sort) => { const h = (n / all) * height; g.fillStyle = colour[SORTS[sort]]; g.fillRect(x, y, 1, h + 1); y += h })
    }
    g.globalAlpha = 0.9
    const at = (page * size()) / length
    g.strokeStyle = getComputedStyle(root).color
    g.lineWidth = 3
    g.strokeRect(at * width + 1.5, 1.5, Math.max(6, (size() / length) * width) - 3, height - 3)
    g.globalAlpha = 1
  }

  const draw = () => {
    const { bytes: b, paint, size: length } = layers[layer]
    page = Math.max(0, Math.min(page, pages() - 1))
    const from = page * size(), to = Math.min(length, from + size())
    let out = ''
    for (let at = from; at < to; at += WIDE) {
      let nums = '', letters = ''
      for (let i = at; i < at + WIDE; i++) {
        if (i >= length) { nums += '   '; continue }
        const on = marked && marked.layer === layer && i >= marked.from && i < marked.to ? ' on' : ''
        const sort = paint ? SORTS[paint[i]] : 'unknown'
        nums += `<b data-b="${i}" class="${sort}${on}">${b[i].toString(16).padStart(2, '0')}</b>${i % WIDE === 7 ? '  ' : ' '}`
        letters += `<b data-b="${i}" class="${sort}${on}">${b[i] >= 33 && b[i] < 127 ? esc(String.fromCharCode(b[i])) : b[i] === 32 ? ' ' : '·'}</b>`
      }
      out += `<span>${place(at)}</span>  ${nums} ${letters}\n`
    }
    pre.innerHTML = out
    count.textContent = `${(from + 1).toLocaleString('en')} to ${to.toLocaleString('en')} of ${length.toLocaleString('en')}`
    root.querySelector('[data-page="-1"]').disabled = page === 0
    root.querySelector('[data-page="1"]').disabled = page >= pages() - 1
    drawMap()
  }

  const tell = (leaf, at) => {
    if (!leaf) { says.innerHTML = `<b>Nobody knows yet</b> what byte ${at.toLocaleString('en')} is for.`; return }
    says.innerHTML = `${leaf.way.length ? `<span>${esc(leaf.way.join(' › '))}</span>` : ''}<b>${esc(leaf.label)}</b>${leaf.value === undefined ? '' : ` ${esc(leaf.value)}`}${leaf.note ? `<small>${esc(leaf.note)}</small>` : ''}`
  }

  const setLayer = (n) => {
    layer = n
    page = 0
    root.querySelectorAll('[data-layer]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.layer) === n)))
  }

  const mark = (l, from, to, move) => {
    if (l !== layer) setLayer(l)
    marked = { layer: l, from, to }
    if (move && (from < page * size() || from >= (page + 1) * size())) page = Math.floor(from / size())
    draw()
  }

  const smallest = (at) => leaves[layer].filter((n) => at >= n.from && at < n.to).sort((x, y) => x.to - x.from - (y.to - y.from))[0]

  root.addEventListener('click', (event) => {
    const byte = event.target.closest('[data-b]'), part = event.target.closest('[data-at]')
    const turn = event.target.closest('[data-page]'), tab = event.target.closest('[data-layer]')
    if (byte) {
      const at = Number(byte.dataset.b), leaf = smallest(at)
      mark(layer, leaf ? leaf.from : at, leaf ? leaf.to : at + 1)
      tell(leaf, at)
    } else if (part) {
      const [l, from, to] = part.dataset.at.split(':').map(Number)
      mark(l, from, Math.max(to, from + (to > from ? 0 : 1)), true)
      const leaf = leaves[l].find((n) => n.from === from && n.to === to && part.textContent.startsWith(n.label))
      if (leaf) tell(leaf, from)
      else says.innerHTML = `<b>${esc(part.textContent)}</b> ${(to - from).toLocaleString('en')} bytes, from ${from.toLocaleString('en')}`
    } else if (turn) { page += Number(turn.dataset.page); draw() } else if (tab) { setLayer(Number(tab.dataset.layer)); draw() }
  })
  map.addEventListener('click', (event) => {
    const box = map.getBoundingClientRect()
    page = Math.floor((((event.clientX - box.left) / box.width) * layers[layer].size) / size())
    draw()
  })
  pre.addEventListener('keydown', (event) => {
    if (event.key === 'PageDown' || event.key === 'PageUp') { event.preventDefault(); page += event.key === 'PageDown' ? 1 : -1; draw() }
  })
  const watch = new ResizeObserver(drawMap)
  watch.observe(map)
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', drawMap)
  draw()
}
