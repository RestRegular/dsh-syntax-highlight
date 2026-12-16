# @restregular/dsh-syntax-highlight

Rio language syntax highlighting for DeepSeek Harness's file browser / document preview, plus user-defined highlight rules.

Rio is the language implemented by the [RCC compiler](https://github.com/rio-is-real/rcc).

## Features

- Registers a dedicated `.rio` code preview at the `extension` priority, so `.rio` files are highlighted instead of shown as plain text.
- Colors keywords (`fun`, `ret`, `var`, `if`, `class`, …), types (`int`, `str`, `list`, `Ref[T]`, …), builtins (`sout`, `size`, …), function calls, numbers, strings, operators, `//` line comments and `/* … */` block comments.
- Colors follow the active DSH theme automatically (light and dark), using the same `--shiki-token-*` palette as built-in code highlighting.
- Matches the built-in code preview styling: same code font, a header with the language label (`rio`) and a copy button, line numbers, line navigation anchors.
- Copy copies the source text without line numbers.
- Optional custom rules via the plugin configuration.

## Custom rules

The plugin row's configuration accepts `customRules`: an array of rules appended after the built-in ones.

| field | meaning |
|---|---|
| `name` | optional label |
| `type` | token type → color: `keyword`, `type`, `string`, `comment`, `number`, `function`, `parameter`, `operator`, `punctuation`, `constant`, `link` |
| `pattern` | JavaScript regular-expression source |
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

Rules are applied in order at each position and the first match wins. Invalid regular expressions are skipped. Custom rules are synchronized to the browser at activation; reload the page (or reactivate the plugin row) after editing them.

## Installation

In DSH's Plugins page, add the npm package:

```text
@restregular/dsh-syntax-highlight
```

## Limitations

- Highlighting is lexical (regex-based), not a full Rio parser.
- Only Rio (`.rio`) is added; other languages keep DSH's built-in highlighting.
- Targets DSH `^0.2.3-alpha.3`.

## License

MIT © RestRegular
