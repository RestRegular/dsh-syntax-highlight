// Verify the key promise of the bundled skill: a language the agent writes into
// config.languages becomes an active preview extension even when localStorage
// already holds older languages. Executes the real client.js with mock ctx.
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const source = readFileSync(fileURLToPath(new URL('../client.js', import.meta.url)), 'utf8')

function h(type, props, ...children) { return { type, props: props || {}, children } }
const React = {
  createElement: h,
  useState(init) { return [typeof init === 'function' ? init() : init, () => {}] },
  useEffect() {}, useMemo(fn) { return fn() }, useCallback(fn) { return fn },
  useRef(init) { return { current: init } },
}
const noop = () => {}
let previewDef
const config = {
  languages: { get: () => [{ id: 'brainfuck', label: 'Brainfuck', extensions: ['bf'], rules: [] }] },
}
const stored = JSON.stringify({ languages: [{ id: 'rio', label: 'Rio', extensions: ['rio'], rules: [] }] })
const ctx = {
  effect(fn) { try { fn() } catch (_e) {} return noop },
  get() { return undefined },
  locale: { register: noop, bind: () => (key) => key },
  documentPreviews: { register(def) { previewDef = def; return noop } },
  slots: { inject(_k, cb) { cb(); return noop }, register() { return noop } },
}
let factory
const sandbox = {
  console, setTimeout,
  document: { createElement: () => ({ setAttribute() {}, remove() {}, textContent: '' }), head: { appendChild: noop } },
  localStorage: { getItem: () => stored, setItem: noop },
  navigator: { clipboard: undefined },
  window: { __ModuleLoader__: { load(def) { factory = def.factory } } },
  URL, Blob: function () {}, FileReader: function () {},
}
vm.createContext(sandbox)
vm.runInContext(source, sandbox)
factory((name) => (name === 'react' ? React : undefined)).apply(ctx, config)

assert.ok(previewDef, 'a document preview should be registered')
// The agent-added extension must be present, AND the localStorage one retained.
assert.ok(previewDef.extensions.includes('bf'), 'config.languages extension bf must become active')
assert.ok(previewDef.extensions.includes('rio'), 'localStorage-only language must be retained')
console.log('config-merge: ok — extensions =', previewDef.extensions.join(','))
