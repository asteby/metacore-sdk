/**
 * Pure logic of the user's notification choice. It mirrors, case for case, the
 * host contract in metacore-kernel `notifications/choice.go` (Go cannot be
 * imported from TypeScript, so the semantics are duplicated here and pinned by
 * the parity tests in `selection.test.ts`, which reuse the cases of the
 * kernel's `choice_test.go` / `choice_helpers_test.go`). Keep both in sync.
 *
 * Rule ids: `<addon>.<key>` split at the FIRST dot; both parts match
 * `^[a-z][a-z0-9_]{1,63}$` (lowercase only, never normalised) and the whole id
 * is at most 128 characters. `<addon>.*` covers every rule of an addon.
 *
 *   {mode: 'all'}                          everything, including new rules
 *   {mode: 'all',    except: ['shop.x']}   everything but those (or 'addon.*')
 *   {mode: 'custom', rules:  ['shop.y']}   only those (or 'addon.*')
 *
 * The role ceiling is NOT part of this: it is the capability
 * `notifications.<addon>.<key>` (see {@link notificationCapability}), edited in
 * the host's roles and permissions screen.
 */
export type NotificationChoiceMode = 'all' | 'custom'

export interface NotificationChoice {
  mode: NotificationChoiceMode
  /** Only meaningful in mode `custom`; entries may be `<addon>.*`. */
  rules: string[]
  /** Only meaningful in mode `all`; entries may be `<addon>.*`. */
  except?: string[]
}

export const MAX_RULE_ID_LEN = 128
const KEY_RE = /^[a-z][a-z0-9_]{1,63}$/

export type NotificationChoiceErrorCode = 'invalid_rule' | 'invalid_mode' | 'empty_catalog'

/** Thrown by the helpers when the choice cannot be changed; the choice stays as it was. */
export class NotificationChoiceError extends Error {
  readonly code: NotificationChoiceErrorCode
  constructor(code: NotificationChoiceErrorCode, detail?: string) {
    super(detail ? `notifications: ${code}: ${detail}` : `notifications: ${code}`)
    this.name = 'NotificationChoiceError'
    this.code = code
  }
}

export const addonWildcard = (addon: string): string => `${addon}.*`

/** Capability the host resolves for a concrete rule: `notifications.<addon>.<key>`. */
export const notificationCapability = (ruleId: string): string => `notifications.${ruleId}`

/** Splits a valid rule id (concrete or wildcard) at its first dot. */
export function splitRuleId(id: string): { addon: string; key: string } | null {
  if (id.length > MAX_RULE_ID_LEN) return null
  const i = id.indexOf('.')
  if (i < 0) return null
  const addon = id.slice(0, i)
  const key = id.slice(i + 1)
  if (!KEY_RE.test(addon)) return null
  if (key !== '*' && !KEY_RE.test(key)) return null
  return { addon, key }
}

/** Addon of a rule id (`shop.order` and `shop.*` give `shop`), or '' if invalid. */
export const addonOf = (id: string): string => splitRuleId(id)?.addon ?? ''
export const isWildcard = (id: string): boolean => splitRuleId(id)?.key === '*'
export const validRuleId = (id: string): boolean => splitRuleId(id) !== null
export const validConcreteRuleId = (id: string): boolean => {
  const s = splitRuleId(id)
  return !!s && s.key !== '*'
}

/** Builds `<addon>.<key>`, validating both parts and the length. */
export function ruleId(addon: string, key: string): string {
  const id = `${addon}.${key}`
  if (!validConcreteRuleId(id)) throw new NotificationChoiceError('invalid_rule', id)
  return id
}

/** True when `ids` include the rule or its addon wildcard. */
export function covers(ids: readonly string[], rule: string): boolean {
  const addon = addonOf(rule)
  return ids.some((id) => id === rule || (addon !== '' && id === `${addon}.*`))
}

/** Applies the user's own selection to a concrete rule. */
export function decide(c: NotificationChoice, rule: string): { allowed: boolean; reason: '' | 'not_chosen' | 'invalid_choice' } {
  switch (c.mode as string) {
    case '':
    case 'all':
      return covers(c.except ?? [], rule) ? { allowed: false, reason: 'not_chosen' } : { allowed: true, reason: '' }
    case 'custom':
      return covers(c.rules ?? [], rule) ? { allowed: true, reason: '' } : { allowed: false, reason: 'not_chosen' }
  }
  return { allowed: false, reason: 'invalid_choice' }
}

export const allowedByChoice = (c: NotificationChoice, rule: string): boolean => decide(c, rule).allowed

function modeOf(c: NotificationChoice): NotificationChoiceMode {
  const m = c.mode as string
  if (m === '' || m === 'all') return 'all'
  if (m === 'custom') return 'custom'
  throw new NotificationChoiceError('invalid_mode', m)
}

