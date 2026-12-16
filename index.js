/**
 * Host half of @restregular/dsh-syntax-highlight.
 *
 * The Host declares the Config descriptor (top-level `customRules` marked
 * volatile so its value syncs to the browser face) and nothing else; all
 * rendering lives in the Client half (client.js). The Client reads
 * `config.customRules.get()` at activation.
 */

/** One config node, with the `meta.volatile` flag the settings service reads. */
function descriptor(node) {
  const result = {
    ...node,
    meta: { ...(node.meta ?? {}) },
    toJSON() {
      return JSON.parse(JSON.stringify({ ...this, toJSON: undefined }))
    },
  }
  if (node.dict !== undefined) {
    result.dict = Object.fromEntries(
      Object.entries(node.dict).map(([key, child]) => [key, descriptor(child)]),
    )
  }
  if (node.inner !== undefined) result.inner = descriptor(node.inner)
  if (node.list !== undefined) result.list = node.list.map(descriptor)
  return result
}

const RULE_FIELDS = {
  name: { type: 'string', meta: { description: 'Optional label for this rule.' } },
  type: { type: 'string', meta: { description: 'Token type to color: keyword, type, string, comment, number, function, parameter, operator, punctuation, constant, link.' } },
  pattern: { type: 'string', meta: { description: 'JavaScript regular-expression source.' } },
  flags: { type: 'string', meta: { description: 'Regular-expression flags; defaults to g.' } },
  scope: { type: 'string', meta: { description: 'Optional scope label.' } },
}

const CONFIG_FIELDS = {
  customRules: {
    type: 'array',
    inner: { type: 'object', dict: RULE_FIELDS },
    meta: { volatile: true, description: 'Extra Rio highlight rules, applied after the built-in rules.' },
  },
}

export const Config = Object.assign(descriptor({ type: 'object', dict: CONFIG_FIELDS }), {
  '~standard': {
    version: 1,
    vendor: 'dsh-syntax-highlight',
    validate(value) {
      try {
        return { value: normalizeConfig(value) }
      } catch (error) {
        return { issues: [{ message: error instanceof Error ? error.message : String(error) }] }
      }
    },
  },
})

export function normalizeConfig(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const list = Array.isArray(source.customRules) ? source.customRules : []
  return {
    customRules: list
      .filter(rule => rule && typeof rule === 'object')
      .map(rule => ({
        name: typeof rule.name === 'string' ? rule.name : '',
        type: typeof rule.type === 'string' ? rule.type : 'keyword',
        pattern: typeof rule.pattern === 'string' ? rule.pattern : '',
        flags: typeof rule.flags === 'string' ? rule.flags : 'g',
        scope: typeof rule.scope === 'string' ? rule.scope : '',
      }))
      .filter(rule => rule.pattern !== ''),
  }
}

export function apply(_ctx, _config) {}
