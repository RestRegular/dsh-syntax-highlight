/**
 * Host half of @restregular/dsh-syntax-highlight.
 *
 * Declares the Config descriptor. `languages` is the volatile, user-editable
 * list of language definitions (id, label, extensions, keywords, types,
 * builtins, ordered regex rules, and a per-token theme). The legacy
 * `customRules` field is kept for backwards compatibility and appended to the
 * Rio preset by the Client.
 *
 * All normalization logic lives in shared.js; this file mirrors the compact
 * subset needed at activation so the Host has no Client/DOM dependency.
 */

/** One config node, with the `meta.volatile` flag the settings service reads. */
function descriptor(node) {
  const result = {
    ...node,
    meta: { ...(node.meta ?? {}) },
    toJSON() {
      return JSON.parse(JSON.stringify({ ...this, toJSON: undefined }))
    },
  }
  if (node.dict !== undefined) {
    result.dict = Object.fromEntries(
      Object.entries(node.dict).map(([key, child]) => [key, descriptor(child)]),
    )
  }
  if (node.inner !== undefined) result.inner = descriptor(node.inner)
  if (node.list !== undefined) result.list = node.list.map(descriptor)
  return result
}

const TOKEN_TYPES = [
  'keyword', 'type', 'builtin', 'string', 'comment', 'number', 'function',
  'operator', 'punctuation', 'constant', 'link', 'parameter', 'property', 'plain',
]

const RULE_FIELDS = {
  name: { type: 'string', meta: { description: 'Optional label for this rule.' } },
  type: { type: 'string', meta: { description: 'Token type to color: ' + TOKEN_TYPES.join(', ') + '.' } },
  pattern: { type: 'string', meta: { description: 'JavaScript regular-expression source.' } },
  flags: { type: 'string', meta: { description: 'Regular-expression flags; defaults to g.' } },
}

const COMMENT_RULE_FIELDS = {
  name: { type: 'string', meta: { description: 'Optional label for this comment rule.' } },
  type: { type: 'string', meta: { description: 'Token type to color (defaults to comment).' } },
  open: { type: 'string', meta: { description: 'Opening delimiter as a JavaScript regex source (required).' } },
  close: { type: 'string', meta: { description: 'Closing delimiter regex source; empty means line comment.' } },
  flags: { type: 'string', meta: { description: 'Regular-expression flags; g added automatically.' } },
  innerRules: { type: 'boolean', meta: { description: 'Keep applying token rules inside the comment.' } },
}

const THEME_FIELDS = Object.fromEntries(TOKEN_TYPES.map(type => [type, {
  type: 'string',
  meta: { description: 'CSS color for ' + type + ' tokens (a value or var(--...)).' },
}]))

const LANGUAGE_FIELDS = {
  id: { type: 'string', meta: { description: 'Unique language id, e.g. rio or mylang.' } },
  label: { type: 'string', meta: { description: 'Display name shown in the preview header.' } },
  extensions: { type: 'array', inner: { type: 'string' }, meta: { description: 'File extensions without a leading dot.' } },
  caseInsensitive: { type: 'boolean', meta: { description: 'Case-insensitive token matching.' } },
  lineComment: { type: 'string', meta: { description: 'Line comment marker, e.g. //, #, --.' } },
  blockComment: { type: 'array', inner: { type: 'string' }, meta: { description: 'Block comment [open, close], e.g. ["/*", "*/"].' } },
  commentRules: { type: 'array', inner: { type: 'object', dict: COMMENT_RULE_FIELDS }, meta: { description: 'Regex-driven comment delimiters; override lineComment/blockComment. Supports open/close regexes and innerRules.' } },
  keywords: { type: 'array', inner: { type: 'string' }, meta: { description: 'Keyword words.' } },
  types: { type: 'array', inner: { type: 'string' }, meta: { description: 'Type words.' } },
  builtins: { type: 'array', inner: { type: 'string' }, meta: { description: 'Builtin function names (highlighted when called).' } },
  rules: { type: 'array', inner: { type: 'object', dict: RULE_FIELDS }, meta: { description: 'Ordered regex token rules; first match wins.' } },
  theme: { type: 'object', dict: THEME_FIELDS, meta: { description: 'Per-token CSS colors.' } },
}

