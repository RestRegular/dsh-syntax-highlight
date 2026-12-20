// Unit tests for the Host-side config normalization and the shared tokenizer.
// Imports the real source modules so the published logic is what gets tested.
import assert from 'node:assert/strict'
import { normalizeConfig } from '../index.js'
import { normalizeLanguage, normalizeLanguages, tokenize, normalizeRule, normalizeCommentRule, BUILTIN_THEMES } from '../shared.js'
import { builtinLanguages } from '../rules.js'

// --- config normalization -------------------------------------------------
const config = normalizeConfig({
  languages: [
    { id: 'MyLang', label: 'My Lang', extensions: ['.MY', 'other'], keywords: ['fun', 'ret'], theme: { keyword: '#f00' } },
    { id: 'MyLang', label: 'dup' }, // duplicate id dropped
    { label: 'no id' }, // dropped
  ],
  customRules: [{ type: 'link', pattern: '@task\\b' }, { pattern: '[' }, { pattern: 'x', type: 'bogus' }],
})
assert.equal(config.languages.length, 1)
assert.equal(config.languages[0].id, 'MyLang')
assert.deepEqual(config.languages[0].extensions, ['my', 'other'])
assert.equal(config.languages[0].theme.keyword, '#f00')
assert.equal(config.customRules.length, 2) // invalid '[' dropped; bogus type defaults to keyword
assert.equal(config.customRules[0].type, 'link')
assert.equal(config.customRules[1].type, 'keyword')
assert.equal(config.customRules[0].flags, 'g')

// --- regex comment rules --------------------------------------------------
const cr = normalizeCommentRule({ open: '^=begin', close: '^=end', flags: 'm', innerRules: true })
assert.ok(cr)
assert.equal(cr.type, 'comment')
assert.equal(cr.innerRules, true)
assert.equal(normalizeCommentRule({ open: '(' }), undefined) // invalid regex
assert.equal(normalizeCommentRule({ open: 'a', close: '[' }), undefined) // invalid close

// --- rule validation ------------------------------------------------------
assert.equal(normalizeRule({ pattern: '(' }), undefined)
assert.ok(normalizeRule({ pattern: 'a', flags: 'i' }).flags.includes('g'))
assert.ok(normalizeRule({ pattern: 'a', type: 'nonsense' }).type === 'keyword')

// --- language normalization ----------------------------------------------
const lang = normalizeLanguage({
  id: 'demo', extensions: ['d'], lineComment: '//', blockComment: ['/*', '*/'],
  keywords: ['fun', 'var'], types: ['int'], builtins: ['sout'],
  rules: [{ type: 'number', pattern: '\\d+' }],
  theme: { keyword: '#123456' },
})
assert.ok(lang)
assert.equal(lang.blockComment[0], '/*')
assert.equal(lang.rules.length, 1)
assert.equal(lang.theme.keyword, '#123456')
assert.equal(lang.theme.string, BUILTIN_THEMES.shiki.string) // falls back

// --- tokenizer ------------------------------------------------------------
const lines = tokenize('fun main() {\n  var x = 42 // hi\n}', lang)
assert.equal(lines.length, 3)
const body = lines[1].map(r => r.text).join('')
assert.equal(body, '  var x = 42 // hi')
const colors = lines[1].map(r => r.color)
assert.ok(colors.includes('#123456'), 'keyword color applied')
assert.ok(colors.includes(lang.theme.comment), 'comment color applied')
assert.ok(colors.includes(lang.theme.number), 'number color applied')

// block comments span lines
const block = tokenize('/* start\nend */ x', lang)
assert.equal(block.length, 2)
assert.ok(block[1][0].color === lang.theme.comment, 'block comment continues on next line')

// regex comment rules: anchored, multi-char delimiters, override fixed markers
const wiki = normalizeLanguage({
  id: 'wiki', extensions: ['wiki'], lineComment: '//', // must be overridden
  commentRules: [
    { type: 'comment', open: '^=begin', close: '^=end', flags: 'm', innerRules: true },
    { type: 'comment', open: '--\\[\\[', close: '\\]\\]' },
  ],
  keywords: ['TODO', 'NOTE'],
  theme: { keyword: '#f00' },
})
const wikiLines = tokenize('=begin\n// TODO fix\n=end x', wiki)
assert.equal(wikiLines.length, 3)
// The // line is INSIDE the =begin..=end block, so it is not a line comment.
assert.ok(wikiLines[1].some(r => r.color === wiki.theme.keyword), 'innerRules highlights TODO inside comment')
assert.ok(wikiLines[2].some(r => r.color === wiki.theme.comment), 'regex close ends the block')

// commentRules override legacy fixed markers: a --[[ ]] block is recognized
const luaish = tokenize('x --[[ hidden\nstill hidden ]] y', wiki)
assert.ok(luaish[0].some(r => r.color === wiki.theme.comment), 'custom open regex matches')
assert.ok(luaish[1].some(r => r.color === wiki.theme.comment), 'custom block spans lines')
const afterClose = luaish[1].find(r => r.text.includes(' y'))
assert.ok(afterClose && afterClose.color !== wiki.theme.comment, 'text after close is no longer a comment')

// case-insensitive language
const ci = normalizeLanguage({ id: 'ci', extensions: ['ci'], caseInsensitive: true, keywords: ['FUN'] })
const ciLines = tokenize('fun x', ci)
assert.ok(ciLines[0].some(r => r.color === ci.theme.keyword), 'case-insensitive keyword matched')

// --- built-in presets -----------------------------------------------------
const presets = builtinLanguages()
assert.ok(presets.length >= 5)
assert.ok(presets.some(l => l.id === 'rio'))
assert.equal(normalizeLanguages({ languages: presets }).length, presets.length)

console.log('logic: ok')
