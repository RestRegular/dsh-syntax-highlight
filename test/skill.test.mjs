// Validate the bundled SKILL.md and that the Host provider parses it into a
// legal candidate. Mirrors skill.js's frontmatter parser.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const skillPath = fileURLToPath(new URL('../skills/dsh-add-code-highlight/SKILL.md', import.meta.url))
const raw = readFileSync(skillPath, 'utf8')
const lines = raw.split(/\r?\n/u)
assert.equal(lines[0], '---', 'frontmatter must start with ---')
const end = lines.indexOf('---', 1)
assert.ok(end > 0, 'frontmatter must close with ---')
const head = lines.slice(1, end)
const body = lines.slice(end + 1).join('\n').trim()
const name = (/^name:\s*(\S+)\s*$/um.exec(head.join('\n')) || [])[1]
const desc = (/^description:\s*(.+?)\s*$/um.exec(head.join('\n')) || [])[1]
assert.equal(name, 'dsh-add-code-highlight', 'name must be kebab-case and match directory')
assert.ok(desc && desc.length > 10, 'description must be non-empty')
assert.ok(body.length > 100, 'body must have real instructions')

// The description drives catalog routing — it must mention the trigger tasks.
assert.ok(/syntax highlight|高亮/u.test(desc), 'description names the task')

// The skill must document the config route and the refresh caveat.
assert.ok(body.includes('config.languages'), 'body explains the config route')
assert.ok(/refresh|刷新/u.test(body), 'body mentions refresh after config change')

console.log('skill: ok —', name, '| body chars =', body.length)
