// Verify UI internationalization: every user-facing string in SettingsPage goes
// through translate(), and the zh/en dictionaries define the same keys.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const client = readFileSync(fileURLToPath(new URL('../client.js', import.meta.url)), 'utf8')

// Extract the zh and en dictionaries by evaluating the register call region.
// Simpler: match the two object literals by their key sets.
function keysOf(dictName) {
  const start = client.indexOf(`${dictName}: {`)
  assert.ok(start >= 0, `${dictName} dictionary must exist`)
  let i = client.indexOf('{', start), depth = 0, end = -1
  for (; i < client.length; i++) {
    if (client[i] === '{') depth++
    else if (client[i] === '}') { depth--; if (depth === 0) { end = i; break } }
  }
  const body = client.slice(start, end + 1)
  return new Set([...body.matchAll(/(?:^|[\s,{])([A-Za-z]\w*):\s*['"]/gm)].map(m => m[1]))
}
const zh = keysOf('zh'), en = keysOf('en')
assert.ok(zh.size > 20, 'zh dictionary should have many keys')
assert.deepEqual([...zh].sort(), [...en].sort(), 'zh and en must define identical keys')

// Every key referenced by t('...') in the UI must exist in both dictionaries.
const used = new Set([...client.matchAll(/\bt\('([A-Za-z]\w*)'/g)].map(m => m[1]))
for (const key of used) {
  assert.ok(zh.has(key), `t('${key}') missing from zh dictionary`)
  assert.ok(en.has(key), `t('${key}') missing from en dictionary`)
}

// The main slot must carry locale so the host injects the plugin dictionary.
assert.ok(client.includes("{ name: 'main', key: ID, locale: NS }"), 'main panel must declare locale NS')

// No obvious hardcoded English UI labels left in the render section.
const spStart = client.indexOf('function SettingsPage')
const section = client.slice(spStart, client.indexOf('Preview registry', spStart))
for (const label of ['Language details', 'Token rules', 'Live preview', 'Highlight style', 'Save language', 'Case insensitive']) {
  assert.ok(!section.includes(`'${label}'`), `hardcoded label "${label}" must use t()`)
}

console.log('i18n: ok —', zh.size, 'keys,', used.size, 'used, zh/en identical')
