import { describe, expect, it } from 'vitest'
import { addRule, isAddonPartial, isAddonSelected, isRuleSelected, removeRule, sameSelection, setAddon } from './selection'
import type { NotificationRuleGroup } from './preferences'

const rule = (addon: string, key: string) => ({ id: `${addon}.${key}`, addon, key, label: key })
const groups: NotificationRuleGroup[] = [
  { addon: 'shop', rules: [rule('shop', 'a'), rule('shop', 'b'), rule('shop', 'c')] },
  { addon: 'crm', rules: [rule('crm', 'x')] },
]

describe('selection helpers', () => {
  it('expands the wildcard when one rule leaves, keeping the rest', () => {
    const next = removeRule(new Set(['shop.*', 'crm.x']), groups, rule('shop', 'b'))
    expect([...next].sort()).toEqual(['crm.x', 'shop.a', 'shop.c'])
  })
  it('removes a plain id without touching others', () => {
    expect([...removeRule(new Set(['shop.a', 'shop.b']), groups, rule('shop', 'a'))]).toEqual(['shop.b'])
  })
  it('re-enabling under a denied wildcard leaves the other rules denied', () => {
    const next = removeRule(new Set(['shop.*']), groups, rule('shop', 'a'))
    expect(isRuleSelected(next, rule('shop', 'a'))).toBe(false)
    expect(isRuleSelected(next, rule('shop', 'b'))).toBe(true)
  })
  it('addRule is a no-op under a wildcard', () => {
    expect([...addRule(new Set(['shop.*']), rule('shop', 'a'))]).toEqual(['shop.*'])
    expect([...addRule(new Set(), rule('shop', 'a'))]).toEqual(['shop.a'])
  })
  it('setAddon uses the wildcard and drops redundant ids', () => {
    expect([...setAddon(new Set(['shop.a', 'crm.x']), groups, 'shop', true)].sort()).toEqual(['crm.x', 'shop.*'])
    expect([...setAddon(new Set(['shop.*', 'shop.a', 'crm.x']), groups, 'shop', false)]).toEqual(['crm.x'])
  })
  it('reports addon full / partial', () => {
    expect(isAddonSelected(new Set(['shop.*']), groups[0]!)).toBe(true)
    expect(isAddonSelected(new Set(['shop.a', 'shop.b', 'shop.c']), groups[0]!)).toBe(true)
    expect(isAddonPartial(new Set(['shop.a']), groups[0]!)).toBe(true)
    expect(isAddonPartial(new Set(), groups[0]!)).toBe(false)
  })
  it('compares selections regardless of order', () => {
    expect(sameSelection(new Set(['a', 'b']), new Set(['b', 'a']))).toBe(true)
    expect(sameSelection(new Set(['a']), new Set(['a', 'b']))).toBe(false)
  })
})
