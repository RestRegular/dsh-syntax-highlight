/**
 * Pure helpers shared by the Host half (normalization) and the Client half
 * (tokenization + settings UI). No DOM, no Cordis, no package imports: this
 * module is copied verbatim into both halves of the published bundle.
 *
 * A "language" is a JSON object:
 *   { id, label, extensions:[...], caseInsensitive:bool,
 *     lineComment, blockComment:[open,close],
 *     commentRules:[{ name, type, open, close, flags, innerRules }],
 *     keywords:[], types:[], builtins:[],
 *     rules:[{ name, type, pattern, flags }],
 *     theme:{ keyword, type, string, comment, number, function, operator, punctuation } }
 * Rules are ordered; the first matching rule at a cursor wins. `type` maps to
 * a theme color (a CSS value or a var(--...)).
 *
 * Comments come in two flavours: the legacy fixed-string `lineComment` /
 * `blockComment` markers, and the richer `commentRules` where `open` and
 * `close` are JavaScript regex sources (so nested/anchored/multi-char
 * delimiters work). `commentRules` take priority over the legacy markers.
 * A rule with no `close` behaves as a line comment. `innerRules: true` keeps
 * applying the token rules inside the comment (e.g. @param / TODO).
 */

export const TOKEN_TYPES = [
  'keyword', 'type', 'builtin', 'string', 'comment', 'number', 'function',
  'operator', 'punctuation', 'constant', 'link', 'parameter', 'property', 'plain',
]

/** Themes are maps of token type -> CSS color. Values may be var(--...) references. */
export const BUILTIN_THEMES = {
  'shiki': {
    keyword: 'var(--shiki-token-keyword)', type: 'var(--shiki-token-constant)',
    builtin: 'var(--shiki-token-function)', string: 'var(--shiki-token-string)',
    comment: 'var(--shiki-token-comment)', number: 'var(--shiki-token-constant)',
    function: 'var(--shiki-token-function)', operator: 'var(--shiki-token-punctuation)',
    punctuation: 'var(--shiki-token-punctuation)', constant: 'var(--shiki-token-constant)',
    link: 'var(--shiki-token-link)', parameter: 'var(--shiki-token-parameter)',
    property: 'var(--shiki-token-parameter)', plain: 'var(--shiki-foreground)',
  },
  'github': {
    keyword: '#d73a49', type: '#6f42c1', builtin: '#005cc5', string: '#032f62',
    comment: '#6a737d', number: '#005cc5', function: '#6f42c1', operator: '#d73a49',
    punctuation: '#24292e', constant: '#005cc5', link: '#032f62',
    parameter: '#e36209', property: '#e36209', plain: 'var(--dsw-alias-label-primary)',
  },
  'monokai': {
    keyword: '#f92672', type: '#66d9ef', builtin: '#a6e22e', string: '#e6db74',
    comment: '#75715e', number: '#ae81ff', function: '#a6e22e', operator: '#f92672',
    punctuation: '#f8f8f2', constant: '#ae81ff', link: '#e6db74',
    parameter: '#f8f8f2', property: '#f8f8f2', plain: 'var(--dsw-alias-label-primary)',
  },
  'dracula': {
    keyword: '#ff79c6', type: '#8be9fd', builtin: '#50fa7b', string: '#f1fa8c',
    comment: '#6272a4', number: '#bd93f9', function: '#50fa7b', operator: '#ff79c6',
    punctuation: '#f8f8f2', constant: '#bd93f9', link: '#f1fa8c',
    parameter: '#f8f8f2', property: '#f8f8f2', plain: 'var(--dsw-alias-label-primary)',
  },
}

function isObject(value) { return value !== null && typeof value === 'object' && !Array.isArray(value) }
function str(value, fallback = '') { return typeof value === 'string' ? value : fallback }
function strList(value) {
  return Array.isArray(value) ? value.filter(v => typeof v === 'string' && v.length > 0) : []
}
function escapeRegExp(text) { return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }
function words(list) { return list.map(escapeRegExp).join('|') }

/** Normalize one token rule. Returns undefined for invalid entries. */
export function normalizeRule(raw) {
  if (!isObject(raw)) return undefined
  const pattern = str(raw.pattern)
  if (pattern === '') return undefined
  let flags = str(raw.flags, 'g')
  if (!flags.includes('g')) flags += 'g'
  try { new RegExp(pattern, flags) } catch { return undefined }
  return {
    name: str(raw.name),
    type: TOKEN_TYPES.includes(raw.type) ? raw.type : 'keyword',
    pattern,
    flags,
  }
}