const CONFIG_FIELDS = {
  languages: {
    type: 'array',
    inner: { type: 'object', dict: LANGUAGE_FIELDS },
    meta: { volatile: true, description: 'Language highlight definitions. Edit from the sidebar Syntax highlight page.' },
  },
  customRules: {
    type: 'array',
    inner: { type: 'object', dict: RULE_FIELDS },
    meta: { volatile: true, description: 'Deprecated: extra rules appended to the Rio preset; use languages instead.' },
  },
}

export const Config = Object.assign(descriptor({ type: 'object', dict: CONFIG_FIELDS }), {
  '~standard': {
    version: 1,
    vendor: 'dsh-syntax-highlight',
    validate(value) {
      try {
        return { value: normalizeConfig(value) }
      } catch (error) {
        return { issues: [{ message: error instanceof Error ? error.message : String(error) }] }
      }
    },
  },
})

function isObject(value) { return value !== null && typeof value === 'object' && !Array.isArray(value) }
function str(value, fallback = '') { return typeof value === 'string' ? value : fallback }
function strList(value) { return Array.isArray(value) ? value.filter(v => typeof v === 'string' && v.length > 0) : [] }

function normalizeRule(raw) {
  if (!isObject(raw)) return undefined
  const pattern = str(raw.pattern)
  if (pattern === '') return undefined
  let flags = str(raw.flags, 'g')
  if (!flags.includes('g')) flags += 'g'
  try { new RegExp(pattern, flags) } catch { return undefined }
  return { name: str(raw.name), type: TOKEN_TYPES.includes(raw.type) ? raw.type : 'keyword', pattern, flags }
}

function normalizeCommentRule(raw) {
  if (!isObject(raw)) return undefined
  const open = str(raw.open)
  if (open === '') return undefined
  let flags = str(raw.flags)
  if (!flags.includes('g')) flags += 'g'
  try { new RegExp(open, flags) } catch { return undefined }
  const close = str(raw.close)
  if (close !== '') { try { new RegExp(close, flags) } catch { return undefined } }
  return {
    name: str(raw.name), type: TOKEN_TYPES.includes(raw.type) ? raw.type : 'comment',
    open, close, flags, innerRules: raw.innerRules === true,
  }
}

function normalizeLanguage(raw) {
  if (!isObject(raw)) return undefined
  const id = str(raw.id).trim()
  if (id === '') return undefined
  const label = str(raw.label).trim() || id
  const extensions = strList(raw.extensions).map(e => e.replace(/^\./, '').toLowerCase()).filter(Boolean)
  let lineComment = str(raw.lineComment)
  if (lineComment === '') lineComment = '//'
  const bc = Array.isArray(raw.blockComment) && raw.blockComment.length === 2
    && typeof raw.blockComment[0] === 'string' && typeof raw.blockComment[1] === 'string'
    && raw.blockComment[0] && raw.blockComment[1] ? [raw.blockComment[0], raw.blockComment[1]] : undefined
  const theme = {}
  if (isObject(raw.theme)) for (const type of TOKEN_TYPES) if (typeof raw.theme[type] === 'string') theme[type] = raw.theme[type]
  return {
    id, label, extensions, caseInsensitive: raw.caseInsensitive === true, lineComment, blockComment: bc,
    keywords: strList(raw.keywords), types: strList(raw.types), builtins: strList(raw.builtins),
    commentRules: (Array.isArray(raw.commentRules) ? raw.commentRules : []).map(normalizeCommentRule).filter(Boolean),
    rules: (Array.isArray(raw.rules) ? raw.rules : []).map(normalizeRule).filter(Boolean),
    theme,
  }
}

export function normalizeConfig(raw) {
  const source = isObject(raw) ? raw : {}
  const seen = new Set()
  const languages = []
  for (const entry of (Array.isArray(source.languages) ? source.languages : [])) {
    const lang = normalizeLanguage(entry)
    if (lang && !seen.has(lang.id)) { seen.add(lang.id); languages.push(lang) }
  }
  const customRules = (Array.isArray(source.customRules) ? source.customRules : [])
    .map(normalizeRule).filter(Boolean)
  return { languages, customRules }
}

import { registerBundledSkill } from './skill.js'

export function apply(ctx, _config) {
  // Publish the bundled skill that teaches agents how to add languages through
  // this plugin. Missing `skills` service only means no skill — never breaks us.
  registerBundledSkill(ctx, (message) => {
    try { console.warn(message) } catch (_e) { /* logging unavailable */ }
  })
}
