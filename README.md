# @restregular/dsh-syntax-highlight

Multi-language syntax highlighting for DeepSeek Harness's file browser / document preview. Highlight any language — including your own — and edit the rules and styles yourself from a sidebar page.

Rio presets come from the [RCC compiler](https://github.com/rio-is-real/rcc) project.

## Features

- Registers a document preview at `extension` priority for every configured file extension, so configured files are highlighted instead of shown as plain text.
- Built-in presets: Rio (`.rio`), JavaScript, Python, JSON, Shell. Old `customRules` are still appended to Rio.
- Colors follow the active DSH theme automatically (light and dark) via `--shiki-token-*`, and are fully overridable.
- Matches the built-in code preview geometry: header with language label and copy button, line numbers, line navigation anchors.
- **Sidebar page** with four tabs — **Language / Tokens & rules / Style / Preview** — to create languages, edit regex rules and highlight styles, with a live preview. Changes apply immediately.
- **Regex-driven comments** — define comment delimiters (`open`/`close`) as JavaScript regex sources, including anchored or multi-character markers. Set `innerRules` to keep tokenizing inside a comment (e.g. `@param` in doc blocks). Regex rules override the simple fixed `lineComment`/`blockComment` markers.
- **Bundled skill** `dsh-add-code-highlight` teaches an Agent how to add a language through configuration.

## Usage

Click the **Syntax highlight** entry (highlighter-pen icon) in the **left sidebar** to open the settings page in the main area. A language list sits on the left; four tabs across the top:

- **Language** — id, label, file extensions, fixed comment markers, case sensitivity, and regex comment rules (`open` / `close` / flags / inner rules).
- **Tokens & rules** — keywords/types/builtins and ordered JavaScript regex rules (first match at each position wins).
- **Style** — per-token CSS colors, or a Shiki / GitHub / Monokai / Dracula palette.
- **Preview** — type sample code and see the current rules and colors.

Use **New / Duplicate / Delete / Save language** in the list, plus **Import / Export / Reset** in the header. Drag the divider between the language list and the editor to resize the list (minimum width fits all three action buttons on one row). The UI follows the host language (English / Chinese) and switches live. The **Preview** tab pre-fills language-specific sample code and gives you a styled, multi-line code editor. UI edits are saved to the browser profile and apply to open previews without a reload.

## Adding a language via an Agent

The plugin ships a skill named `dsh-add-code-highlight`. Ask an Agent to "add syntax highlighting for <language>" and it will follow the skill: write a language object into this plugin row's `config.languages` in the profile patch. **Config is authoritative** — on an id collision it overrides browser-local edits — so the language takes effect after one page refresh. See `skills/dsh-add-code-highlight/SKILL.md` for the schema and steps.

## Installation

In DSH's Plugins page, add the npm package:

```text
@restregular/dsh-syntax-highlight
```

## Limitations

- Highlighting is lexical (regex-based), not a full parser.
- Settings live per browser profile; use Export to carry them elsewhere.

## License

MIT © RestRegular
