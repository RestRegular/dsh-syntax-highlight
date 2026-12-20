// Stateful interaction test: render the real SettingsPage with a minimal
// stateful React mock, then simulate typing character by character into the
// array-backed inputs. Guards the two bugs this build fixes:
//   1) blockComment input could not accumulate a value (reset on each keystroke)
//   2) word-list inputs ate trailing/mid-typing spaces
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const source = readFileSync(fileURLToPath(new URL('../client.js', import.meta.url)), 'utf8')

// --- minimal stateful React mock with a re-render loop --------------------
function h(type, props, ...children) { return { type, props: props || {}, children } }
let hookIndex = 0
let currentComponent = null
let currentProps = null
let reRender = () => {}
const React = {
  createElement: h,
  useState(init) {
    const i = hookIndex++
    if (!slots[i]) slots[i] = typeof init === 'function' ? init() : init
    const set = (value) => {
      const next = typeof value === 'function' ? value(slots[i]) : value
      if (next === slots[i]) return
      slots[i] = next
      reRender()
    }
    return [slots[i], set]
  },
  useEffect() {},
  useMemo(fn) { return fn() },
  useCallback(fn) { return fn },
  useRef(init) { return { current: init } },
}
let slots = []

const registrations = []
const noop = () => {}
const ctx = {
  effect(fn) { try { fn() } catch (_e) {} return noop },
  get() { return undefined },
  locale: { register: noop, bind: () => (key) => key },
  documentPreviews: { register: () => noop },
  slots: {
    inject(_k, cb) { cb(); return noop },
    register(opts, component) { registrations.push({ opts, component }); return noop },
  },
}

let factory
const sandbox = {
  console, setTimeout,
  document: { createElement: () => ({ setAttribute() {}, remove() {}, textContent: '' }), head: { appendChild: noop } },
  localStorage: { getItem: () => null, setItem: noop },
  navigator: { clipboard: undefined },
  window: { __ModuleLoader__: { load(def) { factory = def.factory } } },
  URL, Blob: function () {}, FileReader: function () {},
}
vm.createContext(sandbox)
vm.runInContext(source, sandbox)
factory((name) => (name === 'react' ? React : undefined)).apply(ctx, {})
const main = registrations.find(r => r.opts.name === 'main')
assert.ok(main, 'main page component registered')

let tree
function render() {
  hookIndex = 0
  tree = main.component(currentProps)
}
reRender = render
currentProps = { t: (k) => k }
render()

// helpers: walk the rendered tree and find inputs by placeholder
function findByPlaceholder(ph) {
  const out = []
  function walk(node) {
    if (!node || typeof node !== 'object') return
    if (node.props && node.props.placeholder === ph) out.push(node)
    for (const c of (node.children || [])) walk(c)
  }
  walk(tree)
  return out
}
function typeInto(node, fullText, label) {
  assert.ok(node, label + ' input exists')
  let typed = ''
  for (const ch of fullText) {
    typed += ch
    node.props.onChange({ target: { value: typed } })
    // re-read the freshly rendered input for this placeholder
    const fresh = findByPlaceholder(node.props.placeholder)[0]
    assert.equal(fresh.props.value, typed,
      label + ': after typing ' + JSON.stringify(typed) + ' the input must keep the full text')
  }
}

// 1) block comment: previously the first token was rejected so nothing could be typed
//    (start from the RIo preset which already has /* */ — clear it first, then retype)
const bc = findByPlaceholder('/* */')[0]
typeInto(bc, '/* */', 'blockComment')

// 2) word lists must preserve trailing and mid-typing spaces verbatim
const ext = findByPlaceholder('extensionsPh')[0]
typeInto(ext, 'js, ts, ', 'extensions')

console.log('input: ok — blockComment and word-list inputs keep every keystroke')
