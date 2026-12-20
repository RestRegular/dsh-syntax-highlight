---
name: dsh-add-code-highlight
description: Use when the user asks to add or extend syntax highlighting for a programming language in DSH's file browser — e.g. "让 DSH 支持高亮 <语言>", "给 <语言> 加代码高亮", "配置自定义语言高亮", or "add syntax highlighting for <language>" via the dsh-syntax-highlight plugin. Guides the agent to write a language definition into the plugin's `languages` config so .<ext> files are highlighted.
---

# Add a language to DSH syntax highlighting

This skill makes the Agent add syntax highlighting for a language by editing the `@restregular/dsh-syntax-highlight` plugin's configuration. The plugin's Client reads `config.languages` at activation and registers a document preview for every configured file extension.

## When to use

- The user wants `.FOO` / `.foo` files highlighted in DSH's file browser.
- The user asks to add a new language (including a self-made / DSL language) to the highlighter.
- The user wants to tweak token colors or keyword lists for a language.

## How the plugin works (read this first)

- The Client registers ONE document preview at `extension` priority claiming the union of all configured `extensions`. At render time it picks the language by file extension (longest suffix match) and tokenizes with ordered regex rules.
- `config.languages` is the authoritative source for agents. The Client merges it with the user's localStorage edits: **on an id collision the config value wins**. So a language the agent adds/updates here takes effect after a page refresh.
- A language is a plain JSON object. All fields are optional except `id` and `extensions`; sensible fallbacks apply.

## Language definition schema

```yaml
- id: mylang                 # required, unique, kebab-case
  label: My Language         # shown in the preview header
  extensions: [my, myl]      # file suffixes WITHOUT a leading dot
  caseInsensitive: false     # keywords/rules case-insensitive
  lineComment: '//'          # line comment marker ('' falls back to '//')
  blockComment: ['/*', '*/'] # optional [open, close]
  commentRules:              # optional regex-driven comments; OVERRIDE lineComment/blockComment
    - name: block            # open/close are JavaScript regex sources
      type: comment          # token type used to color the comment
      open: '/\\*'           # opening delimiter regex (required)
      close: '\\*/'          # closing delimiter regex; empty = line comment
      flags: g               # regex flags; g added automatically
      innerRules: false      # keep applying token rules inside the comment
  keywords: [fun, var, if]   # word-boundary matched
  types: [int, str]          # word-boundary matched, type color
  builtins: [print, len]     # highlighted when followed by '('
  rules:                     # ordered regex token rules; FIRST match at each position wins
    - name: string
      type: string
      pattern: '"(?:\\.|[^"\\\n])*"'
      flags: g
  theme:                     # per-token CSS color (a value or var(--...))
    keyword: '#d73a49'
    string: '#032f62'
```

`type` is one of: `keyword`, `type`, `builtin`, `string`, `comment`, `number`, `function`, `operator`, `punctuation`, `constant`, `link`, `parameter`, `property`, `plain`. In `theme`, any omitted token falls back to the built-in `--shiki-token-*` palette (auto light/dark).

### Comments: fixed markers vs regex rules

`lineComment` / `blockComment` are simple fixed-string markers — fast, but they cannot express a regex delimiter, an anchored `^=begin`, or a multi-char `--[[ ... ]]`. When `commentRules` is non-empty it **replaces both fixed markers entirely**. Each entry has:

- `open` — opening delimiter as a JavaScript regex source (required).
- `close` — closing delimiter regex source; empty means the comment runs to end of line (a line comment).
- `flags` — regex flags; `g` is added automatically. Add `m` for `^`/`$` anchors that span lines.
- `type` — token type used to color the comment (defaults to `comment`).
- `innerRules` — when `true`, token rules keep applying inside the comment (e.g. highlight `@param` / `TODO` in a doc block); when `false` the whole comment is one color.

Example — Ruby `=begin/=end` plus Lua-style `--[[ ]]`:

```yaml
commentRules:
  - { name: block, type: comment, open: '^=begin', close: '^=end', flags: m, innerRules: true }
  - { name: luablock, type: comment, open: '--\\[\\[', close: '\\]\\]' }
```

Escape backslashes for YAML (single quotes are safest, as above). Order matters: the first `open` matching at a cursor wins.

## Procedure

1. **Locate the profile patch.** Find the DSH profile's `cordis.patch.yml` (the user profile, not the plugin bundle's own patch). The syntax-highlight row is the entry with `name: '@restregular/dsh-syntax-highlight'`. Confirm the exact YAML with `cordis_inspect` → Host `Config.listConfigs` (filter by that name) if available.

2. **Add the language under that row's `config.languages`.** Keep other rows and other config fields untouched — Edit the single `languages` array. Example complete row:

   ```yaml
   - insert:
       - id: dsh-syntax-highlight
         name: '@restregular/dsh-syntax-highlight'
         config:
           languages:
             - id: mylang
               label: My Language
               extensions: [my]
               lineComment: '//'
               keywords: [fn, let, if, else, return]
               types: [int, str, bool]
               rules:
                 - name: string
                   type: string
                   pattern: '"(?:\\.|[^"\\\n])*"'
                   flags: g
   ```

   If `languages` already has entries, append the new object; do not replace existing ones.

3. **Preserve existing values.** Never rewrite the whole profile file from scratch. Read the row, add/merge only the `languages` array, and write back. Respect `!!js` expressions and other plugins' rows.

4. **Tell the user to refresh the DSH page once.** The config is volatile and synced to the browser at activation; a page refresh (or reactivating the plugin row) makes the new language register. Existing open tabs of that file may need reopening.

5. **Verify statically (no browser).** Confirm the YAML parses and the language object has a non-empty `id` and `extensions`, and every `rules[].pattern` is a valid JavaScript regex. If the plugin repo is available, run its `node test/*.mjs` suite.

## Editing via the UI instead

The user can also open the **Syntax highlight** entry in the left sidebar and use its four tabs (Language / Tokens & rules / Style / Preview) to create and edit languages by hand. UI edits live in localStorage; a config value with the same `id` overrides them on next activation. Prefer the config route when the Agent is adding a language programmatically.

## Regex tips

- Patterns are JavaScript RegExp sources; `flags` default to `g`.
- Escape backslashes for YAML: use single quotes around a pattern, or double them in double quotes.
- First match at each cursor position wins, so put specific rules (strings, numbers) before generic ones (operators, punctuation).
- Keywords/types/builtins are matched with word boundaries automatically; custom `rules` are matched verbatim at the cursor.
