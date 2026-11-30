import { describe, expect, it } from 'vitest'
import {
  NotificationChoiceError,
  addonOf,
  allowedByChoice,
  covers,
  decide,
  expand,
  fromMuted,
  notificationCapability,
  ruleId,
  tick,
  untick,
  validConcreteRuleId,
  validRuleId,
  type NotificationChoice,
} from './selection'

// Parity with metacore-kernel notifications/choice_test.go and
// choice_helpers_test.go (kernel v0.339): same cases, same expectations. Go nil
// slices are [] here and an empty `except` is omitted.

const catalog = ['shop.order', 'shop.refund', 'shop.stock', 'crm.lead']
const code = (fn: () => unknown) => {
  try {
    fn()
  } catch (e) {
    return e instanceof NotificationChoiceError ? e.code : 'other'
  }
  return 'no-throw'
}

describe('rule ids (ValidRuleID, RuleID, AddonOf, Capability)', () => {
  const long64 = 'a' + 'b'.repeat(63)
  const table: Record<string, boolean> = {
    'shop.order': true, 'shop.*': true, 'my_addon.new_order': true, 'ab.cd': true,
    [`${long64}.${long64}`]: false, // 129 chars: over the 128 total cap
    shop: false, '*': false, 'a b.c': false, '': false, '.*': false, 'shop.': false,
    '.order': false, 'a..b': false, 'shop.*.*': false, 'shop.or*': false, '*.order': false,
    'a.b.c': false, 'a.b.*': false,
    'my-addon.order': false, 'shop.new-order': false,
    'Shop.order': false, 'shop.Order': false,
    'shop.order x': false, 'shop.o': false, 's.order': false,
    '1shop.order': false,
  }
  it.each(Object.entries(table))('validRuleId(%j) = %s', (id, want) => {
    expect(validRuleId(id)).toBe(want)
  })
  it('length boundary and concrete vs wildcard', () => {
    const a64 = 'a' + 'b'.repeat(63)
    const k63 = 'k' + 'c'.repeat(62)
    expect(validConcreteRuleId(`${a64}.${k63}`)).toBe(true)
    expect(validConcreteRuleId(`${a64}.${a64}`)).toBe(false)
    expect(validConcreteRuleId('shop.*')).toBe(false)
    expect(validConcreteRuleId('shop.order')).toBe(true)
  })
  it('addonOf and capability', () => {
    expect(addonOf('shop.order')).toBe('shop')
    expect(addonOf('shop.*')).toBe('shop')
    expect(addonOf('bad')).toBe('')
    expect(addonOf('a.b.c')).toBe('')
    expect(notificationCapability('shop.order')).toBe('notifications.shop.order')
  })
  it('ruleId builds or throws invalid_rule', () => {
    expect(ruleId('shop', 'order_paid')).toBe('shop.order_paid')
    for (const [a, k] of [['shop', 'a.b'], ['sh.op', 'x1'], ['Shop', 'order'], ['shop', 'Order'], ['shop', 'or-der'], ['shop', 'or der'], ['shop', ''], ['', 'order'], ['shop', '*']]) {
      expect(code(() => ruleId(a!, k!))).toBe('invalid_rule')
    }
  })
  it('a wildcard only covers its own addon', () => {
    expect(covers(['shop.*'], 'shop.order')).toBe(true)
    expect(covers(['shop.*'], 'other.x1')).toBe(false)
    expect(covers(['shop.*'], 'bad')).toBe(false)
  })
})

describe('decide (Decide / AllowedByChoice)', () => {
  it('all minus except, custom only ticked, unknown mode denied', () => {
    expect(decide({ mode: 'all', rules: [] }, 'shop.order')).toEqual({ allowed: true, reason: '' })
    expect(decide({ mode: 'all', rules: [], except: ['shop.*'] }, 'shop.order')).toEqual({ allowed: false, reason: 'not_chosen' })
    expect(decide({ mode: 'custom', rules: ['shop.order'] }, 'shop.order').allowed).toBe(true)
    expect(decide({ mode: 'custom', rules: ['gone.old'] }, 'shop.order').reason).toBe('not_chosen')
    expect(decide({ mode: 'bogus' as never, rules: [] }, 'shop.order')).toEqual({ allowed: false, reason: 'invalid_choice' })
  })
  it('new rules reach all but never custom, unless the addon wildcard is ticked', () => {
    expect(allowedByChoice({ mode: 'all', rules: [] }, 'shop.brand_new')).toBe(true)
    expect(allowedByChoice({ mode: 'custom', rules: ['shop.order'] }, 'shop.brand_new')).toBe(false)
    expect(allowedByChoice({ mode: 'custom', rules: ['shop.*'] }, 'shop.brand_new')).toBe(true)
  })
})

describe('expand (TestExpand)', () => {
  it('expands, dedupes and sorts', () => {
    expect(expand(['shop.*', 'crm.lead', 'crm.lead', 'gone.*'], catalog)).toEqual(['crm.lead', 'shop.order', 'shop.refund', 'shop.stock'])
    expect(code(() => expand(['shop.*'], []))).toBe('empty_catalog')
    expect(code(() => expand(['bad'], catalog))).toBe('invalid_rule')
  })
})

