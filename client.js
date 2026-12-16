;(function () {
'use strict';

/**
 * Client half of @restregular/dsh-syntax-highlight.
 *
 * Registers a `.rio` document preview at the `extension` priority (which outranks
 * the built-in `builtin` Code renderer) and renders the accumulated text with a
 * self-contained, data-driven Rio tokenizer. Token colors use the DSH theme's
 * `--shiki-token-*` custom properties, so both light and dark themes are honored.
 */

window.__ModuleLoader__.load({
  id: '@restregular/dsh-syntax-highlight',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useMemo, useCallback } = React

    const ID = '@restregular/dsh-syntax-highlight/rio'
    const NS = 'dshSyntaxHighlight'

    /* ------------------------------------------------------------------ *
     * Rio tokenizer (inlined so the module is self-contained).
     * `type` selects a --shiki-token-* CSS variable; custom rules append.
     * ------------------------------------------------------------------ */
    const COLOR_BY_TYPE = {
      keyword: 'var(--shiki-token-keyword)',
      type: 'var(--shiki-token-constant)',
      constant: 'var(--shiki-token-constant)',
      string: 'var(--shiki-token-string)',
      'string-expression': 'var(--shiki-token-string-expression)',
      comment: 'var(--shiki-token-comment)',
      number: 'var(--shiki-token-constant)',
      function: 'var(--shiki-token-function)',
      parameter: 'var(--shiki-token-parameter)',
      punctuation: 'var(--shiki-token-punctuation)',
      link: 'var(--shiki-token-link)',
      operator: 'var(--shiki-token-punctuation)',
      plain: 'var(--shiki-foreground)',
    }

    const KEYWORDS = [
      'fun', 'ret', 'return', 'var', 'const', 'if', 'elif', 'else', 'while', 'until', 'for',
      'break', 'continue', 'try', 'catch', 'finally', 'throw', 'scope', 'spawn', 'lock',
      'class', 'struct', 'ctor', 'this', 'super', 'import', 'static', 'as', 'in', 'new',
    ]
    const TYPES = [
      'int', 'i32', 'float', 'bool', 'char', 'str', 'ptr', 'null',
      'list', 'dict', 'series', 'Body', 'Content', 'Ref', 'Mut', 'Take', 'R', 'Pool', 'Link',
      'Locked', 'Atomic', 'Chan',
    ]
    const BUILTINS = ['sout', 'serr', 'soutv', 'clone', 'breakpoint', 'size', 'main']

    function escapeRegExp(text) {
      return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    }
    function compileRule(type, source, flags, scope) {
      try {
        return { type, scope: scope || type, regex: new RegExp(source, flags.indexOf('g') >= 0 ? flags : flags + 'g') }
      } catch (_e) { return undefined }
    }
    function words(ws) { return ws.map(escapeRegExp).join('|') }

    function buildRules(customRules) {
      const rules = []
      rules.push(compileRule('comment', '//[^\\n]*', 'g', 'comment'))
      rules.push(compileRule('string', '"(?:\\\\.|[^"\\\\\\n])*"?', 'g', 'string'))
      rules.push(compileRule('string', "'(?:\\\\.|[^'\\\\\\n])*'?", 'g', 'string'))
      rules.push(compileRule('number', '\\b(?:0[xX][0-9a-fA-F]+|0[oO][0-7]+|0[bB][01]+|\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)\\b', 'g', 'constant'))
      rules.push(compileRule('keyword', '\\b(?:' + words(KEYWORDS) + ')\\b', 'g', 'keyword'))
      rules.push(compileRule('type', '\\b(?:' + words(TYPES) + ')\\b', 'g', 'constant'))
      rules.push(compileRule('function', '\\b(?:' + words(BUILTINS) + ')\\b(?=\\s*\\()', 'g', 'function'))
      rules.push(compileRule('function', '\\b[A-Za-z_][A-Za-z0-9_]*(?=\\s*\\()', 'g', 'function'))
      rules.push(compileRule('operator', '=>|==|!=|>=|<=|&&|\\|\\||\\+=|-=|\\*=|/=|%=|&=|\\|=|\\^=|\\+\\+|--|->|[-+*/%=<>!&|^~?:]', 'g', 'operator'))
      rules.push(compileRule('punctuation', '[{}\\[\\]();,.]', 'g', 'punctuation'))

      const custom = Array.isArray(customRules) ? customRules : []
      for (const rule of custom) {
        if (!rule || typeof rule.pattern !== 'string' || typeof rule.type !== 'string') continue
        const compiled = compileRule(rule.type, rule.pattern, typeof rule.flags === 'string' ? rule.flags : 'g', rule.scope)
        if (compiled) { compiled.name = rule.name; rules.push(compiled) }
      }
      return rules.filter(Boolean)
    }

    function matchesAt(rule, line, index) {
      rule.regex.lastIndex = index
      const m = rule.regex.exec(line)
      return m !== null && m.index === index && m[0].length > 0 ? m[0] : null
    }
    function tokenizeLine(line, rules, state) {
      const commentStyle = { color: COLOR_BY_TYPE.comment }
      const runs = []
      let cursor = 0
      while (cursor < line.length) {
        if (state.inBlock) {
          const end = line.indexOf('*/', cursor)
          if (end < 0) {
            runs.push({ text: line.slice(cursor), style: commentStyle })
            cursor = line.length
            break
          }
          runs.push({ text: line.slice(cursor, end + 2), style: commentStyle })
          state.inBlock = false
          cursor = end + 2
          continue
        }
        if (line.startsWith('/*', cursor)) {
          const end = line.indexOf('*/', cursor + 2)
          if (end < 0) {
            runs.push({ text: line.slice(cursor), style: commentStyle })
            state.inBlock = true
            cursor = line.length
            break
          }
          runs.push({ text: line.slice(cursor, end + 2), style: commentStyle })
          cursor = end + 2
          continue
        }
        let best = null, bestRule = null
        for (const rule of rules) {
          const text = matchesAt(rule, line, cursor)
          if (text !== null) { best = text; bestRule = rule; break }
        }
        if (best === null) {
          let end = cursor + 1
          while (end < line.length) {
            let hit = false
            if (line.startsWith('/*', end)) { hit = true }
            if (!hit) for (const rule of rules) { if (matchesAt(rule, line, end) !== null) { hit = true; break } }
            if (hit) break
            end += 1
          }
          runs.push({ text: line.slice(cursor, end), style: { color: COLOR_BY_TYPE.plain } })
          cursor = end
        } else {
          runs.push({ text: best, style: { color: COLOR_BY_TYPE[bestRule.type] || COLOR_BY_TYPE.plain } })
          cursor += best.length
        }
      }
      return runs.length > 0 ? runs : [{ text: '', style: { color: COLOR_BY_TYPE.plain } }]
    }
    function tokenize(code, rules) {
      const lines = code.split('\n').map(line => line.replace(/\r$/, ''))
      if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop()
      const state = { inBlock: false }
      return lines.map(line => tokenizeLine(line, rules, state))
    }

    /* ------------------------------------------------------------------ *
     * Styles: reuse the shiki token palette; keep geometry close to the
     * built-in code preview (gutter + monospace) without importing its CSS.
     * ------------------------------------------------------------------ */
    const CSS = `
.dsh-sh-rio {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  font: var(--dsw-font-markdown-code-block);
  color: var(--dsw-alias-label-primary);
  background: transparent;
}
.dsh-sh-rio-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex: 0 0 auto;
  padding: 10px 18px 8px 22px;
  color: var(--dsw-alias-label-secondary);
  font: 11px/18px var(--dsw-font-family);
}
.dsh-sh-rio-lang {
  color: var(--dsw-alias-label-tertiary);
  font-family: var(--ds-font-family-code);
  font-size: 11px;
  line-height: 18px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-sh-rio-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
}
.dsh-sh-rio-copy {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  color: var(--dsw-alias-label-secondary);
  background: transparent;
  cursor: pointer;
}
@media (hover: hover) {
  .dsh-sh-rio-copy:hover { background: var(--dsw-alias-interactive-bg-hover); }
}
.dsh-sh-rio-copy:focus-visible {
  outline: 1px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.dsh-sh-rio-scroll {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
  overflow: auto;
}
.dsh-sh-rio-code {
  padding: 16px;
  margin: 0;
  font: inherit;
  white-space: pre;
  word-break: normal;
  overflow-wrap: normal;
}
.dsh-sh-rio[data-wrap="true"] .dsh-sh-rio-code {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.dsh-sh-rio-line {
  position: relative;
  display: block;
  min-height: 1lh;
  padding-inline-start: calc(var(--dsh-sh-rio-num-width) + 12px);
  white-space: var(--dsh-sh-rio-ws, pre);
}
.dsh-sh-rio[data-wrap="true"] .dsh-sh-rio-line {
  --dsh-sh-rio-ws: pre-wrap;
}
.dsh-sh-rio-line::before {
  content: attr(data-line);
  position: absolute;
  inset-inline-start: 0;
  width: var(--dsh-sh-rio-num-width);
  color: var(--dsw-alias-label-tertiary);
  text-align: end;
  user-select: none;
}
`
    let disposeCss

    const COPY_ICON = h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
      h('rect', { x: 5.5, y: 5.5, width: 8, height: 8, rx: 1.5, stroke: 'currentColor', strokeWidth: 1.2 }),
      h('path', { d: 'M3.5 10.5V3.9c0-.5.4-.9.9-.9h6.1', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round' })
    )
    const CHECK_ICON = h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
      h('path', { d: 'M3 8.5 6.4 12 13 4.8', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' })
    )

    /** The Rio code body. Reads only owner props; no private DSH internals. */
    function RioBody(props) {
      const { content, wrap, scrollportRef, t } = props
      const text = content && content.kind === 'text' ? content.text : ''
      const rules = useMemo(() => buildRules(extraRules), [])
      const lines = useMemo(() => tokenize(text, rules), [text, rules])
      const [copied, setCopied] = useState(false)

      const onCopy = useCallback(() => {
        try {
          const nav = typeof navigator !== 'undefined' ? navigator.clipboard : undefined
          if (nav && nav.writeText) {
            nav.writeText(text).then(() => {
              setCopied(true)
              setTimeout(() => setCopied(false), 1000)
            }, () => {})
          }
        } catch (_e) { /* clipboard unavailable */ }
      }, [text])

      const numWidth = Math.max(2, String(lines.length).length) + 'ch'
      const codeChildren = lines.map((line, i) =>
        h('div', { key: i, className: 'dsh-sh-rio-line line', 'data-line': String(i + 1) },
          line.map((run, j) => h('span', { key: j, style: run.style }, run.text)))
      )

      return h('div', { className: 'dsh-sh-rio', 'data-wrap': wrap ? 'true' : 'false' },
        h('div', { className: 'dsh-sh-rio-header' },
          h('span', { className: 'dsh-sh-rio-lang' }, 'rio'),
          h('div', { className: 'dsh-sh-rio-actions' },
            h('button', {
              type: 'button',
              className: 'dsh-sh-rio-copy',
              'aria-label': copied ? (t && t('copied') ? t('copied') : 'Copied') : (t && t('copy') ? t('copy') : 'Copy'),
              title: copied ? (t && t('copied') ? t('copied') : 'Copied') : (t && t('copy') ? t('copy') : 'Copy'),
              onClick: onCopy,
            }, copied ? CHECK_ICON : COPY_ICON)
          )
        ),
        h('div', { className: 'dsh-sh-rio-scroll', ref: scrollportRef, 'data-code-block-content': '' },
          h('pre', { className: 'dsh-sh-rio-code', style: { '--dsh-sh-rio-num-width': numWidth } }, codeChildren)
        )
      )
    }

    let extraRules = []

    return {
      inject: ['slots', 'locale', 'documentPreviews'],
      apply(ctx, config) {
        // Volatile synced config reaches the browser once at activation.
        if (config && config.customRules && typeof config.customRules.get === 'function') {
          const value = config.customRules.get()
          extraRules = Array.isArray(value) ? value : []
        }
        const style = document.createElement('style')
        style.setAttribute('data-dsh-syntax-highlight', '')
        style.textContent = CSS
        document.head.appendChild(style)
        ctx.effect(() => () => style.remove(), 'dsh-syntax-highlight: styles')

        ctx.effect(() => ctx.locale.register(NS, {
          zh: { title: 'Rio 代码', copy: '复制', copied: '已复制' },
          en: { title: 'Rio code', copy: 'Copy', copied: 'Copied' },
        }), 'dsh-syntax-highlight: dictionaries')

        ctx.effect(() => ctx.documentPreviews.register({
          id: ID,
          extensions: ['rio'],
          priority: 'extension',
          title: () => {
            const t = ctx.locale.bind(NS)
            return t('title')
          },
          loading: 'text-pages',
          wrap: true,
          sourceLines: true,
        }), 'dsh-syntax-highlight: .rio preview')

        ctx.effect(() => ctx.slots.inject('sidebar.right.tab.document', () => ctx.slots.register(
          { name: 'sidebar.right.tab.document', key: ID, locale: NS }, RioBody,
        )), 'dsh-syntax-highlight: .rio body')
      },
    }
  },
})

})();
