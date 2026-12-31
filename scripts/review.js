// Runs on GitHub for every pull request. It looks at the readers that changed and writes
// what it thinks into the summary of the run, in words a newcomer can follow.
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import path from 'node:path'
import { ids, ROOT } from '../lib/shelf.js'
import { checkInWorker } from '../lib/check.js'
import { said } from '../engine/check.js'

const base = process.env.BASE
const changed = base ? execFileSync('git', ['diff', '--name-only', '--diff-filter=d', `${base}...HEAD`], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean) : []
const wanted = base ? changed.filter((f) => /^kinds\/[^/]+\.js$/.test(f)).map((f) => path.basename(f, '.js')) : await ids()

const out = []
const say = (text) => { out.push(text); console.log(text) }
/** Text from a sample goes into a code block, where it can't become a link, a picture or a mention. */
const block = (text) => { const fence = '`'.repeat(Math.max(3, ...(text.match(/`+/g) || []).map((x) => x.length + 1))); return `${fence}\n${text}\n${fence}` }
let bad = 0

const lost = changed.filter((f) => f.endsWith('.js') && !f.includes('/') && f !== 'whatsinside.js')
if (lost.length) { bad++; say(`**${lost.join(', ')}** is outside the folder \`kinds/\`, so it isn't found. Please move it there.`) }

if (base && !wanted.length) say('No reader changed here, so there is nothing for this check to do.')
for (const id of wanted) {
  const { fix, better, kind, samples } = await checkInWorker(id)
  if (fix.length) bad++
  if (!base && !fix.length) { console.log(`✓ ${id}`); continue }
  say(`### ${fix.length ? '✗' : '✓'} ${kind?.name || id}\n`)
  if (fix.length) say(`Thank you! ${fix.length === 1 ? 'One thing is' : `${fix.length} things are`} left to do:\n\n${fix.map((x) => `- [ ] ${x.includes('\n') ? `${x.split('\n')[0]}\n\n${block(x.split('\n').slice(1).join('\n'))}` : x}`).join('\n')}\n`)
  else say('Everything this check looks for is there. Now a person will look at it. Thank you!\n')
  if (better.length) say(`Nice to have:\n\n${better.map((x) => `- ${x}`).join('\n')}\n`)
  for (const report of samples) say(`<details><summary>What it says about the sample (${report.size} bytes, ${Math.floor(report.explained * 1000) / 10}% explained)</summary>\n\n${block(`${report.name}\n\n${said(report).slice(0, 5000)}`)}\n</details>\n`)
}
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, out.join('\n') + '\n')
if (bad) { console.log('\nOpen the “Summary” of this run to read this in a nicer way.'); process.exitCode = 1 }