/** Normalize one regex-driven comment rule. `open` is required; `close` optional. */
export function normalizeCommentRule(raw) {
  if (!isObject(raw)) return undefined
  const open = str(raw.open)
  if (open === '') return undefined
  let flags = str(raw.flags)
  if (!flags.includes('g')) flags += 'g'
  try { new RegExp(open, flags) } catch { return undefined }
  const close = str(raw.close)
  if (close !== '') {
    try { new RegExp(close, flags) } catch { return undefined }
  }
  return {
    name: str(raw.name),
    type: TOKEN_TYPES.includes(raw.type) ? raw.type : 'comment',
    open,
    close,
    flags,
    innerRules: raw.innerRules === true,
  }
}

/** Normalize a theme map, falling back to the shiki palette per token. */
export function normalizeTheme(raw) {
  const base = BUILTIN_THEMES.shiki
  const out = {}
  for (const type of TOKEN_TYPES) {
    out[type] = isObject(raw) && typeof raw[type] === 'string' && raw[type] !== ''
      ? raw[type] : base[type]
  }
  return out
}

/** Normalize one language definition. */
export function normalizeLanguage(raw) {
  if (!isObject(raw)) return undefined
  const id = str(raw.id).trim()
  if (id === '') return undefined
  const label = str(raw.label).trim() || id
  const extensions = strList(raw.extensions).map(e => e.replace(/^\./, '').toLowerCase()).filter(Boolean)
  let lineComment = str(raw.lineComment)
  if (lineComment === '') lineComment = '//'
  let blockComment = Array.isArray(raw.blockComment) && raw.blockComment.length === 2
    && typeof raw.blockComment[0] === 'string' && typeof raw.blockComment[1] === 'string'
    ? [raw.blockComment[0], raw.blockComment[1]] : undefined
  if (!blockComment || !blockComment[0] || !blockComment[1]) blockComment = undefined
  const rules = (Array.isArray(raw.rules) ? raw.rules : []).map(normalizeRule).filter(Boolean)
  return {
    id,
    label,
    extensions,
    caseInsensitive: raw.caseInsensitive === true,
    lineComment,
    blockComment,
    keywords: strList(raw.keywords),
    types: strList(raw.types),
    builtins: strList(raw.builtins),
    commentRules: (Array.isArray(raw.commentRules) ? raw.commentRules : []).map(normalizeCommentRule).filter(Boolean),
    rules,
    theme: normalizeTheme(raw.theme),
  }
}

/** Turn a saved config object into a normalized language list. */
export function normalizeLanguages(raw) {
  if (!isObject(raw)) return []
  const list = Array.isArray(raw.languages) ? raw.languages : []
  const seen = new Set()
  const out = []
  for (const entry of list) {
    const lang = normalizeLanguage(entry)
    if (!lang || seen.has(lang.id)) continue
    seen.add(lang.id)
    out.push(lang)
  }
  return out
}

/** Default config: no languages until the user creates one, with a stable empty shape. */
export function emptyConfig() { return { languages: [] } }

/* ------------------------------------------------------------------ *
 * Tokenizer
 * ------------------------------------------------------------------ */

function flagsFor(language, rule) {
  let flags = rule.flags || 'g'
  if (!flags.includes('g')) flags += 'g'
  if (language.caseInsensitive && !flags.includes('i')) flags += 'i'
  return flags
}

/** Build ordered regex rules for a language (keywords/types/builtins first, then custom rules). */
export function compileLanguage(language) {
  const rules = []
  const baseFlags = language.caseInsensitive ? 'gi' : 'g'
  const push = (type, source, flags = baseFlags) => {
    try { rules.push({ type, regex: new RegExp(source, flags) }) } catch { /* skip invalid */ }
  }
  if (language.keywords.length > 0) push('keyword', '\\b(?:' + words(language.keywords) + ')\\b')
  if (language.types.length > 0) push('type', '\\b(?:' + words(language.types) + ')\\b')
  if (language.builtins.length > 0) push('builtin', '\\b(?:' + words(language.builtins) + ')\\b(?=\\s*\\()')
  for (const rule of language.rules) {
    try { rules.push({ type: rule.type, regex: new RegExp(rule.pattern, flagsFor(language, rule)) }) } catch { /* skip */ }
  }
  return rules
}

function matchAt(rule, text, index) {
  rule.regex.lastIndex = index
  const m = rule.regex.exec(text)
  return m && m.index === index && m[0].length > 0 ? m[0] : null
}

function commentColor(language) { return language.theme.comment }

