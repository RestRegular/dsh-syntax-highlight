// Full-tree scan: no published file may begin with a UTF-8 BOM.
// A BOM in package.json makes DSH's JSON.parse throw on install and rolls back.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const SKIP = new Set(['.git', '.dsh', '.dsh-probe', 'node_modules', 'rcc'])

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue
    const p = join(dir, name)
    const st = statSync(p)
    if (st.isDirectory()) walk(p, out)
    else if (st.isFile()) out.push(p)
  }
  return out
}

const offenders = []
for (const file of walk(root)) {
  const b = readFileSync(file)
  if (b.length >= 3 && b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) {
    offenders.push(relative(root, file))
  }
}

if (offenders.length > 0) {
  console.error('UTF-8 BOM found in:', offenders.join(', '))
  process.exit(1)
}

// package.json must start with an ASCII brace and parse cleanly.
const pkg = readFileSync(join(root, 'package.json'))
if (pkg[0] !== 0x7B) {
  console.error('package.json must start with "{", got', pkg[0])
  process.exit(1)
}
JSON.parse(pkg.toString('utf8'))
console.log('bom: ok')
