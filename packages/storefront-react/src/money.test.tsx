import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { formatMoney } from '@asteby/storefront'
import { Money } from './components'

const mxn = { amount: '1899.00', currency_code: 'MXN' }
const usd = { amount: '5.00', currency_code: 'USD' }
const zero = { amount: '0.00', currency_code: 'MXN' }

describe('Money regression: without the new props it renders exactly as before', () => {
  const cases: Array<[string, Parameters<typeof formatMoney>[2], string, typeof mxn]> = [
    ['default', {}, 'es-MX', mxn],
    ['whole without zeros', { withoutTrailingZeros: true }, 'en-US', { amount: '5', currency_code: 'USD' }],
    ['no currency', { withoutCurrency: true }, 'es-MX', mxn],
    ['code', { currencyDisplay: 'code' }, 'en-US', usd],
    ['narrowSymbol', { currencyDisplay: 'narrowSymbol' }, 'en-US', mxn],
    ['name', { currencyDisplay: 'name' }, 'en-US', usd],
  ]
  for (const [name, opts, locale, data] of cases) {
    it(name, () => {
      expect(renderToString(<Money data={data} locale={locale} {...opts} />)).toBe(`<span>${formatMoney(data, locale, opts).replace(/&/g, '&amp;')}</span>`)
    })
  }
  it('a zero amount still shows the amount without freeLabel', () => {
    expect(renderToString(<Money data={zero} locale="es-MX" />)).toBe('<span>$0.00</span>')
  })
})

describe('Money freeLabel', () => {
  it('replaces a zero amount with the caller text and keeps the element, className and as', () => {
    expect(renderToString(<Money data={zero} freeLabel="Gratis" className="num" as="b" />)).toBe('<b class="num">Gratis</b>')
  })
  it('does not touch a non-zero amount', () => {
    expect(renderToString(<Money data={mxn} locale="es-MX" freeLabel="Gratis" />)).toBe('<span>$1,899.00</span>')
  })
  it('treats 0, "0" and 0.000 as zero; ignores an empty label', () => {
    expect(renderToString(<Money data={{ amount: '0', currency_code: 'USD' }} freeLabel={<i>free</i>} />)).toBe('<span><i>free</i></span>')
    expect(renderToString(<Money data={{ amount: '0.00', currency_code: 'USD' }} locale="en-US" freeLabel={null} />)).toBe('<span>$0.00</span>')
  })
})

describe("Money currencyDisplay 'auto'", () => {
  it('without homeCurrency it is the default (symbol)', () => {
    expect(renderToString(<Money data={mxn} locale="en-US" currencyDisplay="auto" />)).toBe(renderToString(<Money data={mxn} locale="en-US" />))
  })
  it('home currency gets the narrow symbol, others the international one', () => {
    expect(renderToString(<Money data={mxn} locale="en-US" currencyDisplay="auto" homeCurrency="MXN" />)).toBe('<span>$1,899.00</span>')
    expect(renderToString(<Money data={usd} locale="en-US" currencyDisplay="auto" homeCurrency="MXN" />)).toBe('<span>US$5.00</span>')
    expect(renderToString(<Money data={mxn} locale="en-US" currencyDisplay="auto" homeCurrency="USD" />)).toBe('<span>MX$1,899.00</span>')
  })
  it('compares currencies case-insensitively', () => {
    expect(renderToString(<Money data={mxn} locale="en-US" currencyDisplay="auto" homeCurrency="mxn" />)).toBe('<span>$1,899.00</span>')
  })
  it("'international' renders through the component like the Gods format", () => {
    expect(renderToString(<Money data={mxn} locale="es-MX" currencyDisplay="international" />)).toBe('<span>MX$1,899.00</span>')
    expect(renderToString(<Money data={usd} locale="es-MX" currencyDisplay="international" />)).toBe('<span>$5.00</span>')
  })
  it('does not leak the new props to the DOM', () => {
    const html = renderToString(<Money data={mxn} homeCurrency="MXN" currencyDisplay="auto" freeLabel="x" />)
    expect(html).not.toMatch(/homeCurrency|freelabel|currencydisplay/i)
  })
})
