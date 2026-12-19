/**
 * Built-in language presets. Each is a plain language object understood by
 * shared.js. Users can edit, duplicate or delete these from the sidebar UI;
 * the saved config always wins over these defaults.
 *
 * Presets are intentionally lexical (regex-based), not full parsers.
 */

const RIO = {
  id: 'rio',
  label: 'Rio',
  extensions: ['rio'],
  caseInsensitive: false,
  lineComment: '//',
  blockComment: ['/*', '*/'],
  keywords: ['fun', 'ret', 'return', 'var', 'const', 'if', 'elif', 'else', 'while', 'until', 'for',
    'break', 'continue', 'try', 'catch', 'finally', 'throw', 'scope', 'spawn', 'lock', 'class', 'struct',
    'ctor', 'this', 'super', 'import', 'static', 'as', 'in', 'new', 'true', 'false'],
  types: ['int', 'i32', 'float', 'bool', 'char', 'str', 'ptr', 'null', 'list', 'dict', 'series',
    'Body', 'Content', 'Ref', 'Mut', 'Take', 'R', 'Pool', 'Link', 'Locked', 'Atomic', 'Chan'],
  builtins: ['sout', 'serr', 'soutv', 'clone', 'breakpoint', 'size', 'main'],
  rules: [
    { name: 'string', type: 'string', pattern: '"(?:\\\\.|[^"\\\\\\n])*"?', flags: 'g' },
    { name: 'string', type: 'string', pattern: "'(?:\\\\.|[^'\\\\\\n])*'?", flags: 'g' },
    { name: 'number', type: 'number', pattern: '\\b(?:0[xX][0-9a-fA-F]+|0[oO][0-7]+|0[bB][01]+|\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)\\b', flags: 'g' },
    { name: 'function', type: 'function', pattern: '\\b[A-Za-z_][A-Za-z0-9_]*(?=\\s*\\()', flags: 'g' },
    { name: 'operator', type: 'operator', pattern: '=>|==|!=|>=|<=|&&|\\|\\||\\+=|-=|\\*=|/=|%=|&=|\\|=|\\^=|\\+\\+|--|->|[-+*/%=<>!&|^~?:]', flags: 'g' },
    { name: 'punctuation', type: 'punctuation', pattern: '[{}\\[\\]();,.]', flags: 'g' },
  ],
}

const JAVASCRIPT = {
  id: 'javascript',
  label: 'JavaScript',
  extensions: ['js', 'jsx', 'mjs', 'cjs'],
  caseInsensitive: false,
  lineComment: '//',
  blockComment: ['/*', '*/'],
  keywords: ['const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'switch',
    'case', 'break', 'continue', 'class', 'extends', 'new', 'this', 'super', 'import', 'export', 'from',
    'default', 'async', 'await', 'try', 'catch', 'finally', 'throw', 'typeof', 'instanceof', 'in', 'of',
    'yield', 'delete', 'void', 'static', 'get', 'set', 'true', 'false', 'null', 'undefined'],
  types: [],
  builtins: ['console', 'Math', 'JSON', 'Object', 'Array', 'String', 'Number', 'Boolean', 'Promise', 'Map', 'Set'],
  rules: [
    { name: 'template', type: 'string', pattern: '`(?:\\\\.|[^`\\\\])*`', flags: 'g' },
    { name: 'string', type: 'string', pattern: '"(?:\\\\.|[^"\\\\\\n])*"?', flags: 'g' },
    { name: 'string', type: 'string', pattern: "'(?:\\\\.|[^'\\\\\\n])*'?", flags: 'g' },
    { name: 'number', type: 'number', pattern: '\\b(?:0[xX][0-9a-fA-F]+|\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)\\b', flags: 'g' },
    { name: 'function', type: 'function', pattern: '\\b[A-Za-z_$][\\w$]*(?=\\s*\\()', flags: 'g' },
    { name: 'operator', type: 'operator', pattern: '=>|===|!==|==|!=|>=|<=|&&|\\|\\||\\?\\?|\\+\\+|--|[-+*/%=<>!&|^~?:]', flags: 'g' },
    { name: 'punctuation', type: 'punctuation', pattern: '[{}\\[\\]();,.]', flags: 'g' },
  ],
}

const PYTHON = {
  id: 'python',
  label: 'Python',
  extensions: ['py', 'pyw'],
  caseInsensitive: false,
  lineComment: '#',
  blockComment: undefined,
  keywords: ['def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while', 'in', 'not', 'and', 'or',
    'is', 'pass', 'break', 'continue', 'import', 'from', 'as', 'with', 'try', 'except', 'finally', 'raise',
    'yield', 'lambda', 'global', 'nonlocal', 'assert', 'del', 'True', 'False', 'None', 'async', 'await'],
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
}

const JSON_LANG = {
  id: 'json',
  label: 'JSON',
  extensions: ['json', 'jsonc'],
  caseInsensitive: false,
  lineComment: '//',
  blockComment: ['/*', '*/'],
  keywords: ['true', 'false', 'null'],
  types: [],
  builtins: [],
  rules: [
    { name: 'key', type: 'property', pattern: '"(?:\\\\.|[^"\\\\])*"(?=\\s*:)', flags: 'g' },
    { name: 'string', type: 'string', pattern: '"(?:\\\\.|[^"\\\\\\n])*"?', flags: 'g' },
    { name: 'number', type: 'number', pattern: '-?\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b', flags: 'g' },
    { name: 'punctuation', type: 'punctuation', pattern: '[{}\\[\\],:]', flags: 'g' },
  ],
}

const SHELL = {
  id: 'shell',
  label: 'Shell',
  extensions: ['sh', 'bash', 'zsh'],
  caseInsensitive: false,
  lineComment: '#',
  blockComment: undefined,
  keywords: ['if', 'then', 'else', 'elif', 'fi', 'for', 'in', 'do', 'done', 'while', 'case', 'esac',
    'function', 'return', 'export', 'local', 'source', 'echo', 'cd', 'set'],
  types: [],
  builtins: ['grep', 'sed', 'awk', 'cat', 'ls', 'cp', 'mv', 'rm', 'mkdir', 'printf'],
  rules: [
    { name: 'variable', type: 'constant', pattern: '\\$\\{?[A-Za-z_][\\w]*\\}?', flags: 'g' },
    { name: 'string', type: 'string', pattern: '"(?:\\\\.|[^"\\\\\\n])*"?|\'(?:[^\']*)\'?', flags: 'g' },
    { name: 'number', type: 'number', pattern: '\\b\\d+\\b', flags: 'g' },
    { name: 'operator', type: 'operator', pattern: '&&|\\|\\||>>|<<|[-+*/%=<>!|&]', flags: 'g' },
    { name: 'punctuation', type: 'punctuation', pattern: '[{};\\[\\]()]', flags: 'g' },
  ],
}

/** Fresh deep copy of the built-in presets (safe to mutate in the editor). */
export function builtinLanguages() {
  return [RIO, JAVASCRIPT, PYTHON, JSON_LANG, SHELL].map(lang => JSON.parse(JSON.stringify(lang)))
}

export const BUILTIN_IDS = builtinLanguages().map(lang => lang.id)
