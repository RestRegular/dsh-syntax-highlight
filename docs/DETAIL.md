# Rio syntax highlight

Adds syntax highlighting for the **Rio** language (`.rio`) in DSH's file browser / document preview. Rio is the language implemented by the [RCC compiler](https://github.com/rio-is-real/rcc).

## What it does

- Registers a dedicated `.rio` code preview at extension priority, so `.rio` files are highlighted instead of shown as plain text.
- Colors keywords (`fun`, `ret`, `var`, `if`, `class`, …), types (`int`, `str`, `list`, `Ref[T]`, …), builtins (`sout`, `size`, …), strings, numbers, operators and comments.
- Colors follow the active DSH theme automatically (light and dark), using the same `--shiki-token-*` palette as built-in code highlighting.
- Shows line numbers and a copy button; copied text never includes line numbers.

## Custom rules

The plugin row's configuration accepts `customRules` — an array of rules appended after the built-in ones. Each rule:

| field | meaning |
|---|---|
| `name` | optional label |
| `type` | token type → color: `keyword`, `type`, `string`, `comment`, `number`, `function`, `parameter`, `operator`, `punctuation`, `constant`, `link` |
| `pattern` | a JavaScript regular-expression source string |
| `flags` | regex flags (default `g`) |
| `scope` | informational scope label |

Example — highlight a project-specific annotation `@task` as a link color:

```yaml
customRules:
  - name: task-annotation
    type: link
    pattern: '@task\\b'
    flags: g
```

Rules are applied in order at each position and the first match wins. Invalid regular expressions are skipped. Because custom rules are synced to the browser at activation, reload the DSH page (or reactivate the plugin row) after editing them.

## Limitations

- Highlighting is lexical (regex-based), not a full Rio parser; it is designed for readable source, not compiler-grade tokenization.
- This plugin adds only Rio. Other languages keep DSH's built-in highlighting behavior.
