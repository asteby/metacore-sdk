import type { NotificationRuleGroup } from './preferences'

/**
 * Pure helpers over a "selection" of rule ids: the ticked rules of the user
 * panel, or the denied rules of a role. An entry is a rule id (`<addon>.<key>`)
 * or the addon wildcard (`<addon>.*`), which also covers rules the addon
 * declares later.
 *
 * Contract with the host: a wildcard entry is honoured as-is. These helpers
 * only ever EXPAND a wildcard on the client when one rule must leave it, so the
 * rest of the addon keeps its state. If the kernel ships an equivalent
 * expansion helper, host and SDK agree on the same result: wildcard minus one
 * rule equals every other rule of the addon in the catalog.
 */
export const addonWildcard = (addon: string): string => `${addon}.*`

const rulesOf = (groups: NotificationRuleGroup[], addon: string) =>
  groups.find((g) => g.addon === addon)?.rules ?? []

/** True when the rule is covered by its id or by its addon wildcard. */
export function isRuleSelected(sel: ReadonlySet<string>, rule: { id: string; addon: string }): boolean {
  return sel.has(rule.id) || sel.has(addonWildcard(rule.addon))
}

/** True when the addon is fully selected: wildcard, or every catalog rule. */
export function isAddonSelected(sel: ReadonlySet<string>, group: NotificationRuleGroup): boolean {
  if (sel.has(addonWildcard(group.addon))) return true
  return group.rules.length > 0 && group.rules.every((r) => sel.has(r.id))
}

/** True when some, but not all, of the addon is selected. */
export function isAddonPartial(sel: ReadonlySet<string>, group: NotificationRuleGroup): boolean {
  return !isAddonSelected(sel, group) && group.rules.some((r) => sel.has(r.id))
}

/**
 * Removes one rule from the selection. If the addon wildcard covers it, the
 * wildcard is expanded into the ids of the remaining rules, so only this rule
 * leaves.
 */
export function removeRule(
  sel: ReadonlySet<string>,
  groups: NotificationRuleGroup[],
  rule: { id: string; addon: string },
): Set<string> {
  const next = new Set(sel)
  next.delete(rule.id)
  const wild = addonWildcard(rule.addon)
  if (next.delete(wild)) {
    for (const r of rulesOf(groups, rule.addon)) if (r.id !== rule.id) next.add(r.id)
  }
  return next
}

/** Adds one rule to the selection (idempotent when the wildcard already covers it). */
export function addRule(sel: ReadonlySet<string>, rule: { id: string; addon: string }): Set<string> {
  const next = new Set(sel)
  if (!next.has(addonWildcard(rule.addon))) next.add(rule.id)
  return next
}

/** Selects or clears a whole addon through its wildcard, dropping redundant per-rule ids. */
export function setAddon(
  sel: ReadonlySet<string>,
  groups: NotificationRuleGroup[],
  addon: string,
  on: boolean,
): Set<string> {
  const next = new Set(sel)
  next.delete(addonWildcard(addon))
  for (const r of rulesOf(groups, addon)) next.delete(r.id)
  if (on) next.add(addonWildcard(addon))
  return next
}

/** Order-insensitive equality. */
export function sameSelection(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  return a.size === b.size && [...a].every((x) => b.has(x))
}
