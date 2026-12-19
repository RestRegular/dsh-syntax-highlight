# Syntax highlight

Multi-language syntax highlighting for DSH's file browser / document preview. Highlight any language — including your own — and edit the rules and colors yourself.

## What it does

- Registers a document preview at `extension` priority for every configured file extension, so configured files are highlighted instead of shown as plain text. The preview picks the language by file extension at render time.
- Ships built-in presets for Rio (`.rio`), JavaScript, Python, JSON and Shell. `customRules` from the old version are still appended to Rio.
- Colors follow the active DSH theme by default (`--shiki-token-*` variables) and work in light and dark mode. You can override any token color with a CSS value or `var(--...)`.
- Shows line numbers and a copy button; copied text never includes line numbers.

## Sidebar page

Click the **Syntax highlight** entry (highlighter-pen icon) in the **left sidebar** to open the settings page in the main area. A language list sits on the left; four tabs organize the editor:

- **Language** — id, label, file extensions, comment markers, case sensitivity.
- **Tokens & rules** — keywords, types, builtins, ordered regex rules (first match wins).
- **Style** — the CSS color for each token type, or a Shiki / GitHub / Monokai / Dracula palette.
- **Preview** — type sample code and see the current rules and colors applied immediately.

Use **New / Duplicate / Delete / Save language** in the language list, and **Import / Export / Reset** in the header. UI edits save to the browser immediately and apply to open previews without a reload.

## Configuration and the bundled skill

The plugin row accepts volatile config fields: `languages` (array of language definitions) and `customRules` (legacy). **Config is authoritative**: on an id collision it overrides browser-local edits, so an Agent adding a language through config always takes effect after one page refresh.

A bundled skill `dsh-add-code-highlight` ships with the plugin. Ask an Agent to add highlighting for a language and it follows the skill to write the language object into `config.languages`. The skill documents the schema, where to put it, the refresh caveat, and regex tips. Project/user skills with the same name override it (rank 600).

## Limitations

- Highlighting is lexical (regex-based), not a full parser; it targets readable source, not compiler-grade tokenization.
- Settings are stored per browser profile (localStorage); use Export to move them to another machine.
