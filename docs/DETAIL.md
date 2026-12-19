# Syntax highlight

Multi-language syntax highlighting for DSH's file browser / document preview. Highlight any language — including your own — and edit the rules and colors yourself.

## What it does

- Registers a document preview at `extension` priority for every configured file extension, so configured files are highlighted instead of shown as plain text. The preview picks the language by file extension at render time.
- Ships built-in presets for Rio (`.rio`), JavaScript, Python, JSON and Shell. `customRules` from the old version are still appended to Rio.
- Colors follow the active DSH theme by default (`--shiki-token-*` variables) and work in light and dark mode. You can override any token color with a CSS value or `var(--...)`.
- Shows line numbers and a copy button; copied text never includes line numbers.

## Sidebar page

Click the **Syntax highlight** entry (highlighter-pen icon) in the **left sidebar** to open the settings page in the main area. The page lets you:

- **New language** — create a language with an id, label, file extensions, comment markers and token lists.
- **Edit** — keywords, types, builtins, ordered regex rules (first match wins), and case sensitivity.
- **Highlight style** — set the CSS color for each token type, or apply a Shiki / GitHub / Monokai / Dracula palette.
- **Live preview** — type sample code and see the current rules and colors applied immediately.
- **Import / Export / Reset** — move your configuration between profiles as JSON, or restore the built-in presets.

Changes save to the browser immediately and apply to open previews without a reload.

## Configuration (advanced)

The plugin row also accepts volatile config fields: `languages` (array of language definitions) and `customRules` (legacy). The sidebar page is the recommended editor.

## Limitations

- Highlighting is lexical (regex-based), not a full parser; it targets readable source, not compiler-grade tokenization.
- Settings are stored per browser profile (localStorage); use Export to move them to another machine.
