// The words and the frame of every page. build-site.js fills them in.
import { esc, findings, outline, legend, percent, a } from '../site/view.js'
import { bytesText } from '../engine/words.js'
import { SORTS } from '../engine/look.js'
import { SHELVES } from '../engine/check.js'

export const SITE = 'https://matrixlolz.github.io/whatsinside/'
export const INDEXNOW_KEY = 'f9be80b31944997620d13ea3a1ba6622'
export const REPO = 'https://github.com/matrixlolz/whatsinside'

const RULES = "default-src 'none'; script-src 'self' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src blob:; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'"

/** How people call these files: “.lnk” or “winmail.dat”. */
export const ending = (kind) => (kind.names[0].startsWith('*.') ? kind.names[0].slice(1) : kind.names[0] === '$I*' ? '$I…' : kind.names[0])
export const endings = (kind) => kind.names.map((n) => (n.startsWith('*.') ? n.slice(1) : n)).filter((n) => !n.includes('*'))

/** The sample as a stripe of colours, painted with nothing but CSS. */
export function stripe({ layers: [{ paint, size }] }, steps = 48) {
  const parts = []
  for (let i = 0; i < steps; i++) {
    const count = [0, 0, 0, 0, 0]
    for (let k = Math.floor((i / steps) * size); k < Math.max(((i + 1) / steps) * size, Math.floor((i / steps) * size) + 1); k++) count[paint[k]]++
    const sort = SORTS[count.indexOf(Math.max(...count))]
    if (parts.at(-1)?.sort === sort) parts.at(-1).to = i + 1
    else parts.push({ sort, from: i, to: i + 1 })
  }
  return `<span class="stripe" style="background-image:linear-gradient(90deg,${parts.map((p) => `var(--${p.sort}) ${((p.from / steps) * 100).toFixed(1)}% ${((p.to / steps) * 100).toFixed(1)}%`).join(',')})"></span>`
}

const LOGO = '<svg viewBox="0 0 34 34" aria-hidden="true"><rect x="2" y="9" width="30" height="21" rx="3" fill="#14181a"/><path d="M12 9V5h10v4" fill="none" stroke="#14181a" stroke-width="3"/><rect x="7" y="14" width="9" height="11" fill="#f59b35"/><rect x="18" y="14" width="9" height="5" fill="#5aa7e4"/><rect x="18" y="21" width="9" height="4" fill="#63b97a"/></svg>'

