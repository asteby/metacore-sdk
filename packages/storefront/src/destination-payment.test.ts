// Bloqueo de cobro por destino y moneda (migrado de local: market-money.test.ts). La moneda del importe manda; sin conversión.
import { describe, expect, it } from 'vitest'
import { cartCurrency, cartMatchesDestination, formatMoney, isUsableMethod, paymentBlock, servedDestination, type Cart, type PaymentMethod } from './index.js'

const mx = { code: 'mx', currency: 'MXN' }
const us = { code: 'us', currency: 'USD' }
const cart = (code?: string, total?: string) => ({ currency_code: code, cost: total ? { total: { amount: '1.00', currency_code: total } } : undefined }) as unknown as Pick<Cart, 'currency_code' | 'cost'>
const card: PaymentMethod = { key: 'card', kind: 'provider', default: true, options: [{ key: 'card' } as never] }
const bank: PaymentMethod = { key: 'bank', kind: 'builtin', default: false }

describe('moneda del carrito', () => {
  it('sale de currency_code o del total, en mayúsculas', () => {
    expect(cartCurrency(cart('mxn'))).toBe('MXN')
    expect(cartCurrency(cart(undefined, 'usd'))).toBe('USD')
    expect(cartCurrency(null)).toBeNull()
  })
  it('monedas distintas no coinciden; sin dato no se juzga', () => {
    expect(cartMatchesDestination(cart('USD'), mx)).toBe(false)
    expect(cartMatchesDestination(cart('MXN'), mx)).toBe(true)
    expect(cartMatchesDestination(cart(), mx)).toBe(true)
    expect(cartMatchesDestination(cart('USD'), { currency: '' })).toBe(true)
  })
})

describe('paymentBlock', () => {
  it('se puede cobrar cuando destino, métodos y moneda coinciden', () => {
    expect(paymentBlock({ methods: [card], market: null, destination: 'mx' }, cart('MXN'), mx)).toBeNull()
    expect(paymentBlock({ methods: [bank], market: null }, cart('MXN'), mx)).toBeNull()
  })
  it('OPS respondió por otro destino: bloquea aunque la moneda coincida', () => {
    expect(paymentBlock({ methods: [card], market: null, destination: 'mx' }, cart('MXN'), us)).toBe('destination')
  })
  it('lee el alias market de servidores anteriores', () => {
    expect(paymentBlock({ methods: [card], market: 'mx' }, cart('MXN'), us)).toBe('destination')
    expect(servedDestination({ market: ' MX ' })).toBe('mx')
    expect(servedDestination({ market: null, destination: 'us' })).toBe('us')
    expect(servedDestination(null)).toBeNull()
  })
  it('sin métodos usables: bloquea', () => {
    expect(paymentBlock({ methods: [], market: null, destination: 'mx' }, cart('MXN'), mx)).toBe('none')
    expect(paymentBlock({ methods: [{ ...card, options: [] }], market: null, destination: 'mx' }, cart('MXN'), mx)).toBe('none')
    expect(isUsableMethod({ kind: 'provider' })).toBe(true)
  })
  it('carrito en otra moneda que la del destino: bloquea, sin convertir', () => {
    expect(paymentBlock({ methods: [card], market: null, destination: 'us' }, cart('MXN'), us)).toBe('currency')
  })
  it('el destino servido manda sobre la moneda', () => {
    expect(paymentBlock({ methods: [], market: null, destination: 'mx' }, cart('MXN'), us)).toBe('destination')
  })
})

describe('formato', () => {
  it('la moneda del importe manda: nunca la del destino', () => {
    const usd = formatMoney({ amount: '1234.50', currency_code: 'USD' }, 'es-MX')
    expect(usd).toContain('1,234.50')
    expect(usd).toMatch(/US\$|USD|\$/)
    expect(formatMoney({ amount: '1234.50', currency_code: 'MXN' }, 'en-US')).toContain('MX$')
  })
})
