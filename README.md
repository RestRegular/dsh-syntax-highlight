# @restregular/dsh-syntax-highlight

Multi-language syntax highlighting for DeepSeek Harness's file browser / document preview. Highlight any language — including your own — and edit the rules and styles yourself from a sidebar page.

Rio presets come from the [RCC compiler](https://github.com/rio-is-real/rcc) project.

## Features

- Registers a document preview at `extension` priority for every configured file extension, so configured files are highlighted instead of shown as plain text.
- Built-in presets: Rio (`.rio`), JavaScript, Python, JSON, Shell. Old `customRules` are still appended to Rio.
- Colors follow the active DSH theme automatically (light and dark) via `--shiki-token-*`, and are fully overridable.
- Matches the built-in code preview geometry: header with language label and copy button, line numbers, line navigation anchors.
- **Sidebar page** to create languages, edit regex token rules and highlight styles, with a live preview. Changes apply immediately.

## Usage

Click the **Syntax highlight** entry (highlighter-pen icon) in the **left sidebar** to open the settings page in the main area. There you can:

- **New language** — set id, label, file extensions, comment markers, keywords/types/builtins.
- **Token rules** — ordered JavaScript regex rules; the first match at each position wins.
- **Highlight style** — per-token CSS colors, or a Shiki / GitHub / Monokai / Dracula palette.
- **Live preview**, **Import / Export** (JSON), and **Reset** to built-ins.

Settings are saved to the browser profile and apply to open previews without a reload.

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