export function page({ title, description, path = '', here = '', body, script = 'app', extra = '', index = true }) {
  const up = '../'.repeat(path.split('/').filter(Boolean).length)
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${RULES}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${index ? `<link rel="canonical" href="${SITE}${path}">` : '<meta name="robots" content="noindex">'}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="website"><meta property="og:url" content="${SITE}${path}"><meta property="og:image" content="${SITE}site/card.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${up}site/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${up}site/style.css">
${extra}</head>
<body>
<a class="skip" href="#main">To the content</a>
<header class="sign"><nav aria-label="Main">
  <a class="home" href="${up || './'}">${LOGO}What’s inside?</a>
  <a href="${up || './'}#kinds">All kinds of files</a>
  <a href="${up}workshop/"${here === 'workshop' ? ' aria-current="page"' : ''}>Add a kind</a>
  <a href="${REPO}">GitHub</a>
</nav></header>
<main id="main">
${body(up)}
</main>
<footer><div class="band"><p>What’s inside? is free and open source, under the MIT licence.</p><a href="${REPO}">Code on GitHub</a><a href="${REPO}/issues/new/choose">Tell us about a problem</a><a href="${up}site/fonts/LICENSE.txt">Font licence</a></div></footer>
<script type="module" src="${up}site/${script}.js"></script>
</body>
</html>
`
}

const BAG = `<svg class="bag" viewBox="0 0 660 430" role="img" aria-label="X-ray of a suitcase full of files">
<rect x="236" y="18" width="188" height="70" rx="18" fill="none" stroke="var(--number)" stroke-width="14" opacity=".75"/>
<rect x="24" y="62" width="612" height="330" rx="34" fill="var(--number)" opacity=".13"/><rect x="24" y="62" width="612" height="330" rx="34" fill="none" stroke="var(--number)" stroke-width="7"/>
<path d="M24 118h612M24 338h612" stroke="var(--number)" stroke-width="3" opacity=".5"/><rect x="92" y="392" width="54" height="22" rx="8" fill="var(--number)"/><rect x="514" y="392" width="54" height="22" rx="8" fill="var(--number)"/>
<g class="item"><g transform="rotate(-7 160 220)"><path d="M78 122h118l34 34v150H78z" fill="var(--words)" opacity=".82"/><path d="M196 122v34h34" fill="none" stroke="var(--page)" stroke-width="4"/><path d="M98 170h84M98 192h112M98 214h100M98 236h112M98 258h70" stroke="var(--page)" stroke-width="8"/></g></g>
<g class="item"><g transform="rotate(8 300 240)"><rect x="222" y="168" width="150" height="150" rx="8" fill="var(--number)" opacity=".85"/><rect x="258" y="168" width="78" height="52" fill="var(--page)" opacity=".75"/><rect x="308" y="176" width="16" height="36" fill="var(--number)"/><rect x="244" y="242" width="106" height="76" fill="var(--page)" opacity=".75"/><path d="M256 262h82M256 280h82M256 298h50" stroke="var(--number)" stroke-width="5"/></g></g>
<g class="item"><rect x="352" y="106" width="172" height="122" rx="6" fill="var(--inside)" opacity=".8"/><path d="M364 214l44-58 30 36 22-26 50 48z" fill="var(--page)" opacity=".85"/><circle cx="484" cy="134" r="13" fill="var(--page)" opacity=".85"/></g>
<g class="item" fill="var(--words)" opacity=".85"><circle cx="478" cy="280" r="25" fill="none" stroke="var(--words)" stroke-width="16"/><rect x="366" y="272" width="86" height="16"/><rect x="376" y="286" width="13" height="18"/><rect x="400" y="286" width="13" height="13"/></g>
<g><path d="M548 236l46 20 12 50-32 40-50-6-16-46z" fill="var(--unknown)"/><path d="M534 288a14 14 0 1 1 21 12c-6 4-7 7-7 12" fill="none" stroke="var(--on-unknown)" stroke-width="6" stroke-linecap="round"/><circle cx="548" cy="325" r="4" fill="var(--on-unknown)"/></g>
<g stroke="var(--ink)" stroke-width="1.5"><path d="M118 316v32M300 326v22M484 104V94M566 350v8"/></g>
<text x="70" y="366">winmail.dat</text><text x="262" y="366">level.dat</text><text x="444" y="88">Thumbs.db</text><text x="478" y="376">save_01.xyz</text>
</svg>`

const picker = (id = 'file') => `<input type="file" id="${id}"><label class="button main pick" for="${id}">Choose a file</label><span class="or">or drop one anywhere on this page</span>`

const tag = (kind, up) => `<li data-find="${esc([kind.name, kind.shelf, ...kind.names, kind.story].join(' ').toLowerCase().replaceAll('*', ''))}"><a href="${up}open/${kind.id}/"><strong>${esc(ending(kind))}</strong><span>${esc(kind.name)}</span>${stripe(kind.first)}<small>by @${esc(kind.by)}</small></a></li>`

const TRAYS = ['winmail-dat', 'windows-shortcut', 'doom-wad', 'minecraft-nbt', 'ds-store', 'midi-song', 'nes-game', 'sqlite-database', 'outlook-msg', 'jpeg']

export function home(kinds, wanted = []) {
  const people = [...new Set(kinds.map((k) => k.by))]
  const count = kinds.length
  return page({
    title: 'What’s inside this file? Open the files nothing else will',
    description: `Drop in a file your computer can’t open: winmail.dat, .lnk, .DS_Store, .msg, .dbf, game saves and more. See what is in it and what every byte is for. Free, and nothing is uploaded.`,
    extra: `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebApplication', name: 'What’s inside?', url: SITE, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, license: 'https://opensource.org/license/mit' }).replaceAll('<', '\\u003c')}</script>\n`,
    body: (up) => `<div class="band scanner"><div>
<h1>Open the files nothing else will</h1>
<p>Got a winmail.dat, an old save game or a file with no name? Drop it in. You see what is in it, and what every single byte is for.</p>
<p>${picker()}</p>
<p class="small">Your file stays on your computer. This page is not even allowed to go online.</p>
</div>${BAG}</div>
<section class="belt" aria-label="Samples"><p>No file at hand? Send one of these through.</p><ul>${TRAYS.map((id) => kinds.find((k) => k.id === id)).filter(Boolean).map((k) => `<li><button data-sample="${k.id}"><b>${esc(k.samples[0].name)}</b><span>${esc(k.name)}</span>${stripe(k.first)}</button></li>`).join('')}</ul></section>
<div id="result" hidden></div>
<section class="band" id="kinds"><div class="tools"><h2>${count} kinds of files so far</h2><label for="search">Find a kind<input type="search" id="search" placeholder=".msg, Mac, picture…" autocomplete="off"></label></div>
${SHELVES.map((shelf) => [shelf, kinds.filter((k) => k.shelf === shelf)]).filter(([, list]) => list.length).map(([shelf, list]) => `<div class="shelf"><h3>${shelf}</h3><ul class="tags">${list.map((k) => tag(k, up)).join('')}</ul></div>`).join('\n')}
<p id="none" hidden>Nobody has explained that kind yet. <a href="${up}workshop/">Would you like to be the first?</a></p></section>
<section class="signband"><div class="band columns"><div><h2>Know a file that nobody can open?</h2><p>Every kind of file here is one small piece of code, written by somebody who knew that kind. You can write one in your browser, with nothing to install. When it is accepted, it gets a page of its own with your name on it.</p><p><a class="button" href="${up}workshop/">Write a reader</a></p></div><div><h3>Written by</h3><ul class="people">${people.map((p) => `<li><a href="https://github.com/${esc(p)}">@${esc(p)}</a></li>`).join('')}</ul></div></div>${wanted.length ? `<div class="band"><h3>Waiting for somebody</h3><p>For each of these there is a description of the format, a sample, and the first lines of the reader. Pick one and go on from there.</p><ul class="wanted">${wanted.map((w) => `<li><a href="${up}workshop/#${w.id}">${esc(w.title)}</a></li>`).join('')}</ul></div>` : ''}</section>
<section class="beltband"><div class="band columns"><div><h2>On the command line</h2><p>You need <a href="https://nodejs.org">Node</a> 20 or newer.</p>
<div class="command"><pre>npx github:matrixlolz/whatsinside winmail.dat</pre><button data-copy>Copy</button></div>
<div class="command"><pre>npx github:matrixlolz/whatsinside winmail.dat --save out</pre><button data-copy>Copy</button></div></div>
<div><h2>For Claude and other AI agents</h2><p>An agent can’t read a .lnk or a .msg by itself. With this it can: it gets the contents as plain words.</p>
<div class="command"><pre>claude mcp add whatsinside -- npx -y github:matrixlolz/whatsinside mcp</pre><button data-copy>Copy</button></div></div></div></section>`,
  })
}