function checkTarget(rule: string, catalog: readonly string[]): void {
  if (catalog.length === 0) throw new NotificationChoiceError('empty_catalog')
  if (!validRuleId(rule)) throw new NotificationChoiceError('invalid_rule', rule)
  const wild = isWildcard(rule)
  const ok = catalog.some((c) => c === rule || (wild && addonOf(c) === addonOf(rule) && validConcreteRuleId(c)))
  if (!ok) throw new NotificationChoiceError('invalid_rule', `${rule} is not in the catalog`)
}

const concretesOf = (catalog: readonly string[], addon: string): string[] =>
  catalog.filter((c) => validConcreteRuleId(c) && addonOf(c) === addon)

const dedupe = (list: readonly string[]): string[] => [...new Set(list)]

/**
 * Replaces every `<addon>.*` by the concrete ids of that addon in the catalog
 * and returns a sorted, de-duplicated list. To READ a selection, not to
 * rewrite one (a wildcard of an addon missing from the catalog expands to
 * nothing). Throws on an empty catalog or an invalid entry.
 */
export function expand(rules: readonly string[], catalog: readonly string[]): string[] {
  if (catalog.length === 0) throw new NotificationChoiceError('empty_catalog')
  const set = new Set<string>()
  for (const r of rules) {
    if (isWildcard(r)) for (const c of concretesOf(catalog, addonOf(r))) set.add(c)
    else if (validConcreteRuleId(r)) set.add(r)
    else throw new NotificationChoiceError('invalid_rule', r)
  }
  return [...set].sort()
}

/**
 * Removes `rule` from `list` and, for a concrete id, expands a wildcard of the
 * same addon into its remaining catalog rules. Other entries stay untouched
 * and in order. For a wildcard rule every entry of the addon goes.
 */
function without(list: readonly string[], rule: string, catalog: readonly string[]): string[] {
  const addon = addonOf(rule)
  const wild = isWildcard(rule)
  const out: string[] = []
  for (const e of list) {
    if (e === rule) continue
    if (wild && addonOf(e) === addon) continue
    if (isWildcard(e) && addonOf(e) === addon) {
      for (const c of concretesOf(catalog, addon)) if (c !== rule) out.push(c)
      continue
    }
    out.push(e)
  }
  return dedupe(out)
}

const withExcept = (mode: 'all', rules: string[], except: string[]): NotificationChoice =>
  except.length ? { mode, rules, except } : { mode, rules }

/**
 * Turns `rule` (or the whole addon for a wildcard) off, validated against the
 * live catalog. In mode all it goes to `except` (rules added later keep
 * arriving); in custom only the wildcard of the rule's own addon is expanded
 * and every other entry is kept. Idempotent. Throws, leaving the choice as it
 * was, on an empty catalog, an invalid or unknown rule or an unknown mode.
 */
export function untick(c: NotificationChoice, rule: string, catalog: readonly string[]): NotificationChoice {
  const mode = modeOf(c)
  checkTarget(rule, catalog)
  if (mode === 'all') {
    const except = c.except ?? []
    if (covers(except, rule) && !isWildcard(rule)) return withExcept('all', [], [...except])
    const base = isWildcard(rule) ? without(except, rule, catalog) : except
    return withExcept('all', [], dedupe([...base, rule]))
  }
  return { mode: 'custom', rules: without(c.rules ?? [], rule, catalog) }
}

/**
 * Inverse of {@link untick} (`tick(untick(all, x), x)` equals `all`) and
 * idempotent. In custom it adds nothing when an entry already covers the rule.
 * Throws like `untick`.
 */
export function tick(c: NotificationChoice, rule: string, catalog: readonly string[]): NotificationChoice {
  const mode = modeOf(c)
  checkTarget(rule, catalog)
  if (mode === 'all') return withExcept('all', [], without(c.except ?? [], rule, catalog))
  const rules = c.rules ?? []
  if (covers(rules, rule)) return { mode: 'custom', rules: [...rules] }
  const base = isWildcard(rule) ? without(rules, rule, catalog) : [...rules]
  return { mode: 'custom', rules: [...base, rule] }
}

/**
 * Migrates legacy per-rule muted flags into the single model: mode all with
 * `except` = muted. Throws on an empty catalog or an invalid muted id.
 */
export function fromMuted(catalog: readonly string[], muted: readonly string[]): NotificationChoice {
  if (catalog.length === 0) throw new NotificationChoiceError('empty_catalog')
  for (const m of muted) if (!validRuleId(m)) throw new NotificationChoiceError('invalid_rule', m)
  return withExcept('all', [], dedupe(muted))
}

/** Order-insensitive equality. */
export function sameSelection(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  return a.size === b.size && [...a].every((x) => b.has(x))
}

/** Concrete rule ids of a grouped catalog, in catalog order. */
export const catalogOf = (groups: readonly { rules: readonly { id: string }[] }[]): string[] =>
  groups.flatMap((g) => g.rules.map((r) => r.id))

/** Role capabilities: grants or revokes one concrete rule. */
export function setGranted(granted: ReadonlySet<string>, ruleIds: readonly string[], on: boolean): Set<string> {
  const next = new Set(granted)
  for (const id of ruleIds) {
    if (on) next.add(id)
    else next.delete(id)
  }
  return next
}
