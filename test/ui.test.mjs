// Static checks on the Client bundle for the correct UI extension points.
// Left sidebar entry = sidebar.panellist row + main page, both keyed by ID.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const client = readFileSync(fileURLToPath(new URL('../client.js', import.meta.url)), 'utf8')

assert.ok(client.includes("inject('sidebar.panellist'"), 'registers a left-sidebar panel row')
assert.ok(client.includes('name: \'sidebar.panellist\', id: ID'), 'panel row keyed by plugin id')
assert.ok(client.includes("inject('main'"), 'registers a central main panel')
assert.ok(client.includes('name: \'main\', key: ID'), 'main page keyed by the same plugin id')
// It must NOT rely on the right-sidebar guide entry for the settings page.
assert.ok(!client.includes("'sidebar.right.tab.guide.entry'"), 'no right-sidebar guide entry')
// Preview still lives in the document preview (right pane) — that is correct.
assert.ok(client.includes("inject('sidebar.right.tab.document'"), 'document preview body still registered')

console.log('ui: ok')