export function kindPage(kind, kinds) {
  const file = ending(kind), others = kinds.filter((k) => k.shelf === kind.shelf && k.id !== kind.id)
  const more = endings(kind).slice(1)
  const report = kind.first
  const called = kind.name.toLowerCase().includes(file.toLowerCase()) ? kind.name : `${file} (${kind.name})`
  return page({
    title: `Open ${a(file)} file online: ${kind.name}`,
    description: `${kind.story.split(/(?<=[.!?])\s/).slice(0, 2).join(' ').slice(0, 170)} Open it here for free. Nothing is uploaded.`,
    path: `open/${kind.id}/`,
    body: (up) => `<div class="band scanner"><div>
<h1>What’s inside ${a(esc(file))} file?</h1>
<p>${esc(kind.story)}</p>
<p>${picker()}</p>
<p class="small">Your file stays on your computer. This page is not even allowed to go online.</p>
</div><div><h2>${esc(called)}</h2>${kind.tip ? `<p>${esc(kind.tip)}</p>` : ''}${more.length ? `<p class="small">Also for ${more.map((m) => `<b>${esc(m)}</b>`).join(', ')}.</p>` : ''}
<p>${kind.samples.map((s, i) => `<button data-sample="${kind.id}" data-number="${i}">Look at a sample: ${esc(s.name)}</button>`).join(' ')}</p>
<p class="small">Reader by <a href="https://github.com/${esc(kind.by)}">@${esc(kind.by)}</a>. <a href="${REPO}/edit/main/kinds/${kind.id}.js">Improve it on GitHub</a>.</p></div></div>
<div id="result" hidden></div>
<section class="band"><h2>What you get to see</h2><p>This is what the reader finds in <b>${esc(kind.samples[0].name)}</b>. ${esc(kind.samples[0].about)}</p>
${findings(report.shows.filter((s) => s.type !== 'sound'), (s) => `<img src="${s.src}" width="${s.width}" height="${s.height}" alt="${esc(s.title)}"${s.width < 200 ? ` style="width:${s.width * Math.max(1, Math.floor(256 / s.width))}px"` : ''}>`).replace(/<button data-(open|save)[^>]*>[^<]*<\/button>/g, '')}</section>
<section class="band"><h2>How the file is built</h2><p>${bytesText(report.size)}, from the first byte to the last. ${percent(report.explained)} of the bytes are explained.</p>${legend}
${outline(report.tree, { most: 220, open: 1, place: false }).replace(/<(\/?)button/g, '<$1span')}
<h3>Where this is described</h3><ul>${kind.sources.map((s) => `<li><a href="${esc(s)}">${esc(s.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a></li>`).join('')}</ul></section>
${others.length ? `<section class="band"><h2>More from “${esc(kind.shelf)}”</h2><ul class="tags">${others.map((k) => tag(k, up)).join('')}</ul></section>` : ''}
<section class="beltband"><div class="band"><h2>On the command line</h2><div class="command"><pre>npx github:matrixlolz/whatsinside ${/[\s$()]/.test(kind.samples[0].name) ? `'${esc(kind.samples[0].name)}'` : esc(kind.samples[0].name)}</pre><button data-copy>Copy</button></div></div></section>`,
  })
}

/** One ending, several kinds: .dat can be nearly anything. */
export const endingPage = (end, list) => page({
  title: `What is a ${end} file, and how do I open it?`,
  description: `${end} files come from many different programs. Drop yours in to find out which kind it is and what is in it. Free, and nothing is uploaded.`,
  path: `ending/${end.slice(1)}/`,
  body: (up) => `<div class="band scanner"><div><h1>What is a ${esc(end)} file?</h1><p>Many programs use the ending ${esc(end)} for quite different things, so the name alone doesn’t tell you. The first bytes do. Drop your file in, and you see which kind it is and what is in it.</p><p>${picker()}</p><p class="small">Your file stays on your computer. This page is not even allowed to go online.</p></div>${BAG}</div>
<div id="result" hidden></div>
<section class="band"><h2>Kinds of ${esc(end)} files that can be opened here</h2><ul class="tags">${list.map((k) => tag(k, up)).join('')}</ul><p style="margin-top:1.5em">Yours is something else? You still get to see the words in it and other files hidden inside. And if you know what it is, <a href="${up}workshop/">you can explain it to everybody</a>.</p></section>`,
})

export const workshopPage = (kinds, wanted = []) => page({
  title: 'Write a reader for a new kind of file',
  description: 'Explain a kind of file that nothing opens yet. Write the reader in your browser, watch it work on a sample, and send it to the project. Nothing to install.',
  path: 'workshop/',
  here: 'workshop',
  script: 'workshop',
  body: (up) => `<section class="band"><h1>Write a reader</h1><p>A reader is one small file that says how a kind of file is built. Bring a sample, write what the bytes are, and watch the X-ray below fill with colour. Everything runs in your browser.</p>
<div class="fields"><label for="sample-file">Start with your own file<input type="file" id="sample-file"></label>${wanted.length ? `<label for="wanted">Or take one that is waiting<select id="wanted"><option value="">Choose…</option>${wanted.map((w) => `<option value="${w.id}">${esc(w.title)}</option>`).join('')}</select></label>` : ''}<label for="start-from">Or look at a finished one<select id="start-from"><option value="">Choose…</option>${kinds.map((k) => `<option value="${k.id}">${esc(k.name)}</option>`).join('')}</select></label><label for="id">Name of the reader<input type="text" id="id" spellcheck="false" autocomplete="off"></label></div>
<div class="workshop"><section id="task" aria-label="About this kind of file" tabindex="0" hidden></section><div class="write"><label for="code"><b>The reader</b></label><textarea id="code" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea><p class="small">Everything f and show can do: <a href="${REPO}/blob/main/docs/READERS.md">the guide</a>, ten minutes. Press Escape to leave the text with the keyboard.</p></div>
<div class="left"><div id="todo" aria-live="polite"></div><p><button id="send" class="main" disabled>Send it to the project</button></p><p id="note" class="small" role="status"></p></div></div></section>
<div id="result" hidden></div>`,
})

export const lostPage = () => page({
  title: 'Nothing here', description: 'This page does not exist.', index: false, path: '',
  body: () => `<div class="band"><h1>There is nothing inside this address</h1><p><a class="button main" href="/whatsinside/">Open a file instead</a></p></div>`,
}).replaceAll('href="site/', 'href="/whatsinside/site/').replaceAll('src="site/', 'src="/whatsinside/site/').replaceAll('href="./', 'href="/whatsinside/').replaceAll('href="workshop/', 'href="/whatsinside/workshop/')
