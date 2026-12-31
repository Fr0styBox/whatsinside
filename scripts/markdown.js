// The little bit of Markdown that wanted/*.md needs: headings, lists, tables, code, bold and links.
import { esc } from '../site/view.js'

const inline = (text) => text.split(/(`[^`]+`)/).map((part) => (part.length > 2 && part[0] === '`' ? `<code>${esc(part.slice(1, -1))}</code>`
  : esc(part).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>'))).join('')

const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim()))

export function markdown(text) {
  const blocks = text.split(/(```[a-z]*\n[^]*?\n```)/).flatMap((part) => (part.startsWith('```') ? [part] : part.split(/\n{2,}/)))
  return blocks.map((block) => {
    const lines = block.trim().split('\n')
    if (!lines[0]) return ''
    if (lines[0].startsWith('```')) return `<pre>${esc(lines.slice(1, -1).join('\n'))}</pre>`
    if (lines[0].startsWith('## ')) return `<h3>${inline(lines[0].slice(3))}</h3>`
    if (lines[0].startsWith('- ')) return `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`
    if (lines[0].startsWith('|')) return `<div class="wide"><table><thead><tr>${cells(lines[0]).map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${lines.slice(2).map((l) => `<tr>${cells(l).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    return `<p>${inline(lines.join(' '))}</p>`
  }).filter(Boolean).join('\n')
}
