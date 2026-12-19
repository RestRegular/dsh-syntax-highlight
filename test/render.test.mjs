// Reproduce the Client component render inside Node with mocked React/ctx to
// catch render-time exceptions without a browser. Executes the real client.js.
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const source = readFileSync(fileURLToPath(new URL('../client.js', import.meta.url)), 'utf8')

function h(type, props, ...children) {
  return { type, props: props || {}, children }
}
const React = {
  createElement: h,
  useState(init) {
    const v = typeof init === 'function' ? init() : init
    return [v, () => {}]
  },
  useEffect() {},
  useMemo(fn) { return fn() },
  useCallback(fn) { return fn },
  useRef(init) { return { current: init } },
}

const registrations = []
const noop = () => {}
const ctx = {
  effect(fn) { try { fn() } catch (_e) {} return noop },
  get() { return undefined },
  locale: { register: noop, bind: () => (key) => key },
  documentPreviews: { register: () => noop },
  slots: {
    inject(_key, cb) { cb(); return noop },
    register(opts, component) { registrations.push({ opts, component }); return noop },
  },
}

let factory
// Simulate a stored profile from an older build whose language objects lack `theme`.
const OLD_STORED = JSON.stringify({ languages: [{ id: 'rio', label: 'Rio', extensions: ['rio'], keywords: ['fun'], rules: [] }] })
const storageValue = process.env.RENDER_TEST_OLD_STORAGE === '1' ? OLD_STORED : null
const sandbox = {
  console, setTimeout,
  document: { createElement: () => ({ setAttribute() {}, remove() {}, textContent: '' }), head: { appendChild: noop } },
  localStorage: { getItem: () => storageValue, setItem: noop },
  navigator: { clipboard: undefined },
  window: { __ModuleLoader__: { load(def) { factory = def.factory } } },
  URL, Blob: function () {}, FileReader: function () {},
}
vm.createContext(sandbox)
vm.runInContext(source, sandbox)

const plugin = factory((name) => {
  if (name === 'react') return React
  throw new Error('unexpected require: ' + name)
})
plugin.apply(ctx, {})

const main = registrations.find(r => r.opts.name === 'main')
if (!main) throw new Error('main page component was not registered')

let tree, error
try {
  tree = main.component({ t: (k) => k })
} catch (e) {
  error = e
}
if (error) {
  console.error('SettingsPage render threw:', error && error.stack ? error.stack : error)
  process.exit(1)
}
if (!tree || tree.type !== 'div') throw new Error('unexpected root element')
console.log('render: ok — root class =', tree.props.className, '| children =', tree.children.length)