/** Compile comment rules. Custom regex rules fully replace the legacy markers. */
export function compileCommentRules(language) {
  const flags = language.caseInsensitive ? 'gi' : 'g'
  const custom = language.commentRules || []
  if (custom.length > 0) {
    const out = []
    for (const rule of custom) {
      try {
        out.push({
          open: new RegExp(rule.open, flags),
          close: rule.close ? new RegExp(rule.close, flags) : null,
          type: rule.type,
          innerRules: rule.innerRules === true,
        })
      } catch { /* skip invalid */ }
    }
    return out
  }
  const out = []
  if (language.blockComment) {
    try {
      out.push({
        open: new RegExp(escapeRegExp(language.blockComment[0]), flags),
        close: new RegExp(escapeRegExp(language.blockComment[1]), flags),
        type: 'comment', innerRules: false,
      })
    } catch { /* skip */ }
  }
  if (language.lineComment) {
    try {
      out.push({
        open: new RegExp(escapeRegExp(language.lineComment), flags),
        close: null, type: 'comment', innerRules: false,
      })
    } catch { /* skip */ }
  }
  return out
}

function findAt(regex, text, index) {
  regex.lastIndex = index
  const m = regex.exec(text)
  return m && m.index === index && m[0].length > 0 ? m : null
}

/** Find a delimiter anywhere at or after `index` (used for closing markers). */
function searchFrom(regex, text, index) {
  regex.lastIndex = index
  const m = regex.exec(text)
  return m && m[0].length > 0 ? m : null
}

/** Color a comment span, optionally running token rules inside it. */
function emitComment(runs, text, rule, language, compiled) {
  const base = language.theme[rule.type] || language.theme.comment
  if (!rule.innerRules || compiled.length === 0) {
    runs.push({ text, color: base })
    return
  }
  let cursor = 0
  while (cursor < text.length) {
    let best = null, bestType = null
    for (const r of compiled) {
      const tok = matchAt(r, text, cursor)
      if (tok !== null) { best = tok; bestType = r.type; break }
    }
    if (best === null) {
      let end = cursor + 1
      while (end < text.length) {
        let hit = false
        for (const r of compiled) { if (matchAt(r, text, end) !== null) { hit = true; break } }
        if (hit) break
        end += 1
      }
      runs.push({ text: text.slice(cursor, end), color: base })
      cursor = end
    } else {
      runs.push({ text: best, color: language.theme[bestType] || base })
      cursor += best.length
    }
  }
}

function tokenizeLine(line, language, compiled, comments, state) {
  const runs = []
  let cursor = 0
  while (cursor < line.length) {
    if (state.inComment !== undefined) {
      const rule = comments[state.inComment]
      if (rule) {
        const close = rule.close ? searchFrom(rule.close, line, cursor) : null
        if (close) {
          const end = close.index + close[0].length
          emitComment(runs, line.slice(cursor, end), rule, language, compiled)
          cursor = end
          state.inComment = undefined
          continue
        }
        emitComment(runs, line.slice(cursor), rule, language, compiled)
        cursor = line.length
        break
      }
      state.inComment = undefined
    }
    let hitIndex = -1, openMatch = null
    for (let i = 0; i < comments.length; i += 1) {
      const m = findAt(comments[i].open, line, cursor)
      if (m) { hitIndex = i; openMatch = m; break }
    }
    if (hitIndex >= 0) {
      const rule = comments[hitIndex]
      const afterOpen = openMatch.index + openMatch[0].length
      if (rule.close) {
        const close = searchFrom(rule.close, line, afterOpen)
        if (close) {
          const end = close.index + close[0].length
          emitComment(runs, line.slice(cursor, end), rule, language, compiled)
          cursor = end
          continue
        }
        emitComment(runs, line.slice(cursor), rule, language, compiled)
        state.inComment = hitIndex
        cursor = line.length
        break
      }
      emitComment(runs, line.slice(cursor), rule, language, compiled)
      cursor = line.length
      break
    }
    let best = null, bestType = null
    for (const rule of compiled) {
      const text = matchAt(rule, line, cursor)
      if (text !== null) { best = text; bestType = rule.type; break }
    }
    if (best === null) {
      let end = cursor + 1
      while (end < line.length) {
        let hit = false
        if (!hit) for (const c of comments) { if (findAt(c.open, line, end)) { hit = true; break } }
        if (!hit) for (const rule of compiled) { if (matchAt(rule, line, end) !== null) { hit = true; break } }
        if (hit) break
        end += 1
      }
      runs.push({ text: line.slice(cursor, end), color: language.theme.plain })
      cursor = end
    } else {
      runs.push({ text: best, color: language.theme[bestType] || language.theme.plain })
      cursor += best.length
    }
  }
  return runs.length > 0 ? runs : [{ text: '', color: language.theme.plain }]
}

/** Tokenize source text into lines of { text, color } runs. */
export function tokenize(code, language) {
  const compiled = compileLanguage(language)
  const comments = compileCommentRules(language)
  const lines = String(code).split('\n').map(line => line.replace(/\r$/, ''))
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop()
  const state = { inComment: undefined }
  return lines.map(line => tokenizeLine(line, language, compiled, comments, state))
}
