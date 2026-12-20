;(function () {
'use strict';

/**
 * Client half of @restregular/dsh-syntax-highlight.
 *
 * Registers a document preview at `extension` priority for every configured
 * language extension, renders with a data-driven tokenizer whose colors and
 * rules are fully user-defined, and contributes a right-sidebar guide entry
 * that opens a management page where languages and highlight styles can be
 * created and edited.
 *
 * Persistence: the volatile Host config (`config.languages`) seeds the initial
 * value; edits are saved to localStorage and are immediately used by the
 * renderer. Import/export round-trips the whole config as JSON.
 */

window.__ModuleLoader__.load({
  id: '@restregular/dsh-syntax-highlight',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useMemo, useCallback, useEffect, useRef } = React

    /* ================================================================== *
     * shared.js (inlined: normalization + tokenizer)
     * ================================================================== */
    const TOKEN_TYPES = [
      'keyword', 'type', 'builtin', 'string', 'comment', 'number', 'function',
      'operator', 'punctuation', 'constant', 'link', 'parameter', 'property', 'plain',
    ]
    const BUILTIN_THEMES = {
      shiki: {
        keyword: 'var(--shiki-token-keyword)', type: 'var(--shiki-token-constant)',
        builtin: 'var(--shiki-token-function)', string: 'var(--shiki-token-string)',
        comment: 'var(--shiki-token-comment)', number: 'var(--shiki-token-constant)',
        function: 'var(--shiki-token-function)', operator: 'var(--shiki-token-punctuation)',
        punctuation: 'var(--shiki-token-punctuation)', constant: 'var(--shiki-token-constant)',
        link: 'var(--shiki-token-link)', parameter: 'var(--shiki-token-parameter)',
        property: 'var(--shiki-token-parameter)', plain: 'var(--shiki-foreground)',
      },
      github: {
        keyword: '#d73a49', type: '#6f42c1', builtin: '#005cc5', string: '#032f62',
        comment: '#6a737d', number: '#005cc5', function: '#6f42c1', operator: '#d73a49',
        punctuation: '#24292e', constant: '#005cc5', link: '#032f62',
        parameter: '#e36209', property: '#e36209', plain: 'var(--dsw-alias-label-primary)',
      },
      monokai: {
        keyword: '#f92672', type: '#66d9ef', builtin: '#a6e22e', string: '#e6db74',
        comment: '#75715e', number: '#ae81ff', function: '#a6e22e', operator: '#f92672',
        punctuation: '#f8f8f2', constant: '#ae81ff', link: '#e6db74',
        parameter: '#f8f8f2', property: '#f8f8f2', plain: 'var(--dsw-alias-label-primary)',
      },
      dracula: {
        keyword: '#ff79c6', type: '#8be9fd', builtin: '#50fa7b', string: '#f1fa8c',
        comment: '#6272a4', number: '#bd93f9', function: '#50fa7b', operator: '#ff79c6',
        punctuation: '#f8f8f2', constant: '#bd93f9', link: '#f1fa8c',
        parameter: '#f8f8f2', property: '#f8f8f2', plain: 'var(--dsw-alias-label-primary)',
      },
    }
    function isObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v) }
    function str(v, f) { return typeof v === 'string' ? v : (f === undefined ? '' : f) }
    function strList(v) { return Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.length > 0) : [] }
    function escapeRegExp(t) { return String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }
    function words(list) { return list.map(escapeRegExp).join('|') }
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
    function normalizeTheme(raw) {
      const base = BUILTIN_THEMES.shiki
      const out = {}
      for (const type of TOKEN_TYPES) out[type] = isObject(raw) && typeof raw[type] === 'string' && raw[type] !== '' ? raw[type] : base[type]
      return out
    }
    function normalizeLanguage(raw) {
      if (!isObject(raw)) return undefined
      const id = str(raw.id).trim()
      if (id === '') return undefined
      const label = str(raw.label).trim() || id
      const extensions = strList(raw.extensions).map(e => e.replace(/^\./, '').toLowerCase()).filter(Boolean)
      let lineComment = str(raw.lineComment)
      if (lineComment === '') lineComment = '//'
      let bc = Array.isArray(raw.blockComment) && raw.blockComment.length === 2
        && typeof raw.blockComment[0] === 'string' && typeof raw.blockComment[1] === 'string'
        && raw.blockComment[0] && raw.blockComment[1] ? [raw.blockComment[0], raw.blockComment[1]] : undefined
      return {
        id, label, extensions, caseInsensitive: raw.caseInsensitive === true, lineComment, blockComment: bc,
        keywords: strList(raw.keywords), types: strList(raw.types), builtins: strList(raw.builtins),
        commentRules: (Array.isArray(raw.commentRules) ? raw.commentRules : []).map(normalizeCommentRule).filter(Boolean),
        rules: (Array.isArray(raw.rules) ? raw.rules : []).map(normalizeRule).filter(Boolean),
        theme: normalizeTheme(raw.theme),
      }
    }
    function normalizeLanguages(raw) {
      if (!isObject(raw)) return []
      const list = Array.isArray(raw.languages) ? raw.languages : []
      const seen = new Set(); const out = []
      for (const entry of list) {
        const lang = normalizeLanguage(entry)
        if (lang && !seen.has(lang.id)) { seen.add(lang.id); out.push(lang) }
      }
      return out
    }
    function flagsFor(language, rule) {
      let flags = rule.flags || 'g'
      if (!flags.includes('g')) flags += 'g'
      if (language.caseInsensitive && !flags.includes('i')) flags += 'i'
      return flags
    }
    function compileLanguage(language) {
      const rules = []
      const baseFlags = language.caseInsensitive ? 'gi' : 'g'
      const push = (type, source, flags) => { try { rules.push({ type, regex: new RegExp(source, flags || baseFlags) }) } catch (_e) {} }
      if (language.keywords.length > 0) push('keyword', '\\b(?:' + words(language.keywords) + ')\\b')
      if (language.types.length > 0) push('type', '\\b(?:' + words(language.types) + ')\\b')
      if (language.builtins.length > 0) push('builtin', '\\b(?:' + words(language.builtins) + ')\\b(?=\\s*\\()')
      for (const rule of language.rules) {
        try { rules.push({ type: rule.type, regex: new RegExp(rule.pattern, flagsFor(language, rule)) }) } catch (_e) {}
      }
      return rules
    }
    function matchAt(rule, text, index) {
      rule.regex.lastIndex = index
      const m = rule.regex.exec(text)
      return m && m.index === index && m[0].length > 0 ? m[0] : null
    }
    function compileCommentRules(language) {
      const flags = language.caseInsensitive ? 'gi' : 'g'
      const custom = language.commentRules || []
      if (custom.length > 0) {
        const out = []
        for (const rule of custom) {
          try {
            out.push({
              open: new RegExp(rule.open, flags),
              close: rule.close ? new RegExp(rule.close, flags) : null,
              type: rule.type, innerRules: rule.innerRules === true,
            })
          } catch (_e) {}
        }
        return out
      }
      const out = []
      if (language.blockComment) {
        try { out.push({ open: new RegExp(escapeRegExp(language.blockComment[0]), flags), close: new RegExp(escapeRegExp(language.blockComment[1]), flags), type: 'comment', innerRules: false }) } catch (_e) {}
      }
      if (language.lineComment) {
        try { out.push({ open: new RegExp(escapeRegExp(language.lineComment), flags), close: null, type: 'comment', innerRules: false }) } catch (_e) {}
      }
      return out
    }
    function findAt(regex, text, index) {
      regex.lastIndex = index
      const m = regex.exec(text)
      return m && m.index === index && m[0].length > 0 ? m : null
    }
    function searchFrom(regex, text, index) {
      regex.lastIndex = index
      const m = regex.exec(text)
      return m && m[0].length > 0 ? m : null
    }
    function emitComment(runs, text, rule, language, compiled) {
      const base = language.theme[rule.type] || language.theme.comment
      if (!rule.innerRules || compiled.length === 0) { runs.push({ text, color: base }); return }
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
          runs.push({ text: text.slice(cursor, end), color: base }); cursor = end
        } else {
          runs.push({ text: best, color: language.theme[bestType] || base }); cursor += best.length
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
              cursor = end; state.inComment = undefined; continue
            }
            emitComment(runs, line.slice(cursor), rule, language, compiled)
            cursor = line.length; break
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
              cursor = end; continue
            }
            emitComment(runs, line.slice(cursor), rule, language, compiled)
            state.inComment = hitIndex; cursor = line.length; break
          }
          emitComment(runs, line.slice(cursor), rule, language, compiled)
          cursor = line.length; break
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
          runs.push({ text: line.slice(cursor, end), color: language.theme.plain }); cursor = end
        } else {
          runs.push({ text: best, color: language.theme[bestType] || language.theme.plain }); cursor += best.length
        }
      }
      return runs.length > 0 ? runs : [{ text: '', color: language.theme.plain }]
    }
    function tokenize(code, language) {
      const compiled = compileLanguage(language)
      const comments = compileCommentRules(language)
      const lines = String(code).split('\n').map(line => line.replace(/\r$/, ''))
      if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop()
      const state = { inComment: undefined }
      return lines.map(line => tokenizeLine(line, language, compiled, comments, state))
    }

    /* ================================================================== *
     * rules.js (inlined: built-in language presets)
     * ================================================================== */
    const PRESETS = [
      {
        id: 'rio', label: 'Rio', extensions: ['rio'], caseInsensitive: false, lineComment: '//', blockComment: ['/*', '*/'],
        keywords: ['fun', 'ret', 'return', 'var', 'const', 'if', 'elif', 'else', 'while', 'until', 'for', 'break', 'continue', 'try', 'catch', 'finally', 'throw', 'scope', 'spawn', 'lock', 'class', 'struct', 'ctor', 'this', 'super', 'import', 'static', 'as', 'in', 'new', 'true', 'false'],
        types: ['int', 'i32', 'float', 'bool', 'char', 'str', 'ptr', 'null', 'list', 'dict', 'series', 'Body', 'Content', 'Ref', 'Mut', 'Take', 'R', 'Pool', 'Link', 'Locked', 'Atomic', 'Chan'],
        builtins: ['sout', 'serr', 'soutv', 'clone', 'breakpoint', 'size', 'main'],
        rules: [
          { name: 'string', type: 'string', pattern: '"(?:\\\\.|[^"\\\\\\n])*"?', flags: 'g' },
          { name: 'string', type: 'string', pattern: "'(?:\\\\.|[^'\\\\\\n])*'?", flags: 'g' },
          { name: 'number', type: 'number', pattern: '\\b(?:0[xX][0-9a-fA-F]+|0[oO][0-7]+|0[bB][01]+|\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)\\b', flags: 'g' },
          { name: 'function', type: 'function', pattern: '\\b[A-Za-z_][A-Za-z0-9_]*(?=\\s*\\()', flags: 'g' },
          { name: 'operator', type: 'operator', pattern: '=>|==|!=|>=|<=|&&|\\|\\||\\+=|-=|\\*=|/=|%=|&=|\\|=|\\^=|\\+\\+|--|->|[-+*/%=<>!&|^~?:]', flags: 'g' },
          { name: 'punctuation', type: 'punctuation', pattern: '[{}\\[\\]();,.]', flags: 'g' },
        ],
      },
      {
        id: 'javascript', label: 'JavaScript', extensions: ['js', 'jsx', 'mjs', 'cjs'], caseInsensitive: false, lineComment: '//', blockComment: ['/*', '*/'],
        keywords: ['const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue', 'class', 'extends', 'new', 'this', 'super', 'import', 'export', 'from', 'default', 'async', 'await', 'try', 'catch', 'finally', 'throw', 'typeof', 'instanceof', 'in', 'of', 'yield', 'delete', 'void', 'static', 'get', 'set', 'true', 'false', 'null', 'undefined'],
        types: [], builtins: ['console', 'Math', 'JSON', 'Object', 'Array', 'String', 'Number', 'Boolean', 'Promise', 'Map', 'Set'],
        rules: [
          { name: 'template', type: 'string', pattern: '`(?:\\\\.|[^`\\\\])*`', flags: 'g' },
          { name: 'string', type: 'string', pattern: '"(?:\\\\.|[^"\\\\\\n])*"?', flags: 'g' },
          { name: 'string', type: 'string', pattern: "'(?:\\\\.|[^'\\\\\\n])*'?", flags: 'g' },
          { name: 'number', type: 'number', pattern: '\\b(?:0[xX][0-9a-fA-F]+|\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)\\b', flags: 'g' },
          { name: 'function', type: 'function', pattern: '\\b[A-Za-z_$][\\w$]*(?=\\s*\\()', flags: 'g' },
          { name: 'operator', type: 'operator', pattern: '=>|===|!==|==|!=|>=|<=|&&|\\|\\||\\?\\?|\\+\\+|--|[-+*/%=<>!&|^~?:]', flags: 'g' },
          { name: 'punctuation', type: 'punctuation', pattern: '[{}\\[\\]();,.]', flags: 'g' },
        ],
      },
      {
        id: 'python', label: 'Python', extensions: ['py', 'pyw'], caseInsensitive: false, lineComment: '#', blockComment: undefined,
        keywords: ['def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while', 'in', 'not', 'and', 'or', 'is', 'pass', 'break', 'continue', 'import', 'from', 'as', 'with', 'try', 'except', 'finally', 'raise', 'yield', 'lambda', 'global', 'nonlocal', 'assert', 'del', 'True', 'False', 'None', 'async', 'await'],
        types: ['int', 'float', 'str', 'bool', 'list', 'dict', 'set', 'tuple', 'bytes', 'object'],
        builtins: ['print', 'len', 'range', 'open', 'self', 'super', 'enumerate', 'zip', 'map', 'filter'],
        rules: [
          { name: 'string', type: 'string', pattern: '[rubfRUBF]{0,2}(?:"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:\\\\.|[^"\\\\\\n])*"?|\'(?:\\\\.|[^\'\\\\\\n])*\'?)', flags: 'g' },
          { name: 'number', type: 'number', pattern: '\\b(?:0[xX][0-9a-fA-F]+|\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)\\b', flags: 'g' },
          { name: 'decorator', type: 'link', pattern: '@[A-Za-z_][\\w.]*', flags: 'g' },
          { name: 'function', type: 'function', pattern: '\\b[A-Za-z_][A-Za-z0-9_]*(?=\\s*\\()', flags: 'g' },
          { name: 'operator', type: 'operator', pattern: '==|!=|>=|<=|\\*\\*|//|->|:=|\\+=|-=|\\*=|/=|,|[-+*/%=<>!&|^~]', flags: 'g' },
          { name: 'punctuation', type: 'punctuation', pattern: '[{}\\[\\]();,.:]', flags: 'g' },
        ],
      },
      {
        id: 'json', label: 'JSON', extensions: ['json', 'jsonc'], caseInsensitive: false, lineComment: '//', blockComment: ['/*', '*/'],
        keywords: ['true', 'false', 'null'], types: [], builtins: [],
        rules: [
          { name: 'key', type: 'property', pattern: '"(?:\\\\.|[^"\\\\])*"(?=\\s*:)', flags: 'g' },
          { name: 'string', type: 'string', pattern: '"(?:\\\\.|[^"\\\\\\n])*"?', flags: 'g' },
          { name: 'number', type: 'number', pattern: '-?\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b', flags: 'g' },
          { name: 'punctuation', type: 'punctuation', pattern: '[{}\\[\\],:]', flags: 'g' },
        ],
      },
      {
        id: 'shell', label: 'Shell', extensions: ['sh', 'bash', 'zsh'], caseInsensitive: false, lineComment: '#', blockComment: undefined,
        keywords: ['if', 'then', 'else', 'elif', 'fi', 'for', 'in', 'do', 'done', 'while', 'case', 'esac', 'function', 'return', 'export', 'local', 'source', 'echo', 'cd', 'set'],
        types: [], builtins: ['grep', 'sed', 'awk', 'cat', 'ls', 'cp', 'mv', 'rm', 'mkdir', 'printf'],
        rules: [
          { name: 'variable', type: 'constant', pattern: '\\$\\{?[A-Za-z_][\\w]*\\}?', flags: 'g' },
          { name: 'string', type: 'string', pattern: '"(?:\\\\.|[^"\\\\\\n])*"?|\'(?:[^\']*)\'?', flags: 'g' },
          { name: 'number', type: 'number', pattern: '\\b\\d+\\b', flags: 'g' },
          { name: 'operator', type: 'operator', pattern: '&&|\\|\\||>>|<<|[-+*/%=<>!|&]', flags: 'g' },
          { name: 'punctuation', type: 'punctuation', pattern: '[{};\\[\\]()]', flags: 'g' },
        ],
      },
    ]
    function freshPresets() {
      // Normalize every preset so each has a full theme/rules shape; the editor
      // reads draft.theme[...] directly and would crash on a bare preset.
      return PRESETS.map(p => normalizeLanguage(p)).filter(Boolean)
    }

    /* ================================================================== *
     * State store: config seed + localStorage, observed by React + renderer.
     * ================================================================== */
    const ID = '@restregular/dsh-syntax-highlight'
    const NS = 'dshSyntaxHighlight'
    const STORAGE_KEY = 'dsh-syntax-highlight/languages/v1'
    const listeners = new Set()
    let languages = freshPresets()
    // Bound translator, assigned in apply(); reads the active locale at call
    // time so a host language switch changes the UI without re-registration.
    let translate = (key, vars) => {
      let s = String(key)
      if (vars) for (const k of Object.keys(vars)) s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]))
      return s
    }

    function readStorage() {
      try {
        const raw = (typeof localStorage !== 'undefined') ? localStorage.getItem(STORAGE_KEY) : null
        if (raw) {
          const parsed = JSON.parse(raw)
          const list = normalizeLanguages(parsed)
          if (list.length > 0) return list
        }
      } catch (_e) {}
      return null
    }
    function persist() {
      try {
        if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify({ languages }))
      } catch (_e) {}
      for (const fn of listeners) { try { fn() } catch (_e) {} }
      rebuildPreviews()
    }
    function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) }
    function getLanguages() { return languages }

    /* ================================================================== *
     * Styles (package-owned <style>, disposed on unload)
     * ================================================================== */
    const CSS = `
.dsh-sh-root{display:flex;flex-direction:column;flex:1 1 auto;width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;font:var(--dsw-font-markdown-code-block);color:var(--dsw-alias-label-primary);background:transparent}
.dsh-sh-header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex:0 0 auto;padding:10px 18px 8px 22px;color:var(--dsw-alias-label-secondary);font:11px/18px var(--dsw-font-family)}
.dsh-sh-lang{font-family:var(--ds-font-family-code);font-size:11px;line-height:18px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-sh-actions{display:flex;align-items:center;gap:4px;flex:none}
.dsh-sh-iconbtn{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:0;border-radius:var(--dsw-radius-sm);color:var(--dsw-alias-label-secondary);background:transparent;cursor:pointer}
@media (hover:hover){.dsh-sh-iconbtn:hover{background:var(--dsw-alias-interactive-bg-hover)}}
.dsh-sh-iconbtn:focus-visible{outline:1px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
.dsh-sh-scroll{position:relative;flex:1 1 auto;min-height:0;min-width:0;overflow:auto}
.dsh-sh-code{padding:16px;margin:0;font:inherit;white-space:pre;word-break:normal;overflow-wrap:normal}
.dsh-sh-root[data-wrap="true"] .dsh-sh-code{white-space:pre-wrap;overflow-wrap:anywhere}
.dsh-sh-line{position:relative;display:block;min-height:1lh;padding-inline-start:calc(var(--dsh-sh-num-width) + 12px);white-space:var(--dsh-sh-ws,pre)}
.dsh-sh-root[data-wrap="true"] .dsh-sh-line{--dsh-sh-ws:pre-wrap}
.dsh-sh-line::before{content:attr(data-line);position:absolute;inset-inline-start:0;width:var(--dsh-sh-num-width);color:var(--dsw-alias-label-tertiary);text-align:end;user-select:none}
/* management page */
.dsh-sh-page{display:flex;flex-direction:column;height:100%;min-height:0;gap:12px;padding:16px;overflow-y:auto;font:13px/1.5 var(--dsw-font-family);color:var(--dsw-alias-label-primary)}
.dsh-sh-page h2{margin:0;font-size:15px;font-weight:600}
.dsh-sh-page h3{margin:0 0 6px;font-size:13px;font-weight:600}
.dsh-sh-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dsh-sh-grow{flex:1 1 auto;min-width:0}
.dsh-sh-muted{color:var(--dsw-alias-label-tertiary);font-size:11px}
.dsh-sh-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:28px;padding:0 10px;border:1px solid var(--dsw-alias-divider,var(--dsw-alias-interactive-bg-hover));border-radius:var(--dsw-radius-sm);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg);cursor:pointer;font:inherit}
@media (hover:hover){.dsh-sh-btn:hover{background:var(--dsw-alias-interactive-bg-hover)}}
.dsh-sh-btn:focus-visible{outline:1px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
.dsh-sh-btn.primary{background:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-text-on-accent,var(--dsw-alias-label-primary));border-color:transparent}
.dsh-sh-btn.danger{color:var(--dsw-alias-state-error,var(--dsw-alias-label-primary))}
.dsh-sh-input,.dsh-sh-select,.dsh-sh-textarea{box-sizing:border-box;width:100%;padding:5px 8px;border:1px solid var(--dsw-alias-divider,var(--dsw-alias-interactive-bg-hover));border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-interactive-bg);color:var(--dsw-alias-label-primary);font:inherit}
.dsh-sh-textarea{resize:vertical;min-height:56px;font-family:var(--ds-font-family-code,var(--dsw-font-family));font-size:12px}
.dsh-sh-input:focus,.dsh-sh-select:focus,.dsh-sh-textarea:focus{outline:1px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:0}
.dsh-sh-card{border:1px solid var(--dsw-alias-divider,var(--dsw-alias-interactive-bg-hover));border-radius:var(--dsw-radius-md,var(--dsw-radius-sm));padding:10px 12px}
.dsh-sh-list{display:flex;flex-direction:column;gap:6px}
.dsh-sh-langrow{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--dsw-alias-divider,var(--dsw-alias-interactive-bg-hover));border-radius:var(--dsw-radius-sm);cursor:pointer}
@media (hover:hover){.dsh-sh-langrow:hover{background:var(--dsw-alias-interactive-bg-hover)}}
.dsh-sh-langrow.active{border-color:var(--dsw-alias-state-business-primary)}
.dsh-sh-field{display:flex;flex-direction:column;gap:4px;min-width:0}
.dsh-sh-field label{font-size:11px;color:var(--dsw-alias-label-secondary)}
.dsh-sh-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.dsh-sh-tabs{display:flex;gap:2px;flex:0 0 auto;border-bottom:1px solid var(--dsw-alias-divider,var(--dsw-alias-interactive-bg-hover))}
.dsh-sh-tab{padding:7px 12px;border:0;border-bottom:2px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;cursor:pointer}
@media (hover:hover){.dsh-sh-tab:hover{color:var(--dsw-alias-label-primary)}}
.dsh-sh-tab.active{color:var(--dsw-alias-label-primary);border-bottom-color:var(--dsw-alias-state-business-primary)}
.dsh-sh-tab:focus-visible{outline:1px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:-2px}
.dsh-sh-body{display:grid;grid-template-columns:var(--dsh-sh-list-width,260px) 4px minmax(0,1fr);gap:0;flex:1 1 auto;min-height:0}
.dsh-sh-langlist{align-self:start;min-width:200px}
.dsh-sh-resizer{cursor:col-resize;background:var(--dsw-alias-divider,var(--dsw-alias-interactive-bg-hover));border-radius:2px;margin:0 6px;touch-action:none}
@media (hover:hover){.dsh-sh-resizer:hover{background:var(--dsw-alias-state-business-primary)}}
.dsh-sh-langactions{display:flex;gap:4px;flex-wrap:nowrap;margin-top:8px}
.dsh-sh-langactions .dsh-sh-btn{flex:1 1 0;min-width:0;padding:0 6px;white-space:nowrap}
.dsh-sh-tabpanel{min-width:0}
.dsh-sh-sample{box-sizing:border-box;width:100%;min-height:150px;resize:vertical;padding:10px 12px;margin-bottom:8px;border:1px solid var(--dsw-alias-divider,var(--dsw-alias-interactive-bg-hover));border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-interactive-bg);color:var(--dsw-alias-label-primary);font:var(--dsw-font-markdown-code-block);tab-size:2;white-space:pre;overflow:auto}
.dsh-sh-sample:focus{outline:1px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:0}
@media (max-width:720px){.dsh-sh-body{grid-template-columns:1fr}.dsh-sh-resizer{display:none}}
.dsh-sh-rulegrid{display:grid;grid-template-columns:1fr 110px 2fr 70px 26px;gap:6px;align-items:center}
.dsh-sh-commentrule{border:1px solid var(--dsw-alias-divider,var(--dsw-alias-interactive-bg-hover));border-radius:var(--dsw-radius-sm);padding:8px;margin-bottom:6px;display:flex;flex-direction:column;gap:6px}
.dsh-sh-commentrule-head{display:grid;grid-template-columns:1fr 120px 26px;gap:6px;align-items:center}
.dsh-sh-commentrule-fields{display:grid;grid-template-columns:2fr 2fr 70px 120px;gap:6px;align-items:end}
.dsh-sh-check{display:flex;align-items:center;gap:5px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dsh-sh-swatches{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
.dsh-sh-swatch{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dsh-sh-swatch input[type=text]{flex:1 1 auto;min-width:0;padding:3px 6px;border:1px solid var(--dsw-alias-divider,var(--dsw-alias-interactive-bg-hover));border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-interactive-bg);color:var(--dsw-alias-label-primary);font:inherit}
.dsh-sh-preview{border:1px solid var(--dsw-alias-divider,var(--dsw-alias-interactive-bg-hover));border-radius:var(--dsw-radius-sm);padding:10px 12px;background:var(--dsw-alias-interactive-bg);font:var(--dsw-font-markdown-code-block);white-space:pre;overflow:auto;max-height:180px}
.dsh-sh-msg{font-size:11px;color:var(--dsw-alias-state-success,var(--dsw-alias-label-secondary))}
.dsh-sh-err{font-size:11px;color:var(--dsw-alias-state-error,var(--dsw-alias-label-secondary))}
`
    let styleEl
    function installStyles() {
      if (typeof document === 'undefined') return () => {}
      styleEl = document.createElement('style')
      styleEl.setAttribute('data-dsh-syntax-highlight', '')
      styleEl.textContent = CSS
      document.head.appendChild(styleEl)
      return () => { if (styleEl) styleEl.remove() }
    }

    const COPY_ICON = h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
      h('rect', { x: 5.5, y: 5.5, width: 8, height: 8, rx: 1.5, stroke: 'currentColor', strokeWidth: 1.2 }),
      h('path', { d: 'M3.5 10.5V3.9c0-.5.4-.9.9-.9h6.1', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round' }))
    const CHECK_ICON = h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
      h('path', { d: 'M3 8.5 6.4 12 13 4.8', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }))

    /* ================================================================== *
     * Code preview body: pick the language by file extension at render time.
     * ================================================================== */
    function languageForPath(path, list) {
      const name = String(path || '').toLowerCase()
      const dot = name.lastIndexOf('.')
      if (dot < 0) return undefined
      const ext = name.slice(dot + 1)
      let best, bestLen = 0
      for (const lang of list) {
        for (const candidate of lang.extensions) {
          const c = candidate.toLowerCase()
          if ((ext === c || name.endsWith('.' + c)) && c.length > bestLen) { best = lang; bestLen = c.length }
        }
      }
      return best
    }

    function useLanguages() {
      const [, force] = useState(0)
      useEffect(() => subscribe(() => force(n => n + 1)), [])
      return getLanguages()
    }

    /** Re-render when the host locale changes; `translate` reads the active language. */
    function useLocaleTick() {
      const [, force] = useState(0)
      useEffect(() => {
        if (!ctxRef || !ctxRef.locale || typeof ctxRef.locale.subscribe !== 'function') return undefined
        return ctxRef.locale.subscribe(() => force(n => n + 1))
      }, [])
      return undefined
    }

    function CodeBody(props) {
      const { content, wrap, scrollportRef, resourceAddress, t } = props
      const langs = useLanguages()
      const text = content && content.kind === 'text' ? content.text : ''
      const lang = useMemo(() => languageForPath(resourceAddress, langs), [resourceAddress, langs])
      const lines = useMemo(() => lang ? tokenize(text, lang) : [], [text, lang])
      const [copied, setCopied] = useState(false)
      const onCopy = useCallback(() => {
        try {
          const nav = typeof navigator !== 'undefined' ? navigator.clipboard : undefined
          if (nav && nav.writeText) nav.writeText(text).then(() => {
            setCopied(true); setTimeout(() => setCopied(false), 1000)
          }, () => {})
        } catch (_e) {}
      }, [text])
      if (!lang) return null
      const numWidth = Math.max(2, String(lines.length).length) + 'ch'
      return h('div', { className: 'dsh-sh-root', 'data-wrap': wrap ? 'true' : 'false', 'data-dsh-sh-language': lang.id },
        h('div', { className: 'dsh-sh-header' },
          h('span', { className: 'dsh-sh-lang' }, lang.label),
          h('div', { className: 'dsh-sh-actions' },
            h('button', {
              type: 'button', className: 'dsh-sh-iconbtn',
              'aria-label': copied ? (t && t('copied') ? t('copied') : 'Copied') : (t && t('copy') ? t('copy') : 'Copy'),
              title: copied ? (t && t('copied') ? t('copied') : 'Copied') : (t && t('copy') ? t('copy') : 'Copy'),
              onClick: onCopy,
            }, copied ? CHECK_ICON : COPY_ICON)
          )
        ),
        h('div', { className: 'dsh-sh-scroll', ref: scrollportRef, 'data-code-block-content': '' },
          h('pre', { className: 'dsh-sh-code', style: { '--dsh-sh-num-width': numWidth } },
            lines.map((line, i) => h('div', { key: i, className: 'dsh-sh-line line', 'data-line': String(i + 1) },
              line.map((run, j) => h('span', { key: j, style: { color: run.color } }, run.text)))))
        )
      )
    }

    /* ================================================================== *
     * Management page: create / edit languages, rules, and theme colors.
     * ================================================================== */
    /** Left-sidebar panel icon: line-art version of the plugin's own icon
     *  (angle brackets with a highlighted token bar), drawn from 36x36 to 24x24. */
    function PanelIcon(props) {
      const size = (props && props.size) || 18
      const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
        h('path', Object.assign({}, line, { d: 'M8.4 7 4 12l4.4 5' })),
        h('path', Object.assign({}, line, { d: 'M15.6 7 20 12l-4.4 5' })),
        // A single stroked line (not a stroked rect) so its weight matches the brackets.
        h('path', Object.assign({}, line, {
          d: 'M11.13 6.6V18.6',
          transform: 'rotate(18 11.13 12.6)',
        }))
      )
    }

    // Per-language sample code for the preview tab. Falls back to a generic
    // sample using the language's own first keyword/type when unknown.
    const SAMPLES = {
      rio: '// Rio sample\nfun main() {\n  var x = 42\n  if x > 0 {\n    sout("hello, rio")\n  }\n}',
      javascript: '// JavaScript sample\nconst answer = 42\nfunction greet(name) {\n  if (name) console.log("hello, " + name)\n  return answer\n}',
      python: '# Python sample\nclass Greeter:\n    def greet(self, name):\n        if name:\n            print("hello, " + name)\n        return True',
      json: '{\n  "name": "sample",\n  "count": 42,\n  "enabled": true,\n  "tags": ["a", "b"]\n}',
      shell: '#!/bin/sh\n# Shell sample\nif [ -n "$1" ]; then\n  echo "hello, $1"\nfi\nfor f in *.txt; do echo "$f"; done',
    }
    function sampleFor(lang) {
      if (!lang) return ''
      if (SAMPLES[lang.id]) return SAMPLES[lang.id]
      const kw = (lang.keywords || []).slice(0, 3).join(' ')
      const ty = (lang.types || []).slice(0, 2).join(' ')
      const lc = lang.lineComment || '//'
      const lines = [lc + ' ' + (lang.label || lang.id) + ' sample']
      if (kw) lines.push(kw.split(' ')[0] + ' example = 42')
      if (ty) lines.push(ty.split(' ')[0] + ' value')
      lines.push('example(42)')
      return lines.join('\n')
    }

    function blankLanguage(id) {
      return normalizeLanguage({
        id: id || '', label: '', extensions: [], caseInsensitive: false, lineComment: '//',
        keywords: [], types: [], builtins: [], commentRules: [], rules: [], theme: {},
      })
    }

    /** Raw text shown in array-backed inputs. Kept verbatim so mid-typing
     *  states (trailing spaces, separators, half-typed delimiters) are not
     *  eaten by re-normalizing the draft on every keystroke. */
    function rawText(lang) {
      return {
        extensions: (lang.extensions || []).join(', '),
        keywords: (lang.keywords || []).join(' '),
        types: (lang.types || []).join(' '),
        builtins: (lang.builtins || []).join(' '),
        blockComment: (lang.blockComment || []).join(' '),
      }
    }

    function SettingsPage(props) {
      useLocaleTick()
      const t = translate
      const langs = useLanguages()
      const [selectedId, setSelectedId] = useState(() => langs[0] ? langs[0].id : '')
      const [draft, setDraft] = useState(() => JSON.parse(JSON.stringify(langs[0] || blankLanguage())))
      const [rawMap, setRawMap] = useState(() => rawText(langs[0] || blankLanguage()))
      const [tab, setTab] = useState('language')
      const [msg, setMsg] = useState('')
      const [err, setErr] = useState('')
      const fileRef = useRef(null)
      const [listWidth, setListWidth] = useState(260)
      const dragRef = useRef(null)

      const selected = langs.find(l => l.id === selectedId)
      const dirty = selected ? JSON.stringify(draft) !== JSON.stringify(selected) : true

      // Replace the whole draft and resync the raw input texts from it.
      function loadLang(lang) {
        const d = JSON.parse(JSON.stringify(lang))
        setDraft(d)
        setRawMap(rawText(d))
      }

      useEffect(() => {
        if (selected && selectedId === draft.id) return
        const next = langs[0]
        if (next) { setSelectedId(next.id); loadLang(next) }
      }, [langs])

      const select = (lang) => {
        setSelectedId(lang.id)
        loadLang(lang)
        setSample(sampleFor(lang))
        setMsg(''); setErr('')
      }
      const newLanguage = () => {
        let n = 1, id = 'language' + n
        while (langs.some(l => l.id === id)) { n++; id = 'language' + n }
        const fresh = blankLanguage(id)
        fresh.label = t('newLang')
        setSelectedId(id); loadLang(fresh); setSample(sampleFor(fresh)); setTab('language'); setMsg(''); setErr('')
      }
      const duplicate = () => {
        let n = 1, id = draft.id + '-copy' + n
        while (langs.some(l => l.id === id)) { n++; id = draft.id + '-copy' + n }
        const copy = JSON.parse(JSON.stringify(draft)); copy.id = id; copy.label = copy.label + t('copySuffix')
        setSelectedId(id); loadLang(copy); setMsg(''); setErr('')
      }
      const save = () => {
        const normalized = normalizeLanguage(draft)
        if (!normalized) { setErr(t('errNeedId')); return }
        if (normalized.extensions.length === 0) { setErr(t('errNeedExt')); return }
        const next = langs.filter(l => l.id !== normalized.id).concat([normalized])
        languages = next
        setSelectedId(normalized.id); loadLang(normalized)
        persist(); setMsg(t('msgSaved')); setErr('')
      }
      const remove = () => {
        if (!selected) return
        const next = langs.filter(l => l.id !== selected.id)
        languages = next
        persist()
        if (next[0]) { setSelectedId(next[0].id); loadLang(next[0]); setSample(sampleFor(next[0])) }
        else { setSelectedId(''); loadLang(blankLanguage()); setSample('') }
        setMsg(t('msgRemoved')); setErr('')
      }
      const setField = (key, value) => setDraft(d => ({ ...d, [key]: value }))
      // Keep the raw text verbatim; mirror a normalized copy into the draft.
      const setRaw = (key, text) => {
        setRawMap(m => ({ ...m, [key]: text }))
        if (key === 'extensions') {
          setDraft(d => ({ ...d, extensions: text.split(/[\s,]+/).filter(Boolean).map(x => x.replace(/^\./, '').toLowerCase()) }))
        } else if (key === 'blockComment') {
          const parts = text.split(/\s+/).filter(Boolean)
          setDraft(d => ({ ...d, blockComment: parts.length >= 2 ? [parts[0], parts[1]] : undefined }))
        } else {
          setDraft(d => ({ ...d, [key]: text.split(/[\s,]+/).filter(Boolean) }))
        }
      }
      const setTheme = (type, value) => setDraft(d => ({ ...d, theme: { ...(d.theme || {}), [type]: value } }))
      const applyPresetTheme = (name) => {
        const base = BUILTIN_THEMES[name]
        if (base) setDraft(d => ({ ...d, theme: { ...base } }))
      }
      const [sample, setSample] = useState(() => sampleFor(langs.find(l => l.id === selectedId) || langs[0]))
      const onDragStart = (e) => {
        try {
          dragRef.current = { x: e.clientX, w: listWidth }
          if (e.currentTarget && e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId)
          e.preventDefault()
        } catch (_e) {}
      }
      const onDragMove = (e) => {
        if (!dragRef.current) return
        const next = Math.max(200, Math.min(560, dragRef.current.w + (e.clientX - dragRef.current.x)))
        setListWidth(next)
      }
      const onDragEnd = () => { dragRef.current = null }
      const previewLines = useMemo(() => {
        const normalized = normalizeLanguage(draft)
        return normalized ? tokenize(sample, normalized) : []
      }, [draft, sample])

      const exportJson = () => {
        const blob = new Blob([JSON.stringify({ languages }, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url; a.download = 'dsh-syntax-highlight.json'; a.click()
        URL.revokeObjectURL(url)
      }
      const importJson = (file) => {
        if (!file) return
        const reader = new FileReader()
        reader.onload = () => {
          try {
            const list = normalizeLanguages(JSON.parse(String(reader.result)))
            if (list.length === 0) { setErr(t('errNoLanguages')); return }
            languages = list
            persist()
            setSelectedId(list[0].id); setDraft(JSON.parse(JSON.stringify(list[0]))); setSample(sampleFor(list[0]))
            setMsg(t('msgImported', { n: list.length })); setErr('')
          } catch (e) { setErr(t('errImport') + ': ' + (e instanceof Error ? e.message : String(e))) }
        }
        reader.readAsText(file)
      }
      const resetBuiltins = () => {
        languages = freshPresets()
        persist()
        setSelectedId(languages[0].id); setDraft(JSON.parse(JSON.stringify(languages[0]))); setSample(sampleFor(languages[0]))
        setMsg(t('msgReset')); setErr('')
      }

      const renderRule = (rule, i) => h('div', { className: 'dsh-sh-rulegrid', key: i },
        h('input', { className: 'dsh-sh-input', value: rule.name || '', placeholder: 'name',
          onChange: e => setDraft(d => ({ ...d, rules: d.rules.map((r, j) => j === i ? { ...r, name: e.target.value } : r) })) }),
        h('select', { className: 'dsh-sh-select', value: rule.type || 'keyword',
          onChange: e => setDraft(d => ({ ...d, rules: d.rules.map((r, j) => j === i ? { ...r, type: e.target.value } : r) })) },
          TOKEN_TYPES.map(type => h('option', { key: type, value: type }, type))),
        h('input', { className: 'dsh-sh-input', value: rule.pattern || '', placeholder: 'regex source',
          onChange: e => setDraft(d => ({ ...d, rules: d.rules.map((r, j) => j === i ? { ...r, pattern: e.target.value } : r) })) }),
        h('input', { className: 'dsh-sh-input', value: rule.flags || 'g', placeholder: 'flags',
          onChange: e => setDraft(d => ({ ...d, rules: d.rules.map((r, j) => j === i ? { ...r, flags: e.target.value } : r) })) }),
        h('button', { type: 'button', className: 'dsh-sh-btn danger', title: t('removeRule'),
          onClick: () => setDraft(d => ({ ...d, rules: d.rules.filter((_r, j) => j !== i) })) }, '×')
      )

      const renderCommentRule = (rule, i) => h('div', { className: 'dsh-sh-commentrule', key: i },
        h('div', { className: 'dsh-sh-commentrule-head' },
          h('input', { className: 'dsh-sh-input', value: rule.name || '', placeholder: t('colName'),
            onChange: e => setDraft(d => ({ ...d, commentRules: d.commentRules.map((r, j) => j === i ? { ...r, name: e.target.value } : r) })) }),
          h('select', { className: 'dsh-sh-select', value: rule.type || 'comment',
            onChange: e => setDraft(d => ({ ...d, commentRules: d.commentRules.map((r, j) => j === i ? { ...r, type: e.target.value } : r) })) },
            TOKEN_TYPES.map(type => h('option', { key: type, value: type }, type))),
          h('button', { type: 'button', className: 'dsh-sh-btn danger', title: t('removeRule'),
            onClick: () => setDraft(d => ({ ...d, commentRules: d.commentRules.filter((_r, j) => j !== i) })) }, '×')),
        h('div', { className: 'dsh-sh-commentrule-fields' },
          h('div', { className: 'dsh-sh-field' },
            h('label', null, t('commentOpen')),
            h('input', { className: 'dsh-sh-input', value: rule.open || '', placeholder: '/\\*|^# ',
              onChange: e => setDraft(d => ({ ...d, commentRules: d.commentRules.map((r, j) => j === i ? { ...r, open: e.target.value } : r) })) })),
          h('div', { className: 'dsh-sh-field' },
            h('label', null, t('commentClose')),
            h('input', { className: 'dsh-sh-input', value: rule.close || '', placeholder: t('commentClosePh'),
              onChange: e => setDraft(d => ({ ...d, commentRules: d.commentRules.map((r, j) => j === i ? { ...r, close: e.target.value } : r) })) })),
          h('div', { className: 'dsh-sh-field' },
            h('label', null, t('colFlags')),
            h('input', { className: 'dsh-sh-input', value: rule.flags || '', placeholder: 'g',
              onChange: e => setDraft(d => ({ ...d, commentRules: d.commentRules.map((r, j) => j === i ? { ...r, flags: e.target.value } : r) })) })),
          h('label', { className: 'dsh-sh-check', style: { alignSelf: 'end' } },
            h('input', { type: 'checkbox', checked: rule.innerRules === true,
              onChange: e => setDraft(d => ({ ...d, commentRules: d.commentRules.map((r, j) => j === i ? { ...r, innerRules: e.target.checked } : r) })) }),
            t('innerRules')))
      )

      const TABS = [
        { id: 'language', label: t('tabLanguage') },
        { id: 'lexer', label: t('tabLexer') },
        { id: 'style', label: t('tabStyle') },
        { id: 'preview', label: t('tabPreview') },
      ]
      const tabContent = {
        language: h('div', { className: 'dsh-sh-card' },
          h('h3', null, t('details')),
          h('div', { className: 'dsh-sh-field' },
            h('label', null, t('id')),
            h('input', { className: 'dsh-sh-input', value: draft.id, placeholder: t('idPh'),
              onChange: e => setField('id', e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '')) })),
          h('div', { className: 'dsh-sh-field', style: { marginTop: 8 } },
            h('label', null, t('label')),
            h('input', { className: 'dsh-sh-input', value: draft.label, placeholder: t('labelPh'),
              onChange: e => setField('label', e.target.value) })),
          h('div', { className: 'dsh-sh-field', style: { marginTop: 8 } },
            h('label', null, t('extensions')),
            h('input', { className: 'dsh-sh-input', value: rawMap.extensions, placeholder: t('extensionsPh'),
              onChange: e => setRaw('extensions', e.target.value) })),
          h('div', { className: 'dsh-sh-grid', style: { marginTop: 8 } },
            h('div', { className: 'dsh-sh-field' },
              h('label', null, t('lineComment')),
              h('input', { className: 'dsh-sh-input', value: draft.lineComment || '', placeholder: '//',
                onChange: e => setField('lineComment', e.target.value) })),
            h('div', { className: 'dsh-sh-field' },
              h('label', null, t('blockComment')),
              h('input', { className: 'dsh-sh-input', value: rawMap.blockComment, placeholder: '/* */',
                onChange: e => setRaw('blockComment', e.target.value) }))
          ),
          h('label', { style: { display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, fontSize: 11 } },
            h('input', { type: 'checkbox', checked: draft.caseInsensitive,
              onChange: e => setField('caseInsensitive', e.target.checked) }), t('caseInsensitive'))
        ,
          h('div', { className: 'dsh-sh-card', style: { marginTop: 10 } },
            h('div', { className: 'dsh-sh-row' },
              h('h3', { className: 'dsh-sh-grow' }, t('commentRules')),
              h('button', { type: 'button', className: 'dsh-sh-btn',
                onClick: () => setDraft(d => ({ ...d, commentRules: (d.commentRules || []).concat([{ name: '', type: 'comment', open: '', close: '', flags: 'g', innerRules: false }]) })) }, t('addCommentRule'))),
            h('div', { className: 'dsh-sh-muted', style: { marginBottom: 6 } }, t('commentRuleHint')),
            (draft.commentRules || []).map(renderCommentRule)
          )
        ),
        lexer: h('div', { className: 'dsh-sh-grid' },
          h('div', { className: 'dsh-sh-card' },
            h('h3', null, t('kwTypesBuiltins')),
            h('div', { className: 'dsh-sh-field' },
              h('label', null, t('keywords')),
              h('textarea', { className: 'dsh-sh-textarea', value: rawMap.keywords,
                onChange: e => setRaw('keywords', e.target.value) })),
            h('div', { className: 'dsh-sh-field', style: { marginTop: 6 } },
              h('label', null, t('types')),
              h('textarea', { className: 'dsh-sh-textarea', value: rawMap.types,
                onChange: e => setRaw('types', e.target.value) })),
            h('div', { className: 'dsh-sh-field', style: { marginTop: 6 } },
              h('label', null, t('builtins')),
              h('textarea', { className: 'dsh-sh-textarea', value: rawMap.builtins,
                onChange: e => setRaw('builtins', e.target.value) }))
          ),
          h('div', { className: 'dsh-sh-card' },
            h('div', { className: 'dsh-sh-row' },
              h('h3', { className: 'dsh-sh-grow' }, t('tokenRules')),
              h('button', { type: 'button', className: 'dsh-sh-btn',
                onClick: () => setDraft(d => ({ ...d, rules: d.rules.concat([{ name: '', type: 'keyword', pattern: '', flags: 'g' }]) })) }, t('addRule'))),
            h('div', { className: 'dsh-sh-muted', style: { marginBottom: 6 } }, t('ruleHint')),
            h('div', { className: 'dsh-sh-rulegrid', style: { marginBottom: 4 } },
              h('span', { className: 'dsh-sh-muted' }, t('colName')), h('span', { className: 'dsh-sh-muted' }, t('colType')),
              h('span', { className: 'dsh-sh-muted' }, t('colPattern')), h('span', { className: 'dsh-sh-muted' }, t('colFlags')), h('span')),
            draft.rules.map(renderRule)
          )
        ),
        style: h('div', { className: 'dsh-sh-card' },
          h('div', { className: 'dsh-sh-row' },
            h('h3', { className: 'dsh-sh-grow' }, t('highlightStyle')),
            h('button', { type: 'button', className: 'dsh-sh-btn', onClick: () => applyPresetTheme('shiki') }, 'Shiki'),
            h('button', { type: 'button', className: 'dsh-sh-btn', onClick: () => applyPresetTheme('github') }, 'GitHub'),
            h('button', { type: 'button', className: 'dsh-sh-btn', onClick: () => applyPresetTheme('monokai') }, 'Monokai'),
            h('button', { type: 'button', className: 'dsh-sh-btn', onClick: () => applyPresetTheme('dracula') }, 'Dracula')
          ),
          h('div', { className: 'dsh-sh-swatches' }, TOKEN_TYPES.map(type => h('div', { className: 'dsh-sh-swatch', key: type },
            h('span', { style: { width: 78, flex: 'none' } }, type),
            h('input', { type: 'text', value: (draft.theme && draft.theme[type]) || '', placeholder: 'var(--shiki-token-keyword)',
              onChange: e => setTheme(type, e.target.value) })
          )))
        ),
        preview: h('div', { className: 'dsh-sh-card' },
          h('div', { className: 'dsh-sh-row' },
            h('h3', { className: 'dsh-sh-grow' }, t('livePreview'))),
          h('textarea', { className: 'dsh-sh-sample', value: sample, spellCheck: false,
            placeholder: t('samplePh'), onChange: e => setSample(e.target.value) }),
          h('pre', { className: 'dsh-sh-preview' },
            previewLines.map((line, i) => h('div', { key: i },
              line.map((run, j) => h('span', { key: j, style: { color: run.color } }, run.text)))))
        ),
      }

      return h('div', { className: 'dsh-sh-page' },
        h('div', { className: 'dsh-sh-row' },
          h('h2', { className: 'dsh-sh-grow' }, t('title')),
          h('button', { type: 'button', className: 'dsh-sh-btn', onClick: exportJson }, t('export')),
          h('button', { type: 'button', className: 'dsh-sh-btn', onClick: () => fileRef.current && fileRef.current.click() }, t('import')),
          h('input', { ref: fileRef, type: 'file', accept: '.json', style: { display: 'none' },
            onChange: e => { importJson(e.target.files && e.target.files[0]); e.target.value = '' } }),
          h('button', { type: 'button', className: 'dsh-sh-btn', onClick: resetBuiltins }, t('reset')),
        ),
        h('p', { className: 'dsh-sh-muted' }, t('hint')),
        msg ? h('div', { className: 'dsh-sh-msg' }, msg) : null,
        err ? h('div', { className: 'dsh-sh-err' }, err) : null,

        h('div', { className: 'dsh-sh-tabs', role: 'tablist' },
          TABS.map(item => h('button', {
            key: item.id,
            type: 'button',
            role: 'tab',
            'aria-selected': tab === item.id ? 'true' : 'false',
            className: 'dsh-sh-tab' + (tab === item.id ? ' active' : ''),
            onClick: () => setTab(item.id),
          }, item.label))
        ),

        h('div', { className: 'dsh-sh-body', style: { '--dsh-sh-list-width': listWidth + 'px' } },
          h('div', { className: 'dsh-sh-card dsh-sh-langlist' },
            h('h3', null, t('languages')),
            h('div', { className: 'dsh-sh-list' }, langs.map(lang => h('div', {
              key: lang.id,
              className: 'dsh-sh-langrow' + (lang.id === selectedId ? ' active' : ''),
              onClick: () => select(lang),
            },
              h('span', { className: 'dsh-sh-grow' }, lang.label),
              h('span', { className: 'dsh-sh-muted' }, lang.extensions.map(e => '.' + e).join(' '))
            ))),
            h('div', { className: 'dsh-sh-langactions' },
              h('button', { type: 'button', className: 'dsh-sh-btn primary', onClick: newLanguage }, t('new')),
              h('button', { type: 'button', className: 'dsh-sh-btn', onClick: duplicate, disabled: !selected }, t('duplicate')),
              h('button', { type: 'button', className: 'dsh-sh-btn danger', onClick: remove, disabled: !selected }, t('delete')),
            ),
            h('button', { type: 'button', className: 'dsh-sh-btn primary', style: { width: '100%', marginTop: 8 },
              onClick: save, disabled: !dirty }, t('save') + (dirty ? ' •' : '')),
          ),
          h('div', { className: 'dsh-sh-resizer', role: 'separator', 'aria-orientation': 'vertical',
            onPointerDown: onDragStart, onPointerMove: onDragMove, onPointerUp: onDragEnd, onPointerCancel: onDragEnd }),
          h('div', { className: 'dsh-sh-tabpanel', role: 'tabpanel' }, tabContent[tab])
        )
      )
    }

    /* ================================================================== *
     * Preview registry: (re-)register one implementation per language.
     * ================================================================== */
    let ctxRef = null
    let disposePreview
    function rebuildPreviews() {
      if (!ctxRef || !ctxRef.documentPreviews) return
      if (disposePreview) { try { disposePreview() } catch (_e) {} disposePreview = undefined }
      // One implementation claims the union of every configured extension; the
      // body picks the language by file path at render time. This keeps the
      // body slot stable while languages can be added/removed freely.
      const extensions = []
      const seen = new Set()
      for (const lang of languages) {
        for (const ext of lang.extensions) {
          const e = String(ext).replace(/^\./, '').toLowerCase()
          if (e && !seen.has(e)) { seen.add(e); extensions.push(e) }
        }
      }
      if (extensions.length === 0) return
      try {
        disposePreview = ctxRef.documentPreviews.register({
          id: ID,
          extensions,
          priority: 'extension',
          title: () => {
            const langs = getLanguages()
            return langs.length === 1 ? langs[0].label : 'Syntax highlight'
          },
          loading: 'text-pages',
          wrap: true,
          sourceLines: true,
        })
      } catch (_e) { console.error('[syntax-highlight] preview registration failed', _e) }
    }

    /* ================================================================== *
     * Plugin definition
     * ================================================================== */
    return {
      inject: ['slots', 'locale', 'documentPreviews'],
      apply(ctx, config) {
        ctxRef = ctx
        const disposeStyle = installStyles()
        ctx.effect(() => disposeStyle, 'dsh-syntax-highlight: styles')

        ctx.effect(() => ctx.locale.register(NS, {
          zh: {
            title: '代码高亮', hint: '新建语言、编辑高亮规则与样式，改动即时生效。',
            copy: '复制', copied: '已复制', guide: '代码高亮', guideDesc: '自定义语言高亮与样式',
            export: '导出', import: '导入', reset: '重置',
            tabLanguage: '语言', tabLexer: '词法规则', tabStyle: '样式', tabPreview: '预览',
            languages: '语言列表', new: '新建', duplicate: '复制', delete: '删除', save: '保存语言',
            details: '语言详情', id: '标识', label: '名称', extensions: '扩展名（逗号或空格分隔）',
            lineComment: '行注释', blockComment: '块注释', caseInsensitive: '忽略大小写',
            commentRules: '正则注释规则', addCommentRule: '+ 添加注释规则',
            commentRuleHint: 'open/close 均为 JavaScript 正则源，优先级高于上面的固定注释符；close 留空表示行注释。勾选 innerRules 可在注释内继续应用 token 规则。',
            commentOpen: '开始正则', commentClose: '结束正则', commentClosePh: '留空=行注释', innerRules: '注释内规则',
            idPh: 'my-lang', labelPh: '我的语言', extensionsPh: 'foo, bar',
            kwTypesBuiltins: '关键字 / 类型 / 内建函数', keywords: '关键字', types: '类型', builtins: '内建函数',
            tokenRules: 'Token 规则', addRule: '+ 添加规则', ruleHint: '每个位置首个匹配生效，正则 flags 默认为 g。',
            colName: '名称', colType: '类型', colPattern: '正则', colFlags: '标志',
            highlightStyle: '高亮样式', livePreview: '实时预览', samplePh: '在此输入样例代码…',
            removeRule: '删除规则', newLang: '新语言', copySuffix: ' 副本',
            errNeedId: '无效语言：标识不能为空。', errNeedExt: '至少填写一个文件扩展名。',
            msgSaved: '已保存，高亮立即生效。', msgRemoved: '已删除语言。', msgReset: '已恢复内置语言。',
            errNoLanguages: '文件中没有有效语言。', errImport: '导入失败',
            msgImported: '已导入 {n} 个语言。',
          },
          en: {
            title: 'Syntax highlight', hint: 'Create languages, edit highlight rules and styles. Changes apply immediately.',
            copy: 'Copy', copied: 'Copied', guide: 'Syntax highlight', guideDesc: 'Customize language highlighting and styles',
            export: 'Export', import: 'Import', reset: 'Reset',
            tabLanguage: 'Language', tabLexer: 'Tokens & rules', tabStyle: 'Style', tabPreview: 'Preview',
            languages: 'Languages', new: 'New', duplicate: 'Duplicate', delete: 'Delete', save: 'Save language',
            details: 'Language details', id: 'Id', label: 'Label', extensions: 'Extensions (comma or space)',
            lineComment: 'Line comment', blockComment: 'Block comment', caseInsensitive: 'Case insensitive',
            commentRules: 'Regex comment rules', addCommentRule: '+ Add comment rule',
            commentRuleHint: 'open/close are JavaScript regex sources and override the fixed markers above; empty close means a line comment. Check innerRules to keep applying token rules inside the comment.',
            commentOpen: 'Open regex', commentClose: 'Close regex', commentClosePh: 'empty = line comment', innerRules: 'Inner rules',
            idPh: 'my-lang', labelPh: 'My language', extensionsPh: 'foo, bar',
            kwTypesBuiltins: 'Keywords / types / builtins', keywords: 'Keywords', types: 'Types', builtins: 'Builtins',
            tokenRules: 'Token rules', addRule: '+ Add rule', ruleHint: 'First match at each position wins. Regex flags default to g.',
            colName: 'name', colType: 'type', colPattern: 'pattern', colFlags: 'flags',
            highlightStyle: 'Highlight style', livePreview: 'Live preview', samplePh: 'Type sample code here…',
            removeRule: 'Remove rule', newLang: 'New language', copySuffix: ' copy',
            errNeedId: 'Invalid language: id is required.', errNeedExt: 'Add at least one file extension.',
            msgSaved: 'Saved. Highlighting updates immediately.', msgRemoved: 'Language removed.', msgReset: 'Restored built-in languages.',
            errNoLanguages: 'No valid languages found in file.', errImport: 'Import failed',
            msgImported: 'Imported {n} language(s).',
          },
        }), 'dsh-syntax-highlight: dictionaries')
        const t = ctx.locale.bind(NS)
        translate = t

        // Merge Host config (the authoritative source agents write to) with
        // localStorage (the user's own edits). Config wins on id collisions so
        // a language added/updated by an agent through `config.languages` always
        // takes effect after a page refresh; localStorage-only languages remain.
        const stored = readStorage()
        const configValue = (config && config.languages && typeof config.languages.get === 'function')
          ? config.languages.get() : []
        // normalizeLanguages accepts a {languages:[...]} config object; wrap a
        // bare array from the config node so either shape works.
        const configured = normalizeLanguages(
          Array.isArray(configValue) ? { languages: configValue } : configValue,
        )
        if (configured.length > 0) {
          const byId = new Map((stored || []).map(l => [l.id, l]))
          for (const lang of configured) byId.set(lang.id, lang) // config overrides same id
          languages = [...byId.values()]
        } else if (stored) {
          languages = stored
        }
        // Back-compat: old customRules appended to the Rio preset.
        if (config && config.customRules && typeof config.customRules.get === 'function') {
          const extra = config.customRules.get()
          if (Array.isArray(extra) && extra.length > 0) {
            const rio = languages.find(l => l.id === 'rio')
            if (rio) rio.rules = rio.rules.concat(extra.map(normalizeRule).filter(Boolean))
          }
        }
        rebuildPreviews()

        // Code body slot: one stable key matching the preview implementation id.
        ctx.effect(() => ctx.slots.inject('sidebar.right.tab.document', () => ctx.slots.register(
          { name: 'sidebar.right.tab.document', key: ID, locale: NS }, CodeBody,
        )), 'dsh-syntax-highlight: code body')

        // Management page on the LEFT sidebar: a panel row in `sidebar.panellist`
        // and the central `main` page, both keyed by the same id. The owner
        // wires the panel row's click to select the matching `main` key.
        ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register(
          { name: 'sidebar.panellist', id: ID, order: 65, label: () => t('guide'), locale: NS },
          PanelIcon,
        )), 'dsh-syntax-highlight: left sidebar panel row')
        ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register(
          { name: 'main', key: ID, locale: NS }, SettingsPage,
        )), 'dsh-syntax-highlight: main settings page')
      },
    }
  },
})

})();