describe('untick custom (TestUntickCustomExpandsOnlyOwnAddonWildcard)', () => {
  it('expands only the own addon wildcard', () => {
    const input: NotificationChoice = { mode: 'custom', rules: ['crm.*', 'shop.*'] }
    const c = untick(input, 'shop.refund', catalog)
    expect(c.rules).toEqual(['crm.*', 'shop.order', 'shop.stock'])
    expect(allowedByChoice(c, 'shop.refund')).toBe(false)
    expect(allowedByChoice(c, 'shop.order')).toBe(true)
    expect(allowedByChoice(c, 'crm.lead')).toBe(true)
    expect(input.rules).toEqual(['crm.*', 'shop.*']) // input not mutated
    expect(untick(c, 'shop.refund', catalog)).toEqual(c) // idempotent
    expect(untick({ mode: 'custom', rules: ['shop.*', 'shop.order', 'crm.lead'] }, 'shop.*', catalog).rules).toEqual(['crm.lead'])
    const last = untick({ mode: 'custom', rules: ['crm.lead'] }, 'crm.lead', catalog)
    expect(last.mode).toBe('custom')
    expect(last.rules).toEqual([])
    expect(allowedByChoice(last, 'crm.lead')).toBe(false)
  })
})

describe('tick / untick in all (TestTickAllExceptRoundTrip)', () => {
  it('all stays all and round-trips', () => {
    const all: NotificationChoice = { mode: 'all', rules: [] }
    const off = untick(all, 'shop.refund', catalog)
    expect(off).toEqual({ mode: 'all', rules: [], except: ['shop.refund'] })
    expect(allowedByChoice(off, 'shop.refund')).toBe(false)
    expect(allowedByChoice(off, 'shop.brand_new')).toBe(true)
    expect(untick(off, 'shop.refund', catalog)).toEqual(off)
    expect(tick(off, 'shop.refund', catalog)).toEqual(all)
    expect(tick(all, 'shop.refund', catalog)).toEqual(all)
    const zero = untick({ mode: '' as never, rules: [] }, 'crm.lead', catalog)
    expect(zero.mode).toBe('all')
    expect(zero.except).toHaveLength(1)
    expect(tick({ mode: 'all', rules: [], except: ['shop.*', 'crm.lead'] }, 'shop.order', catalog).except).toEqual(['shop.refund', 'shop.stock', 'crm.lead'])
    expect(untick({ mode: 'all', rules: [], except: ['shop.order', 'crm.lead'] }, 'shop.*', catalog).except).toEqual(['crm.lead', 'shop.*'])
    expect(untick({ mode: 'all', rules: [], except: ['shop.*'] }, 'shop.order', catalog).except).toEqual(['shop.*'])
  })
})

describe('tick custom (TestTickCustom)', () => {
  it('adds, is idempotent, avoids redundant entries and collapses to the wildcard', () => {
    const c = tick({ mode: 'custom', rules: ['shop.order'] }, 'crm.lead', catalog)
    expect(allowedByChoice(c, 'crm.lead')).toBe(true)
    expect(c.rules).toHaveLength(2)
    expect(tick(c, 'crm.lead', catalog).rules).toHaveLength(2)
    expect(tick({ mode: 'custom', rules: ['shop.*'] }, 'shop.order', catalog).rules).toEqual(['shop.*'])
    expect(tick({ mode: 'custom', rules: ['shop.order', 'crm.lead'] }, 'shop.*', catalog).rules).toEqual(['crm.lead', 'shop.*'])
  })
})

describe('degenerate inputs never change the choice (TestHelpersDegenerateInputsDoNotChangeChoice)', () => {
  const input: NotificationChoice = { mode: 'custom', rules: ['shop.*'] }
  const cases: [string, string, string[], NotificationChoice, string][] = [
    ['empty catalog', 'shop.order', [], input, 'empty_catalog'],
    ['invalid rule', 'Shop.order', catalog, input, 'invalid_rule'],
    ['empty rule', '', catalog, input, 'invalid_rule'],
    ['absent from catalog', 'shop.gone', catalog, input, 'invalid_rule'],
    ['wildcard of absent addon', 'gone.*', catalog, input, 'invalid_rule'],
    ['unknown mode', 'shop.order', catalog, { mode: 'bogus' as never, rules: ['xx.yy'] }, 'invalid_mode'],
  ]
  for (const [name, rule, cat, c, want] of cases) {
    for (const [fname, fn] of [['untick', untick], ['tick', tick]] as const) {
      it(`${name} / ${fname}`, () => {
        const before = structuredClone(c)
        expect(code(() => fn(c, rule, cat))).toBe(want)
        expect(c).toEqual(before)
      })
    }
  }
  it('fromMuted errors', () => {
    expect(code(() => fromMuted([], ['shop.order']))).toBe('empty_catalog')
    expect(code(() => fromMuted(catalog, ['nope']))).toBe('invalid_rule')
  })
})

describe('fromMuted (TestFromMuted)', () => {
  it('muted become except, new rules keep arriving', () => {
    expect(fromMuted(catalog, [])).toEqual({ mode: 'all', rules: [] })
    const c = fromMuted(catalog, ['shop.refund', 'crm.*', 'shop.refund'])
    expect(c).toEqual({ mode: 'all', rules: [], except: ['shop.refund', 'crm.*'] })
    expect(allowedByChoice(c, 'shop.refund')).toBe(false)
    expect(allowedByChoice(c, 'crm.lead')).toBe(false)
    expect(allowedByChoice(c, 'shop.brand_new')).toBe(true)
    expect(allowedByChoice(c, 'shop.order')).toBe(true)
  })
})
