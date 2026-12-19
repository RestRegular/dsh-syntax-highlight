/**
 * Host half — bundled skill provider for @restregular/dsh-syntax-highlight.
 *
 * Publishes `skills/dsh-add-code-highlight/` as a bundled skill so the
 * instructions for adding a language travel with the plugin version. Registered
 * through ctx.inject(['skills'], ...) so a cold start that provides `skills`
 * late does not lose the registration. Failures only warn.
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Package skill assets directory (absolute, string path). */
const SKILLS_DIR = fileURLToPath(new URL('./skills/', import.meta.url))

/** Must equal the SKILL.md frontmatter name. */
const SKILL_NAME = 'dsh-add-code-highlight'

/** Must equal this package's name. */
const PROVIDER = '@restregular/dsh-syntax-highlight'

/** Aligns with @deepseek-ai/dsh-skill BUNDLED_SKILL_RANK. */
const RANK_BUNDLED = 600

/** Parse this package's fixed SKILL.md frontmatter; one parser for catalog and get(). */
function parseFrontmatter(raw) {
  const lines = raw.split(/\r?\n/u)
  if (lines[0] !== '---') return undefined
  let end = -1
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i] === '---') { end = i; break }
  }
  if (end < 0) return undefined
  const head = lines.slice(1, end)
  const body = lines.slice(end + 1).join('\n').trim()
  let name = ''
  let description = ''
  for (const line of head) {
    const nameMatch = /^name:\s*(\S+)\s*$/u.exec(line)
    if (nameMatch !== null) name = nameMatch[1]
    const quoted = /^description:\s*"(.*)"\s*$/u.exec(line)
    if (quoted !== null) description = quoted[1].replace(/\\"/gu, '"').replace(/\\\\/gu, '\\')
    else {
      const plain = /^description:\s*(.+?)\s*$/u.exec(line)
      if (plain !== null) description = plain[1]
    }
  }
  if (name.length === 0 || description.length === 0 || body.length === 0) return undefined
  return { name, description, body }
}

/** Register the bundled skill into the host. Warn only; never throw. */
export function registerBundledSkill(ctx, warn) {
  try {
    ctx.inject(['skills'], (scope) => {
      scope.effect(() => {
        const directory = join(SKILLS_DIR, SKILL_NAME)
        const path = join(directory, 'SKILL.md')
        let parsed
        try {
          parsed = parseFrontmatter(readFileSync(path, 'utf8'))
        } catch (error) {
          warn(`dsh-syntax-highlight: 读取随包技能失败：${error?.message ?? error}`)
          return undefined
        }
        if (parsed === undefined) {
          warn('dsh-syntax-highlight: 随包技能 SKILL.md 缺少合法 frontmatter')
          return undefined
        }
        const { name, description, body } = parsed
        const candidate = {
          name,
          description,
          invocation: { modelInvocable: true, userInvocable: true },
          provider: PROVIDER,
          source: 'bundled',
          rank: RANK_BUNDLED,
          resourceBase: { kind: 'directory', path: directory },
          locator: path,
          path,
        }
        try {
          return scope.skills.registerProvider(() => ({
            name: PROVIDER,
            list: () => Promise.resolve([candidate]),
            async get(winner) {
              const { rank, locator, ...summary } = winner
              let content = body
              try {
                const fresh = parseFrontmatter(readFileSync(locator, 'utf8'))
                if (fresh !== undefined) content = fresh.body
              } catch { /* keep build-time body */ }
              return { ...summary, content }
            },
          }))
        } catch (error) {
          warn(`dsh-syntax-highlight: 随包技能注册失败：${error?.message ?? error}`)
          return undefined
        }
      }, 'dsh-syntax-highlight: bundled add-code-highlight skill')
    })
  } catch (error) {
    warn(`dsh-syntax-highlight: 随包技能注入失败：${error?.message ?? error}`)
  }
}
