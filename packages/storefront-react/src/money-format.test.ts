import { describe, expect, it } from 'vitest'
import { formatMoney } from '@asteby/storefront'
import { formatMoneyDisplay } from './money-format'

const m = (amount: string, currency_code: string) => ({ amount, currency_code })

describe('formatMoneyDisplay: without international/auto it is formatMoney', () => {
  const cases: Array<[string, Parameters<typeof formatMoney>[2]]> = [
    ['no options', undefined],
    ['symbol', { currencyDisplay: 'symbol' }],
    ['narrowSymbol', { currencyDisplay: 'narrowSymbol' }],
    ['code', { currencyDisplay: 'code' }],
    ['name', { currencyDisplay: 'name' }],
    ['whole', { withoutTrailingZeros: true }],
    ['no currency', { withoutCurrency: true }],
  ]
  for (const locale of ['en-US', 'es-MX'])
    for (const code of ['MXN', 'USD', 'EUR', 'CAD'])
      for (const [name, opts] of cases) {
        it(`${locale} ${code} ${name}`, () => {
          expect(formatMoneyDisplay(m('1899.50', code), locale, opts)).toBe(formatMoney(m('1899.50', code), locale, opts))
        })
      }
})

describe("formatMoneyDisplay 'international' reproduces the Gods format (app/lib/format.ts)", () => {
  const intl = { currencyDisplay: 'international' } as const
  it.each([
    ['es-MX', m('1399.00', 'MXN'), 'MX$1,399.00'],
    ['es-MX', m('0.5', 'MXN'), 'MX$0.50'],
    ['en-US', m('1399.00', 'USD'), '$1,399.00'],
    ['en-US', m('44.99', 'USD'), '$44.99'],
    ['en-US', m('1399', 'MXN'), 'MX$1,399.00'],
    ['es-MX', m('10', 'USD'), '$10.00'],
    ['en-US', m('10', 'CAD'), 'CA$10.00'],
    ['en-US', m('10', 'EUR'), '€10.00'],
    ['es-MX', m('abc', 'MXN'), 'abc MXN'],
  ])('%s %j -> %s', (locale, money, expected) => {
    expect(formatMoneyDisplay(money, locale, intl)).toBe(expected)
  })
  it('whole amounts without .00', () => {
    expect(formatMoneyDisplay(m('1900.00', 'MXN'), 'es-MX', { ...intl, withoutTrailingZeros: true })).toBe('MX$1,900')
    expect(formatMoneyDisplay(m('89.99', 'USD'), 'en-US', { ...intl, withoutTrailingZeros: true })).toBe('$89.99')
  })
})

describe("formatMoneyDisplay 'auto': table by home currency and locale", () => {
  // [locale, home, currency, expected]
  const table: Array<[string, string, string, string]> = [
    ['en-US', 'MXN', 'MXN', '$5.00'],
    ['en-US', 'MXN', 'USD', 'US$5.00'],
    ['en-US', 'MXN', 'CAD', 'CA$5.00'],
    ['en-US', 'MXN', 'EUR', '€5.00'],
    ['es-MX', 'MXN', 'MXN', '$5.00'],
    ['es-MX', 'MXN', 'USD', 'US$5.00'],
    ['es-MX', 'MXN', 'CAD', 'CA$5.00'],
    ['es-MX', 'MXN', 'EUR', '€5.00'],
    ['en-US', 'USD', 'USD', '$5.00'],
    ['en-US', 'USD', 'MXN', 'MX$5.00'],
    ['en-US', 'USD', 'EUR', '€5.00'],
    ['es-MX', 'USD', 'USD', '$5.00'],
    ['es-MX', 'USD', 'MXN', 'MX$5.00'],
    ['es-MX', 'USD', 'CAD', 'CA$5.00'],
    ['en-US', 'EUR', 'EUR', '€5.00'],
    ['en-US', 'EUR', 'USD', '$5.00'],
    ['en-US', 'EUR', 'MXN', 'MX$5.00'],
  ]
  it.each(table)('%s home %s, %s -> %s', (locale, home, currency, expected) => {
    expect(formatMoneyDisplay(m('5.00', currency), locale, { currencyDisplay: 'auto', homeCurrency: home })).toBe(expected)
  })
  it.each(['en-US', 'es-MX'])('%s: MXN and USD never render the same, whichever is home', (locale) => {
    for (const home of ['MXN', 'USD']) {
      const a = formatMoneyDisplay(m('5.00', 'MXN'), locale, { currencyDisplay: 'auto', homeCurrency: home })
      const b = formatMoneyDisplay(m('5.00', 'USD'), locale, { currencyDisplay: 'auto', homeCurrency: home })
      expect(a).not.toBe(b)
    }
  })
  it('without homeCurrency it is symbol; withoutCurrency gives the bare figure', () => {
    expect(formatMoneyDisplay(m('5', 'USD'), 'es-MX', { currencyDisplay: 'auto' })).toBe(formatMoney(m('5', 'USD'), 'es-MX'))
    expect(formatMoneyDisplay(m('5', 'USD'), 'en-US', { currencyDisplay: 'auto', homeCurrency: 'MXN', withoutCurrency: true })).toBe('5.00')
  })
  it('compares codes case-insensitively and keeps whole-amount trimming', () => {
    expect(formatMoneyDisplay(m('5', 'usd'), 'en-US', { currencyDisplay: 'auto', homeCurrency: 'mxn', withoutTrailingZeros: true })).toBe('US$5')
  })
})
